// Recordatorios por correo desde el Gmail de coordinación (21 dic 2026,
// pedido del dueño: «si quiero que los recordatorios les lleguen a su
// correo»). La app no tiene dominio propio, así que el correo sale de la
// cuenta de Google de quien coordina, conectada en Ajustes › Accesos igual
// que Drive y Calendar. Solo pide enviar (gmail.send): con ese permiso no se
// puede leer ningún correo.
//
// El token de refresco queda en el almacén (accesos/gmail-dueno.json) y nunca
// sale por la API.
//
// Rutas (solo coordinación, desde la propia app):
//   GET  /api/gmail                     estado de la conexión
//   POST /api/gmail/conectar → {url}    ida a Google
//   GET  /api/gmail/conectar/vuelta     vuelta de Google (sin sesión)
//   POST /api/gmail/desconectar
//
// Envían POST /api/chat/recordar (chat.js) y POST /api/devoluciones/correo
// (devoluciones.js).
// En Google Cloud hay que activar la Gmail API, sumar el permiso gmail.send y
// la dirección de vuelta (ver LEEME).

import { nonceEmitido, nuevoNonce } from './google.js';
import { URL_TOKEN } from './drive.js';
import {
  correoDelComprobante, cuentaEnUso, paginaVuelta as paginaVueltaDrive, puedeConectarDrive, URL_AUTORIZAR, URL_REVOCAR,
} from './drive-conexion.js';
import { correoValido } from './calendario-google.js';

export const ALCANCE_GMAIL = 'https://www.googleapis.com/auth/gmail.send';
export const URL_ENVIAR = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
export const CLAVE_GMAIL_DUENO = 'accesos/gmail-dueno.json';
export const PREFIJO_GMAIL_PENDIENTE = 'accesos/gmail-pendiente/';
export const RUTA_VUELTA_GMAIL = '/api/gmail/conectar/vuelta';
export const COOKIE_GMAIL = 'at_gmail';
const VIDA = 10 * 60;
const ESPERA_MS = 10_000;

const clienteDe = (env) => String(env.GOOGLE_CLIENT_ID ?? '').trim();
const secretoDe = (env) => String(env.GOOGLE_CLIENT_SECRET ?? '').trim();

// Mismo requisito que Drive: cliente web válido, su secreto y la firma.
export const puedeConectarGmail = puedeConectarDrive;

export async function conexionGmail(bucket) {
  const objeto = await bucket?.get(CLAVE_GMAIL_DUENO);
  if (!objeto) return null;
  try {
    const c = JSON.parse(await objeto.text());
    return typeof c?.refreshToken === 'string' && c.refreshToken ? c : null;
  } catch {
    return null;
  }
}

// Lo que ve Ajustes: sin el token.
export async function estadoGmail(env, bucket) {
  const puede = puedeConectarGmail(env);
  const c = puede ? await conexionGmail(bucket) : null;
  return {
    puedeConectar: puede,
    conectado: Boolean(c),
    ...(c ? { cuenta: c.correo ?? null, conectadaEl: c.conectada ?? null } : {}),
  };
}

const cookieGmail = (nonce) => `${COOKIE_GMAIL}=${nonce}; Path=${RUTA_VUELTA_GMAIL}; HttpOnly; Secure; SameSite=Lax; Max-Age=${VIDA}`;
export const borrarCookieGmail = () => `${COOKIE_GMAIL}=; Path=${RUTA_VUELTA_GMAIL}; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
function cookieDe(request) {
  for (const parte of String(request.headers.get('cookie') ?? '').split(';')) {
    const [nombre, ...valor] = parte.trim().split('=');
    if (nombre === COOKIE_GMAIL) return valor.join('=');
  }
  return null;
}

// POST /api/gmail/conectar → { url, cookie }.
export async function empezarConexionGmail(request, env, bucket, usuario, { ahora = Date.now() } = {}) {
  const nonce = await nuevoNonce(env, ahora);
  const origen = new URL(request.url).origin;
  await bucket.put(`${PREFIJO_GMAIL_PENDIENTE}${nonce}`, JSON.stringify({ correo: usuario.correo ?? null, origen, en: new Date(ahora).toISOString() }));
  const url = new URL(URL_AUTORIZAR);
  url.searchParams.set('client_id', clienteDe(env));
  url.searchParams.set('redirect_uri', `${origen}${RUTA_VUELTA_GMAIL}`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', `openid email ${ALCANCE_GMAIL}`);
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'consent');
  url.searchParams.set('state', nonce);
  if (usuario.correo && usuario.correo.includes('@')) url.searchParams.set('login_hint', usuario.correo);
  return { url: url.href, cookie: cookieGmail(nonce) };
}

const OTRA_VEZ = 'Vuelve a pulsar "Conectar Gmail" en Ajustes.';

// GET /api/gmail/conectar/vuelta?code&state → { ok, cuenta } o { error }.
export async function terminarConexionGmail(request, env, bucket, { fetchImpl = fetch, ahora = Date.now() } = {}) {
  const url = new URL(request.url);
  if (url.searchParams.get('error')) {
    return { error: url.searchParams.get('error') === 'access_denied' ? 'No diste el permiso en Google. Puedes volver a intentarlo cuando quieras.' : 'Google no terminó la conexión. Vuelve a intentarlo.' };
  }
  const estado = url.searchParams.get('state') ?? '';
  const codigo = url.searchParams.get('code') ?? '';
  if (!codigo || !estado || cookieDe(request) !== estado || !(await nonceEmitido(env, estado, ahora))) {
    return { error: `La conexión venció o se abrió en otro navegador. ${OTRA_VEZ}` };
  }
  const clave = `${PREFIJO_GMAIL_PENDIENTE}${estado}`;
  const pendiente = await bucket.get(clave);
  if (!pendiente) return { error: `Esa conexión ya se usó. ${OTRA_VEZ}` };
  let quien = {};
  try { quien = JSON.parse(await pendiente.text()); } catch { /* sin datos */ }
  const gastado = await bucket.put(`${clave}.usado`, '1', { onlyIf: new Headers({ 'if-none-match': '*' }) });
  if (!gastado) return { error: `Esa conexión ya se usó. ${OTRA_VEZ}` };
  const origen = quien.origen ?? url.origin;
  const r = await fetchImpl(URL_TOKEN, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: codigo, client_id: clienteDe(env), client_secret: secretoDe(env), redirect_uri: `${origen}${RUTA_VUELTA_GMAIL}`, grant_type: 'authorization_code',
    }),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) return { error: 'Google no aceptó el canje del permiso. Revisa el secreto GOOGLE_CLIENT_SECRET y la dirección de vuelta del cliente.' };
  if (!String(datos.scope ?? '').split(/\s+/).includes(ALCANCE_GMAIL)) {
    return { error: 'Falta el permiso de Gmail: al conectar, marca la casilla "Enviar correos electrónicos en tu nombre".' };
  }
  const anterior = await conexionGmail(bucket);
  const refreshToken = typeof datos.refresh_token === 'string' && datos.refresh_token ? datos.refresh_token : anterior?.refreshToken;
  if (!refreshToken) return { error: 'Google no entregó un permiso duradero. Vuelve a intentarlo.' };
  const cuenta = correoDelComprobante(datos.id_token);
  await bucket.put(CLAVE_GMAIL_DUENO, JSON.stringify({
    refreshToken, correo: cuenta, conectada: new Date(ahora).toISOString(), por: quien.correo ?? null,
  }), { httpMetadata: { contentType: 'application/json' } });
  olvidarTokenGmail();
  return { ok: true, cuenta, por: quien.correo ?? null };
}

// POST /api/gmail/desconectar: revoca en Google (si nadie más usa esa cuenta,
// ver cuentaEnUso) y lo olvida aquí.
export async function desconectarGmail(bucket, { fetchImpl = fetch } = {}) {
  const c = await conexionGmail(bucket);
  if (!c) return { ok: true, habia: false };
  if (!(await cuentaEnUso(bucket, CLAVE_GMAIL_DUENO, c.correo))) {
    try {
      await fetchImpl(URL_REVOCAR, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: c.refreshToken }),
      });
    } catch { /* si Google no responde, igual se borra aquí */ }
  }
  await bucket.put(CLAVE_GMAIL_DUENO, JSON.stringify({ desconectada: new Date().toISOString(), cuenta: c.correo ?? null }), { httpMetadata: { contentType: 'application/json' } });
  olvidarTokenGmail();
  return { ok: true, habia: true, cuenta: c.correo ?? null };
}

export const paginaVueltaGmail = ({ ok, cuenta, error }) => paginaVueltaDrive({
  ok, cuenta, error,
  titulo: ok ? 'Gmail conectado' : 'Gmail no se conectó',
  texto: ok
    ? `Listo: los recordatorios del chat y lo que devuelves o apruebas también llegan por correo${cuenta ? `, desde ${cuenta}` : ''}. La app no puede leer tus correos.`
    : error,
});

let cacheToken = { clave: '', token: '', hasta: 0 };
export function olvidarTokenGmail() { cacheToken = { clave: '', token: '', hasta: 0 }; }

const conLimite = () => (typeof AbortSignal?.timeout === 'function' ? { signal: AbortSignal.timeout(ESPERA_MS) } : {});

// { token } o { motivo }.
async function tokenGmail(env, conexion, { fetchImpl, ahora }) {
  const clave = `${clienteDe(env)}:${conexion.refreshToken}`;
  if (cacheToken.clave === clave && cacheToken.hasta > ahora + 60_000) return { token: cacheToken.token };
  const r = await fetchImpl(URL_TOKEN, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token', client_id: clienteDe(env), client_secret: secretoDe(env), refresh_token: conexion.refreshToken,
    }),
    ...conLimite(),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok || typeof datos.access_token !== 'string') return { motivo: datos.error === 'invalid_grant' ? 'credencial' : 'google' };
  cacheToken = { clave, token: datos.access_token, hasta: ahora + (Number(datos.expires_in) || 3600) * 1000 };
  return { token: datos.access_token };
}

// ---- El mensaje ----------------------------------------------------------

const base64 = (texto) => {
  let binario = '';
  for (const b of new TextEncoder().encode(texto)) binario += String.fromCharCode(b);
  return btoa(binario);
};
const enLineas = (b64) => b64.replace(/.{76}(?=.)/g, '$&\r\n');

// Un encabezado con tildes va por tramos de hasta 75 caracteres (RFC 2047),
// sin partir una letra. Los saltos de línea se quitan: no se puede colar otro
// encabezado desde el nombre de un entregable.
export function encabezado(texto) {
  const limpio = String(texto ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\p{Cc}/gu, '').trim();
  const tramos = [];
  let actual = '';
  for (const letra of limpio) {
    if (new TextEncoder().encode(actual + letra).length > 45) { tramos.push(actual); actual = ''; }
    actual += letra;
  }
  tramos.push(actual);
  return tramos.map((t) => `=?UTF-8?B?${base64(t)}?=`).join('\r\n ');
}

export function mensajeMime({ para, responderA = null, asunto, texto, html }) {
  const corte = `at_${crypto.randomUUID().replaceAll('-', '')}`;
  return [
    `To: ${para}`,
    ...(correoValido(responderA) ? [`Reply-To: ${responderA.trim()}`] : []),
    `Subject: ${encabezado(asunto)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${corte}"`,
    '',
    `--${corte}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    enLineas(base64(texto)),
    `--${corte}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    enLineas(base64(html)),
    `--${corte}--`,
    '',
  ].join('\r\n');
}

// Por qué no salió un correo, para decírselo a quien lo mandó.
export const POR_QUE_NO_SALIO = {
  credencial: 'El permiso de Gmail venció o se retiró: se vuelve a conectar en Ajustes › Accesos.',
  api_apagada: 'Falta activar la Gmail API en Google Cloud.',
  google: 'Gmail no respondió.',
  sin_guardar: 'No se pudo guardar para enviarlo después.',
};

// Manda un correo por persona. Nunca lanza: lo avisado ya está en la
// app. `correos`: [{ personaId, para, responderA?, asunto, texto, html }]. Devuelve null si
// Gmail no está conectado, o { enviados: [personaId], fallidos: [personaId], motivo? }.
export async function enviarPorGmail(env, bucket, correos, { fetchImpl = fetch, ahora = Date.now() } = {}) {
  const fallan = (motivo) => ({ enviados: [], fallidos: correos.map((c) => c.personaId), motivo });
  try {
    if (!puedeConectarGmail(env)) return null;
    const conexion = await conexionGmail(bucket);
    if (!conexion) return null;
    if (!correos.length) return { enviados: [], fallidos: [] };
    const { token, motivo } = await tokenGmail(env, conexion, { fetchImpl, ahora });
    if (!token) return fallan(motivo);
    const resultados = await Promise.all(correos.map(async (c) => {
      if (!correoValido(c.para)) return { id: c.personaId, motivo: 'sin_correo' };
      try {
        const r = await fetchImpl(URL_ENVIAR, {
          method: 'POST',
          headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
          body: JSON.stringify({ raw: base64(mensajeMime({ ...c, para: c.para.trim() })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }),
          ...conLimite(),
        });
        if (r.ok) return { id: c.personaId };
        const detalle = await r.text().catch(() => '');
        console.error('Gmail no envió el correo:', r.status, detalle.slice(0, 300));
        if (r.status === 401) { olvidarTokenGmail(); return { id: c.personaId, motivo: 'credencial' }; }
        return { id: c.personaId, motivo: /accessNotConfigured|SERVICE_DISABLED/i.test(detalle) ? 'api_apagada' : 'google' };
      } catch (e) {
        console.error('Gmail no respondió:', e);
        return { id: c.personaId, motivo: 'google' };
      }
    }));
    const malos = resultados.filter((r) => r.motivo);
    return {
      enviados: resultados.filter((r) => !r.motivo).map((r) => r.id),
      fallidos: malos.map((r) => r.id),
      ...(malos.length ? { motivo: malos[0].motivo } : {}),
    };
  } catch (e) {
    console.error('No se pudieron enviar los correos:', e);
    return fallan('google');
  }
}
