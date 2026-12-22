// «Conectar Drive» desde la app (18 dic 2026; decisión C1 tomada con el
// criterio delegado: la cuenta del dueño, solo nombres y carpetas).
//
// Sin OAuth Playground ni tokens copiados a mano: en Ajustes › Accesos, quien
// coordina pulsa «Conectar Drive», Google le pide el permiso de ver nombres y
// carpetas (drive.metadata.readonly) y vuelve a /api/drive/conectar/vuelta.
// El servidor canjea el código por un token de refresco y lo guarda en el
// almacén (accesos/drive-dueno.json), que nunca sale por la API.
//
// Usa el mismo cliente web de «Entrar con Google» (GOOGLE_CLIENT_ID) y su
// secreto (GOOGLE_CLIENT_SECRET, secreto del repositorio). La dirección de
// vuelta tiene que estar en «URI de redireccionamiento autorizados» de ese
// cliente: https://<web>/api/drive/conectar/vuelta.
//
// Si el servidor ya trae una conexión por variables (DRIVE_MODO), esa manda;
// esta es la manera sencilla para cuando no hay nada configurado.
//
// Seguridad del ida y vuelta:
//   · POST /api/drive/conectar solo lo pide coordinación desde la propia app;
//     emite un número de un solo uso firmado (10 minutos), lo deja en una
//     cookie de esta ruta y anota quién lo pidió (accesos/drive-pendiente/).
//   · La vuelta exige que el «state» de Google sea ese número, que coincida
//     con la cookie del mismo navegador, que lo haya emitido el servidor y que
//     no se haya usado; recién ahí canjea el código.

import { nonceEmitido, nuevoNonce } from './google.js';
import { ALCANCE, URL_TOKEN, _olvidarToken } from './drive.js';

export const CLAVE_DRIVE_DUENO = 'accesos/drive-dueno.json';
export const PREFIJO_DRIVE_PENDIENTE = 'accesos/drive-pendiente/';
export const URL_AUTORIZAR = 'https://accounts.google.com/o/oauth2/v2/auth';
export const URL_REVOCAR = 'https://oauth2.googleapis.com/revoke';
export const RUTA_VUELTA = '/api/drive/conectar/vuelta';
export const COOKIE_DRIVE = 'at_drive';
const VIDA = 10 * 60;

const clienteDe = (env) => String(env.GOOGLE_CLIENT_ID ?? '').trim();
const secretoDe = (env) => String(env.GOOGLE_CLIENT_SECRET ?? '').trim();

// Se puede conectar desde la app: cliente web válido, su secreto y la firma.
export const puedeConectarDrive = (env) => /^[\w.-]+\.apps\.googleusercontent\.com$/.test(clienteDe(env))
  && Boolean(secretoDe(env)) && Boolean(env.SESION_FIRMA);

const configuradaPorVariables = (env) => String(env.DRIVE_MODO ?? '').trim() !== '';

export async function conexionGuardada(bucket) {
  const objeto = await bucket?.get(CLAVE_DRIVE_DUENO);
  if (!objeto) return null;
  try {
    const c = JSON.parse(await objeto.text());
    return typeof c?.refreshToken === 'string' && c.refreshToken ? c : null;
  } catch {
    return null;
  }
}

// El entorno con que se lee Drive: el de las variables si las hay; si no, el
// de la conexión hecha desde la app (modo «dueno» con el cliente web).
export async function entornoDrive(env, bucket) {
  if (configuradaPorVariables(env) || !puedeConectarDrive(env)) return env;
  const c = await conexionGuardada(bucket);
  if (!c) return env;
  return {
    ...env,
    DRIVE_MODO: 'dueno',
    DRIVE_CLIENT_ID: clienteDe(env),
    DRIVE_CLIENT_SECRET: secretoDe(env),
    DRIVE_REFRESH_TOKEN: c.refreshToken,
  };
}

// Lo que ve Ajustes: sin el token, claro.
export async function estadoConexion(env, bucket) {
  const c = configuradaPorVariables(env) ? null : await conexionGuardada(bucket);
  return {
    puedeConectar: puedeConectarDrive(env) && !configuradaPorVariables(env),
    ...(c ? { cuenta: c.correo ?? null, conectadaEl: c.conectada ?? null, desdeLaApp: true } : {}),
  };
}

export const cookieDrive = (nonce) => `${COOKIE_DRIVE}=${nonce}; Path=${RUTA_VUELTA}; HttpOnly; Secure; SameSite=Lax; Max-Age=${VIDA}`;
export const borrarCookieDrive = () => `${COOKIE_DRIVE}=; Path=${RUTA_VUELTA}; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
function cookieDe(request) {
  for (const parte of String(request.headers.get('cookie') ?? '').split(';')) {
    const [nombre, ...valor] = parte.trim().split('=');
    if (nombre === COOKIE_DRIVE) return valor.join('=');
  }
  return null;
}

// POST /api/drive/conectar → { url, cookie }: adónde mandar a la persona.
export async function empezarConexion(request, env, bucket, usuario, { ahora = Date.now() } = {}) {
  const nonce = await nuevoNonce(env, ahora);
  const origen = new URL(request.url).origin;
  await bucket.put(`${PREFIJO_DRIVE_PENDIENTE}${nonce}`, JSON.stringify({ correo: usuario.correo ?? null, origen, en: new Date(ahora).toISOString() }));
  const url = new URL(URL_AUTORIZAR);
  url.searchParams.set('client_id', clienteDe(env));
  url.searchParams.set('redirect_uri', `${origen}${RUTA_VUELTA}`);
  url.searchParams.set('response_type', 'code');
  // openid email: para mostrar con qué cuenta quedó conectado.
  url.searchParams.set('scope', `openid email ${ALCANCE}`);
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'consent');
  url.searchParams.set('state', nonce);
  if (usuario.correo && usuario.correo.includes('@')) url.searchParams.set('login_hint', usuario.correo);
  return { url: url.href, cookie: cookieDrive(nonce) };
}

// El correo del comprobante que Google acaba de entregar por su propio canal
// (respuesta directa del endpoint de tokens): basta con leerlo.
export function correoDelComprobante(idToken) {
  try {
    const carga = JSON.parse(atob(String(idToken).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof carga.email === 'string' ? carga.email.toLowerCase() : null;
  } catch {
    return null;
  }
}

// GET /api/drive/conectar/vuelta?code&state → { ok, cuenta } o { error }.
export async function terminarConexion(request, env, bucket, { fetchImpl = fetch, ahora = Date.now() } = {}) {
  const url = new URL(request.url);
  if (url.searchParams.get('error')) {
    return { error: url.searchParams.get('error') === 'access_denied' ? 'No diste el permiso en Google. Puedes volver a intentarlo cuando quieras.' : 'Google no terminó la conexión. Vuelve a intentarlo.' };
  }
  const estado = url.searchParams.get('state') ?? '';
  const codigo = url.searchParams.get('code') ?? '';
  if (!codigo || !estado || cookieDe(request) !== estado || !(await nonceEmitido(env, estado, ahora))) {
    return { error: 'La conexión venció o se abrió en otro navegador. Vuelve a pulsar "Conectar Drive" en Ajustes.' };
  }
  const clave = `${PREFIJO_DRIVE_PENDIENTE}${estado}`;
  const pendiente = await bucket.get(clave);
  if (!pendiente) return { error: 'Esa conexión ya se usó. Vuelve a pulsar "Conectar Drive" en Ajustes.' };
  let quien = {};
  try { quien = JSON.parse(await pendiente.text()); } catch { /* sin datos */ }
  // El almacén no borra: se gasta escribiendo una marca que solo puede existir una vez.
  const gastado = await bucket.put(`${clave}.usado`, '1', { onlyIf: new Headers({ 'if-none-match': '*' }) });
  if (!gastado) return { error: 'Esa conexión ya se usó. Vuelve a pulsar "Conectar Drive" en Ajustes.' };
  const origen = quien.origen ?? url.origin;
  const r = await fetchImpl(URL_TOKEN, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: codigo, client_id: clienteDe(env), client_secret: secretoDe(env), redirect_uri: `${origen}${RUTA_VUELTA}`, grant_type: 'authorization_code',
    }),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) return { error: 'Google no aceptó el canje del permiso. Revisa el secreto GOOGLE_CLIENT_SECRET y la dirección de vuelta del cliente.' };
  const alcances = String(datos.scope ?? '').split(/\s+/);
  if (!alcances.includes(ALCANCE)) {
    return { error: 'Falta el permiso de Drive: al conectar, marca la casilla "Ver información sobre tus archivos de Google Drive".' };
  }
  const anterior = await conexionGuardada(bucket);
  const refreshToken = typeof datos.refresh_token === 'string' && datos.refresh_token ? datos.refresh_token : anterior?.refreshToken;
  if (!refreshToken) return { error: 'Google no entregó un permiso duradero. Vuelve a intentarlo.' };
  const cuenta = correoDelComprobante(datos.id_token);
  await bucket.put(CLAVE_DRIVE_DUENO, JSON.stringify({
    refreshToken, correo: cuenta, conectada: new Date(ahora).toISOString(), por: quien.correo ?? null,
  }), { httpMetadata: { contentType: 'application/json' } });
  _olvidarToken();
  return { ok: true, cuenta, por: quien.correo ?? null };
}

// Google retira de una vez todos los permisos que una cuenta dio a la app: si
// otra conexión (Drive, Calendar o Gmail) usa la misma cuenta, o no se sabe
// cuál usa, desconectar una solo la olvida aquí y no revoca en Google.
export const CLAVES_CONEXION = [CLAVE_DRIVE_DUENO, 'accesos/calendario-dueno.json', 'accesos/gmail-dueno.json'];
export async function cuentaEnUso(bucket, claveQueSale, correo) {
  for (const clave of CLAVES_CONEXION.filter((c) => c !== claveQueSale)) {
    // eslint-disable-next-line no-await-in-loop
    const objeto = await bucket.get(clave);
    let c = null;
    // eslint-disable-next-line no-await-in-loop
    try { c = objeto ? JSON.parse(await objeto.text()) : null; } catch { /* ilegible: no cuenta */ }
    if (c?.refreshToken && (!c.correo || !correo || c.correo === correo)) return true;
  }
  return false;
}

// POST /api/drive/desconectar: revoca el permiso en Google y lo olvida aquí
// (el almacén no borra: se reemplaza por una marca sin token).
export async function desconectar(bucket, { fetchImpl = fetch } = {}) {
  const c = await conexionGuardada(bucket);
  if (!c) return { ok: true, habia: false };
  if (!(await cuentaEnUso(bucket, CLAVE_DRIVE_DUENO, c.correo))) {
    try {
      await fetchImpl(URL_REVOCAR, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: c.refreshToken }),
      });
    } catch { /* si Google no responde, igual se borra aquí */ }
  }
  await bucket.put(CLAVE_DRIVE_DUENO, JSON.stringify({ desconectada: new Date().toISOString(), cuenta: c.correo ?? null }), { httpMetadata: { contentType: 'application/json' } });
  _olvidarToken();
  return { ok: true, habia: true, cuenta: c.correo ?? null };
}

const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Página corta de la vuelta: dice qué pasó y vuelve a la app con un enlace
// propio (así la cookie de sesión, que es SameSite=Strict, viaja de nuevo).
// Calendar (calendario-google.js) la reusa con su propio título y texto.
export function paginaVuelta({ ok, cuenta, error, titulo: tituloPropio, texto: textoPropio }) {
  const titulo = tituloPropio ?? (ok ? 'Drive conectado' : 'Drive no se conectó');
  const texto = textoPropio ?? (ok
    ? `Listo: la app ya puede ver los nombres y carpetas de Drive${cuenta ? ` con la cuenta ${cuenta}` : ''}. Nunca lee el contenido de los archivos.`
    : error);
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(titulo)} - ArtTracker</title>
<style>body{font:16px/1.5 system-ui,-apple-system,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;background:#f3f6f2;color:#1f2a24}main{max-width:26rem;padding:2rem;background:#fff;border:1px solid #d9e0da;border-radius:12px}h1{font-size:1.25rem;margin:0 0 .5rem}a{display:inline-block;margin-top:1rem;padding:.6rem 1rem;border-radius:8px;background:#2f5d46;color:#fff;text-decoration:none}</style>
</head><body><main><h1>${escapar(titulo)}</h1><p>${escapar(texto)}</p><a href="/">Volver a ArtTracker</a></main></body></html>`;
}
export const politicaVuelta = "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'";
