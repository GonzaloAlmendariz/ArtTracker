// «Entrar con Google» hecho en el propio Worker (tanda 2; decisión C3 del
// 15 dic 2026: nada de Cloudflare Access).
//
// La página /entrar muestra el botón de Google (Google Identity Services, sin
// redirecciones). Google le entrega a la página un comprobante firmado (ID
// token) y la página lo manda a POST /api/entrar-google. Aquí se comprueba:
//   · la firma, con las llaves públicas de Google;
//   · que el comprobante sea para esta app (aud = GOOGLE_CLIENT_ID), de Google
//     (iss) y vigente (exp);
//   · que traiga el mismo número de un solo uso (nonce) que la página recibió
//     en su cookie, para que un comprobante robado no sirva en otra página;
//   · que el correo esté verificado por Google;
//   · que el correo tenga acceso: coordinación si está en EDITORES; equipo si
//     es de una persona activa del equipo (datos.responsables) y la entrada
//     del equipo está encendida (GOOGLE_EQUIPO=si; apagada hasta la tanda 7).
// Si todo pasa, se abre una sesión (accesos/sesiones.json) y se entrega la
// misma cookie firmada de los enlaces personales, con id «g:<sesión>».
//
// En cada petición se vuelve a mirar la lista: una sesión cerrada, o de una
// persona retirada o sin correo, deja de servir en el siguiente clic.
//
// Variables (no son secretos; ver servicios/web/LEEME.md › «Entrar con Google»):
//   GOOGLE_CLIENT_ID  identificador de cliente web (…apps.googleusercontent.com)
//   GOOGLE_EQUIPO     «si» deja entrar al equipo; sin ella solo coordinación
//   SESION_FIRMA      secreto que firma las cookies (el mismo de los enlaces)

import { cargaFirmada } from './acceso.js';
import { cookieDeSesion, DURACION_SESION, firmaSesionActiva, leerSesion } from './enlaces.js';
import { personaPorCorreo } from '../../../app/src/lib/identidad.js';
import { normalizarCorreo } from '../../../app/src/lib/domain.js';

export const LLAVES_GOOGLE = 'https://www.googleapis.com/oauth2/v3/certs';
const EMISORES = new Set(['accounts.google.com', 'https://accounts.google.com']);
export const CLAVE_SESIONES = 'accesos/sesiones.json';
export const COOKIE_NONCE = 'at_nonce';
const VIDA_NONCE = 10 * 60;
const MAX_SESIONES = 2000;

const correos = (lista) => String(lista ?? '').split(',').map((c) => normalizarCorreo(c)).filter(Boolean);
const clienteDe = (env) => String(env.GOOGLE_CLIENT_ID ?? '').trim();

export const googleActivo = (env) => /^[\w.-]+\.apps\.googleusercontent\.com$/.test(clienteDe(env)) && firmaSesionActiva(env);
export const equipoEntra = (env) => String(env.GOOGLE_EQUIPO ?? '').trim().toLowerCase() === 'si';

// ── El número de un solo uso que la página /entrar pasa a Google ──────────
export function nuevoNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const cookieNonce = (nonce) => `${COOKIE_NONCE}=${nonce}; Path=/api/entrar-google; HttpOnly; Secure; SameSite=Strict; Max-Age=${VIDA_NONCE}`;
export const borrarNonce = () => `${COOKIE_NONCE}=; Path=/api/entrar-google; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
function nonceDe(request) {
  for (const parte of String(request.headers.get('cookie') ?? '').split(';')) {
    const [nombre, ...valor] = parte.trim().split('=');
    if (nombre === COOKIE_NONCE) return valor.join('=');
  }
  return null;
}

// ── El comprobante de Google ──────────────────────────────────────────────
// Devuelve { correo, nombre } o { error } con el motivo (para la prueba y el
// registro; a la persona se le dice algo genérico).
export async function verificarComprobante(credencial, { clienteId, nonce, ahora = Date.now(), fetchImpl = fetch }) {
  if (typeof credencial !== 'string' || credencial.length > 8192) return { error: 'formato' };
  const carga = await cargaFirmada(credencial, LLAVES_GOOGLE, fetchImpl);
  if (!carga) return { error: 'firma' };
  const segundos = Math.floor(ahora / 1000);
  const audiencias = Array.isArray(carga.aud) ? carga.aud : [carga.aud];
  if (!clienteId || !audiencias.includes(clienteId)) return { error: 'otra_app' };
  if (!EMISORES.has(carga.iss)) return { error: 'emisor' };
  if (typeof carga.exp !== 'number' || carga.exp < segundos) return { error: 'vencido' };
  if (typeof carga.iat === 'number' && carga.iat > segundos + 300) return { error: 'vencido' };
  if (!nonce || carga.nonce !== nonce) return { error: 'nonce' };
  if (carga.email_verified !== true && carga.email_verified !== 'true') return { error: 'sin_verificar' };
  const correo = normalizarCorreo(carga.email);
  if (!correo) return { error: 'sin_correo' };
  return { correo, nombre: typeof carga.name === 'string' ? carga.name.slice(0, 120) : null };
}

// ── Quién tiene acceso ────────────────────────────────────────────────────
// Coordinación: los correos de EDITORES (en tu espacio, tú). Equipo: una
// persona activa con ese correo, si la entrada del equipo está encendida.
// Devuelve { rol, editor, personaId? } o null.
export function accesoDe(correo, env, datos) {
  const limpio = normalizarCorreo(correo);
  if (!limpio) return null;
  const persona = personaPorCorreo(datos, limpio);
  if (correos(env.EDITORES).includes(limpio)) {
    return { rol: 'coordinacion', editor: true, ...(persona ? { personaId: persona.id } : {}) };
  }
  if (!equipoEntra(env) || !persona) return null;
  return { rol: 'equipo', editor: false, personaId: persona.id };
}

// ── Sesiones abiertas ─────────────────────────────────────────────────────
async function leerSesiones(bucket) {
  const objeto = await bucket.get(CLAVE_SESIONES);
  if (!objeto) return [];
  try {
    const lista = JSON.parse(await objeto.text());
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}
const guardarSesiones = (bucket, lista) => bucket.put(CLAVE_SESIONES, JSON.stringify(lista), { httpMetadata: { contentType: 'application/json' } });
const vencida = (s, ahora) => Date.parse(s.creada) + DURACION_SESION * 1000 < ahora;

// Abre una sesión (y poda las vencidas). Devuelve el registro.
export async function abrirSesionGoogle(bucket, { correo, nombre, agente }, { ahora = Date.now() } = {}) {
  const sesion = {
    id: crypto.randomUUID(),
    correo,
    nombre: nombre ?? null,
    agente: String(agente ?? '').slice(0, 160) || null,
    creada: new Date(ahora).toISOString(),
    cerrada: null,
  };
  const vigentes = (await leerSesiones(bucket)).filter((s) => !vencida(s, ahora) && !s.cerrada);
  await guardarSesiones(bucket, [...vigentes.slice(-(MAX_SESIONES - 1)), sesion]);
  return sesion;
}

// Cierra una sesión (id) o todas las de un correo. Devuelve cuántas cerró.
export async function cerrarSesionesGoogle(bucket, { id, correo }, { ahora = Date.now() } = {}) {
  const buscado = normalizarCorreo(correo);
  if (!id && !buscado) return 0;
  const lista = await leerSesiones(bucket);
  let cerradas = 0;
  for (const s of lista) {
    if (s.cerrada) continue;
    if ((id && s.id === id) || (buscado && s.correo === buscado)) {
      s.cerrada = new Date(ahora).toISOString();
      cerradas += 1;
    }
  }
  if (cerradas) await guardarSesiones(bucket, lista);
  return cerradas;
}

// Sesiones abiertas y vigentes, con si hoy todavía tienen acceso.
export async function listarSesionesGoogle(bucket, env, datos, { ahora = Date.now() } = {}) {
  return (await leerSesiones(bucket))
    .filter((s) => !s.cerrada && !vencida(s, ahora))
    .map((s) => {
      const acceso = accesoDe(s.correo, env, datos);
      return { ...s, rol: acceso?.rol ?? null, conAcceso: Boolean(acceso) };
    });
}

// Cookie → { id, correo, editor, rol, personaId?, google: true } o null. Mira
// en cada petición la lista de sesiones y el acceso del correo.
export async function quienPorGoogle(request, env, bucket, leerDatos, { ahora = Date.now() } = {}) {
  if (!googleActivo(env)) return null;
  const carga = await leerSesion(request, env, { ahora });
  if (!carga || typeof carga.id !== 'string' || !carga.id.startsWith('g:')) return null;
  const id = carga.id.slice(2);
  const sesion = (await leerSesiones(bucket)).find((s) => s.id === id);
  if (!sesion || sesion.cerrada || vencida(sesion, ahora)) return null;
  const acceso = accesoDe(sesion.correo, env, await leerDatos());
  if (!acceso) return null;
  return { id: carga.id, sesionId: id, correo: sesion.correo, google: true, ...acceso };
}

// POST /api/entrar-google {credential}: verifica y abre la sesión.
// Devuelve { quien, cookie } o { estado, error }.
export async function entrarConGoogle(request, env, bucket, leerDatos, { ahora = Date.now(), fetchImpl = fetch } = {}) {
  let credencial;
  try { ({ credential: credencial } = JSON.parse((await request.text()) || '{}')); } catch { return { estado: 400, error: 'JSON no válido.' }; }
  const verificado = await verificarComprobante(credencial, {
    clienteId: clienteDe(env), nonce: nonceDe(request), ahora, fetchImpl,
  });
  if (verificado.error) {
    return { estado: 401, motivo: verificado.error, error: 'Google no pudo confirmar quién eres. Vuelve a intentarlo desde la página de entrada.' };
  }
  const acceso = accesoDe(verificado.correo, env, await leerDatos());
  if (!acceso) {
    return { estado: 403, motivo: 'sin_acceso', correo: verificado.correo, error: `${verificado.correo} no tiene acceso a este espacio. Pide a coordinación que te agregue al equipo con ese correo.` };
  }
  const sesion = await abrirSesionGoogle(bucket, {
    correo: verificado.correo, nombre: verificado.nombre, agente: request.headers.get('user-agent'),
  }, { ahora });
  const quien = { id: `g:${sesion.id}`, correo: verificado.correo };
  return {
    quien: { ...quien, ...acceso, sesionId: sesion.id },
    cookie: await cookieDeSesion(env, quien, ahora),
  };
}
