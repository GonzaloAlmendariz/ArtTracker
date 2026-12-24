// Google Calendar y Meet desde la app (18 dic 2026, pedido del dueño: «que
// pueda poner el enlace de la reunión y que [la persona] reciba una
// invitación»).
//
// Quien coordina conecta su Google Calendar en Ajustes › Accesos, igual que
// Drive: Google le pide el permiso de crear y cambiar eventos
// (calendar.events) y vuelve a /api/calendario/conectar/vuelta. El token de
// refresco queda en el almacén (accesos/calendario-dueno.json) y nunca sale
// por la API.
//
// Con eso, al agendar una reunión la app crea el evento en el calendario
// principal de esa cuenta con los invitados y, si se pide, un enlace de Meet.
// Google envía las invitaciones (sendUpdates=all). Cambiar la hora o la
// agenda actualiza el evento y avisa a los invitados; quitar la reunión lo
// cancela.
//
// Rutas (solo coordinación, desde la propia app):
//   GET  /api/calendario                       estado de la conexión
//   POST /api/calendario/conectar → {url}      ida a Google
//   GET  /api/calendario/conectar/vuelta       vuelta de Google (sin sesión)
//   POST /api/calendario/desconectar
//   POST /api/calendario/eventos {evento, invitados, crearMeet, googleId?}
//        → {googleId, enlaceMeet, enlaceGoogle, invitados}
//   POST /api/calendario/eventos/cancelar {googleId}
//
// Usa el mismo cliente web de «Entrar con Google» (GOOGLE_CLIENT_ID) y su
// secreto (GOOGLE_CLIENT_SECRET). En Google Cloud hay que activar la API de
// Google Calendar y sumar la dirección de vuelta a las URI autorizadas.

import { nonceEmitido, nuevoNonce } from './google.js';
import { URL_TOKEN } from './drive.js';
import {
  correoDelComprobante, cuentaEnUso, paginaVuelta as paginaVueltaDrive, puedeConectarDrive, URL_AUTORIZAR, URL_REVOCAR,
} from './drive-conexion.js';
import { ZONA_HORARIA } from '../../../app/src/lib/domain.js';

export const ALCANCE_CALENDARIO = 'https://www.googleapis.com/auth/calendar.events';
export const URL_EVENTOS = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
export const CLAVE_CALENDARIO_DUENO = 'accesos/calendario-dueno.json';
export const PREFIJO_CALENDARIO_PENDIENTE = 'accesos/calendario-pendiente/';
export const RUTA_VUELTA_CALENDARIO = '/api/calendario/conectar/vuelta';
export const COOKIE_CALENDARIO = 'at_cal';
export const MAX_INVITADOS = 50;
const VIDA = 10 * 60;

const clienteDe = (env) => String(env.GOOGLE_CLIENT_ID ?? '').trim();
const secretoDe = (env) => String(env.GOOGLE_CLIENT_SECRET ?? '').trim();

// Mismo requisito que Drive: cliente web válido, su secreto y la firma.
export const puedeConectarCalendario = puedeConectarDrive;

export class ErrorCalendario extends Error {
  constructor(codigo, mensaje, estado = 502) {
    super(mensaje);
    this.codigo = codigo;
    this.estado = estado;
  }
}

export async function conexionCalendario(bucket) {
  const objeto = await bucket?.get(CLAVE_CALENDARIO_DUENO);
  if (!objeto) return null;
  try {
    const c = JSON.parse(await objeto.text());
    return typeof c?.refreshToken === 'string' && c.refreshToken ? c : null;
  } catch {
    return null;
  }
}

// Lo que ve Ajustes y el diálogo de agendar: sin el token.
export async function estadoCalendario(env, bucket) {
  const puede = puedeConectarCalendario(env);
  const c = puede ? await conexionCalendario(bucket) : null;
  return {
    puedeConectar: puede,
    conectado: Boolean(c),
    ...(c ? { cuenta: c.correo ?? null, conectadaEl: c.conectada ?? null } : {}),
  };
}

export const cookieCalendario = (nonce) => `${COOKIE_CALENDARIO}=${nonce}; Path=${RUTA_VUELTA_CALENDARIO}; HttpOnly; Secure; SameSite=Lax; Max-Age=${VIDA}`;
export const borrarCookieCalendario = () => `${COOKIE_CALENDARIO}=; Path=${RUTA_VUELTA_CALENDARIO}; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
function cookieDe(request) {
  for (const parte of String(request.headers.get('cookie') ?? '').split(';')) {
    const [nombre, ...valor] = parte.trim().split('=');
    if (nombre === COOKIE_CALENDARIO) return valor.join('=');
  }
  return null;
}

// POST /api/calendario/conectar → { url, cookie }.
export async function empezarConexionCalendario(request, env, bucket, usuario, { ahora = Date.now() } = {}) {
  const nonce = await nuevoNonce(env, ahora);
  const origen = new URL(request.url).origin;
  await bucket.put(`${PREFIJO_CALENDARIO_PENDIENTE}${nonce}`, JSON.stringify({ correo: usuario.correo ?? null, origen, en: new Date(ahora).toISOString() }));
  const url = new URL(URL_AUTORIZAR);
  url.searchParams.set('client_id', clienteDe(env));
  url.searchParams.set('redirect_uri', `${origen}${RUTA_VUELTA_CALENDARIO}`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', `openid email ${ALCANCE_CALENDARIO}`);
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'consent');
  url.searchParams.set('state', nonce);
  if (usuario.correo && usuario.correo.includes('@')) url.searchParams.set('login_hint', usuario.correo);
  return { url: url.href, cookie: cookieCalendario(nonce) };
}

const OTRA_VEZ = 'Vuelve a pulsar "Conectar Google Calendar" en Ajustes.';

// GET /api/calendario/conectar/vuelta?code&state → { ok, cuenta } o { error }.
export async function terminarConexionCalendario(request, env, bucket, { fetchImpl = fetch, ahora = Date.now() } = {}) {
  const url = new URL(request.url);
  if (url.searchParams.get('error')) {
    return { error: url.searchParams.get('error') === 'access_denied' ? 'No diste el permiso en Google. Puedes volver a intentarlo cuando quieras.' : 'Google no terminó la conexión. Vuelve a intentarlo.' };
  }
  const estado = url.searchParams.get('state') ?? '';
  const codigo = url.searchParams.get('code') ?? '';
  if (!codigo || !estado || cookieDe(request) !== estado || !(await nonceEmitido(env, estado, ahora))) {
    return { error: `La conexión venció o se abrió en otro navegador. ${OTRA_VEZ}` };
  }
  const clave = `${PREFIJO_CALENDARIO_PENDIENTE}${estado}`;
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
      code: codigo, client_id: clienteDe(env), client_secret: secretoDe(env), redirect_uri: `${origen}${RUTA_VUELTA_CALENDARIO}`, grant_type: 'authorization_code',
    }),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) return { error: 'Google no aceptó el canje del permiso. Revisa el secreto GOOGLE_CLIENT_SECRET y la dirección de vuelta del cliente.' };
  const alcances = String(datos.scope ?? '').split(/\s+/);
  if (!alcances.includes(ALCANCE_CALENDARIO)) {
    return { error: 'Falta el permiso de Calendar: al conectar, marca la casilla "Ver y editar eventos en todos tus calendarios".' };
  }
  const anterior = await conexionCalendario(bucket);
  const refreshToken = typeof datos.refresh_token === 'string' && datos.refresh_token ? datos.refresh_token : anterior?.refreshToken;
  if (!refreshToken) return { error: 'Google no entregó un permiso duradero. Vuelve a intentarlo.' };
  const cuenta = correoDelComprobante(datos.id_token);
  await bucket.put(CLAVE_CALENDARIO_DUENO, JSON.stringify({
    refreshToken, correo: cuenta, conectada: new Date(ahora).toISOString(), por: quien.correo ?? null,
  }), { httpMetadata: { contentType: 'application/json' } });
  olvidarTokenCalendario();
  return { ok: true, cuenta, por: quien.correo ?? null };
}

// POST /api/calendario/desconectar: revoca en Google y lo olvida aquí.
export async function desconectarCalendario(bucket, { fetchImpl = fetch } = {}) {
  const c = await conexionCalendario(bucket);
  if (!c) return { ok: true, habia: false };
  if (!(await cuentaEnUso(bucket, CLAVE_CALENDARIO_DUENO, c.correo))) {
    try {
      await fetchImpl(URL_REVOCAR, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: c.refreshToken }),
      });
    } catch { /* si Google no responde, igual se borra aquí */ }
  }
  await bucket.put(CLAVE_CALENDARIO_DUENO, JSON.stringify({ desconectada: new Date().toISOString(), cuenta: c.correo ?? null }), { httpMetadata: { contentType: 'application/json' } });
  olvidarTokenCalendario();
  return { ok: true, habia: true, cuenta: c.correo ?? null };
}

export function paginaVueltaCalendario({ ok, cuenta, error }) {
  return paginaVueltaDrive({
    ok, cuenta, error,
    titulo: ok ? 'Google Calendar conectado' : 'Google Calendar no se conectó',
    texto: ok
      ? `Listo: al agendar una reunión, la app puede crear el evento${cuenta ? ` en el calendario de ${cuenta}` : ''}, con su enlace de Meet, y Google envía las invitaciones.`
      : error,
  });
}

let cacheToken = { clave: '', token: '', hasta: 0 };
export function olvidarTokenCalendario() { cacheToken = { clave: '', token: '', hasta: 0 }; }

async function tokenCalendario(env, bucket, { fetchImpl = fetch, ahora = Date.now() } = {}) {
  const c = await conexionCalendario(bucket);
  if (!c) throw new ErrorCalendario('sin_conectar', 'Google Calendar no está conectado. Conéctalo en Ajustes › Accesos.', 409);
  const clave = `${clienteDe(env)}:${c.refreshToken}`;
  if (cacheToken.clave === clave && cacheToken.hasta > ahora + 60_000) return cacheToken.token;
  const r = await fetchImpl(URL_TOKEN, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token', client_id: clienteDe(env), client_secret: secretoDe(env), refresh_token: c.refreshToken,
    }),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok || typeof datos.access_token !== 'string') {
    if (datos.error === 'invalid_grant') {
      throw new ErrorCalendario('credencial', 'El permiso de Google Calendar venció o se retiró. Vuelve a conectarlo en Ajustes › Accesos.', 409);
    }
    throw new ErrorCalendario('credencial', 'Google no aceptó el permiso de Calendar.');
  }
  cacheToken = { clave, token: datos.access_token, hasta: ahora + (Number(datos.expires_in) || 3600) * 1000 };
  return datos.access_token;
}

// ---- El evento ---------------------------------------------------------

const CORREO = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;
export const correoValido = (correo) => CORREO.test(String(correo ?? '').trim()) && String(correo).trim().length <= 254;

export function invitadosLimpios(lista) {
  const vistos = new Set();
  const salida = [];
  for (const valor of Array.isArray(lista) ? lista : []) {
    const correo = String(valor ?? '').trim().toLowerCase();
    if (!correoValido(correo) || vistos.has(correo)) continue;
    vistos.add(correo);
    salida.push(correo);
    if (salida.length === MAX_INVITADOS) break;
  }
  return salida;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^\d{2}:\d{2}$/;
const diaSiguiente = (fecha) => {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

// El cuerpo que se envía a Google. Sin horas, el evento es de día completo.
export function cuerpoEventoGoogle(evento, { invitados = [], crearMeet = false, conMeetPrevio = false, zona = ZONA_HORARIA, solicitud = '' } = {}) {
  const titulo = String(evento?.titulo ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const fecha = String(evento?.fecha ?? '');
  if (!titulo) throw new ErrorCalendario('invalido', 'La reunión necesita un título.', 400);
  if (!FECHA.test(fecha)) throw new ErrorCalendario('invalido', 'La reunión necesita una fecha válida.', 400);
  const inicio = String(evento?.horaInicio ?? '');
  const fin = String(evento?.horaFin ?? '');
  const conHora = HORA.test(inicio) && HORA.test(fin) && fin > inicio;
  const descripcion = String(evento?.descripcion ?? '').slice(0, 6000);
  const enlace = String(evento?.enlace ?? '').trim();
  const cuerpo = {
    summary: titulo,
    description: descripcion,
    start: conHora ? { dateTime: `${fecha}T${inicio}:00`, timeZone: zona } : { date: fecha },
    end: conHora ? { dateTime: `${fecha}T${fin}:00`, timeZone: zona } : { date: diaSiguiente(fecha) },
    attendees: invitadosLimpios(invitados).map((email) => ({ email })),
  };
  // Un enlace propio (Zoom, Teams, otro Meet) va como lugar del evento.
  // Siempre se envía (aunque vacío): con PATCH, omitirlo dejaría el lugar viejo.
  if (/^https:\/\//i.test(enlace) && !(conMeetPrevio && /^https:\/\/meet\.google\.com\//i.test(enlace))) cuerpo.location = enlace.slice(0, 500);
  else cuerpo.location = String(evento?.ubicacion ?? '').trim().slice(0, 500);
  if (crearMeet && !conMeetPrevio) {
    cuerpo.conferenceData = { createRequest: { requestId: solicitud || crypto.randomUUID(), conferenceSolutionKey: { type: 'hangoutsMeet' } } };
  }
  if (evento?.id) cuerpo.extendedProperties = { private: { arttrackerEventoId: String(evento.id).slice(0, 100) } };
  return cuerpo;
}

const enlaceMeetDe = (g) => g?.hangoutLink
  ?? (g?.conferenceData?.entryPoints ?? []).find((p) => p.entryPointType === 'video')?.uri
  ?? null;

async function pedirGoogle(url, opciones, token, fetchImpl) {
  const r = await fetchImpl(url, {
    ...opciones,
    headers: { authorization: `Bearer ${token}`, ...(opciones.body ? { 'content-type': 'application/json' } : {}) },
  });
  if (r.status === 204) return {};
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) {
    const razon = datos?.error?.errors?.[0]?.reason ?? datos?.error?.status ?? '';
    if (r.status === 403 && /accessNotConfigured|SERVICE_DISABLED/i.test(`${razon} ${datos?.error?.message ?? ''}`)) {
      throw new ErrorCalendario('api_apagada', 'La API de Google Calendar no está activada en el proyecto de Google Cloud. Actívala y vuelve a intentarlo.', 409);
    }
    if (r.status === 404 || r.status === 410) throw new ErrorCalendario('no_existe', 'Ese evento ya no está en Google Calendar.', 404);
    if (r.status === 401) throw new ErrorCalendario('credencial', 'Google no aceptó el permiso de Calendar. Vuelve a conectarlo en Ajustes › Accesos.', 409);
    throw new ErrorCalendario('google', 'Google Calendar no aceptó el evento. Vuelve a intentarlo en un momento.');
  }
  return datos;
}

const ID_GOOGLE = /^[a-v0-9]{5,1024}$/;

// Crea o actualiza el evento y envía o actualiza las invitaciones.
export async function guardarEventoGoogle(env, bucket, { evento, invitados, crearMeet, googleId } = {}, { fetchImpl = fetch } = {}) {
  if (googleId != null && !ID_GOOGLE.test(String(googleId))) throw new ErrorCalendario('invalido', 'Ese evento de Google no es válido.', 400);
  const token = await tokenCalendario(env, bucket, { fetchImpl });
  const lista = invitadosLimpios(invitados);
  let previo = null;
  if (googleId) previo = await pedirGoogle(`${URL_EVENTOS}/${googleId}`, { method: 'GET' }, token, fetchImpl);
  // Una conferencia pedida que aún no tiene enlace también cuenta: no se pide otra.
  const conMeetPrevio = Boolean(enlaceMeetDe(previo) || previo?.conferenceData);
  const cuerpo = cuerpoEventoGoogle(evento, { invitados: lista, crearMeet: Boolean(crearMeet), conMeetPrevio });
  if (previo) {
    // PATCH junta lo nuevo con lo guardado: la fecha de antes se borra a mano al
    // pasar de una hora a todo el día, o al revés.
    for (const punta of ['start', 'end']) cuerpo[punta] = { date: null, dateTime: null, timeZone: null, ...cuerpo[punta] };
    // Y la lista de invitados se reemplaza entera: sin su respuesta, quien ya
    // aceptó volvería a "Sin responder".
    const antes = new Map((previo.attendees ?? []).map((a) => [String(a.email ?? '').toLowerCase(), a]));
    cuerpo.attendees = lista.map((email) => {
      const { responseStatus, comment, additionalGuests, optional } = antes.get(email) ?? {};
      return { email, ...Object.fromEntries(Object.entries({ responseStatus, comment, additionalGuests, optional }).filter(([, v]) => v != null)) };
    });
  }
  // Quitar Meet de un evento que ya lo tiene: se borra la conferencia.
  if (googleId && conMeetPrevio && !crearMeet) cuerpo.conferenceData = null;
  const consulta = 'conferenceDataVersion=1&sendUpdates=all';
  let g = googleId
    ? await pedirGoogle(`${URL_EVENTOS}/${googleId}?${consulta}`, { method: 'PATCH', body: JSON.stringify(cuerpo) }, token, fetchImpl)
    : await pedirGoogle(`${URL_EVENTOS}?${consulta}`, { method: 'POST', body: JSON.stringify(cuerpo) }, token, fetchImpl);
  // Meet a veces queda «pendiente» un instante: una segunda lectura lo trae.
  if (crearMeet && !enlaceMeetDe(g) && g?.id) {
    g = await pedirGoogle(`${URL_EVENTOS}/${g.id}`, { method: 'GET' }, token, fetchImpl).catch(() => g);
  }
  return {
    googleId: g.id,
    enlaceMeet: crearMeet ? enlaceMeetDe(g) : null,
    // Meet pedido aunque Google todavía no entregue el enlace (queda pendiente).
    conMeet: Boolean(crearMeet),
    enlaceGoogle: typeof g.htmlLink === 'string' && g.htmlLink.startsWith('https://') ? g.htmlLink : null,
    invitados: lista,
  };
}

// Cancela el evento y avisa a los invitados. Si ya no existe, no es error.
export async function cancelarEventoGoogle(env, bucket, { googleId } = {}, { fetchImpl = fetch } = {}) {
  if (!ID_GOOGLE.test(String(googleId ?? ''))) throw new ErrorCalendario('invalido', 'Ese evento de Google no es válido.', 400);
  const token = await tokenCalendario(env, bucket, { fetchImpl });
  try {
    await pedirGoogle(`${URL_EVENTOS}/${googleId}?sendUpdates=all`, { method: 'DELETE' }, token, fetchImpl);
  } catch (e) {
    if (e.codigo !== 'no_existe') throw e;
  }
  return { ok: true };
}
