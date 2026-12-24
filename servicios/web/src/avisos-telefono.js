// Avisos con la app cerrada (24 dic 2026, chat-ch17): cuando llega un mensaje
// dirigido a alguien, su teléfono o su computadora muestra un aviso.
//
//   GET  /api/chat/avisos          { clave } para suscribir este equipo
//   POST /api/chat/avisos          { direccion } este equipo recibe avisos
//   POST /api/chat/avisos/quitar   { direccion } deja de recibirlos
//   GET  /api/chat/aviso           qué decir, lo pide el service worker al llegar uno
//
// El aviso viaja vacío: Google, Apple o Mozilla solo saben que hay algo. El
// texto lo pide el service worker con la sesión de ese equipo, así que un
// acceso retirado no lo lee.
//
// Desde las 6:30 p. m. esperan a las 7:00 a. m. del siguiente día de trabajo,
// también lo urgente (Gonzalo, 24 dic). A esa hora sale uno por persona y solo
// si todavía tiene algo sin leer.
import { salidaEnHorario } from '../../../app/src/lib/horario-correo.js';

export const HORA_AVISOS = '07:00';
const VIDA_TOKEN_S = 12 * 60 * 60;
const VIDA_AVISO_S = 12 * 60 * 60;
// Solo los servicios de avisos de los navegadores: el servidor no llama a otra dirección.
const SERVICIOS = [/^fcm\.googleapis\.com$/, /\.push\.apple\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

export function direccionValida(v) {
  if (typeof v !== 'string' || v.length > 1000) return null;
  try {
    const url = new URL(v);
    return url.protocol === 'https:' && !url.port && !url.username && SERVICIOS.some((s) => s.test(url.hostname)) ? url.href : null;
  } catch { return null; }
}

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const enTexto = (objeto) => b64url(new TextEncoder().encode(JSON.stringify(objeto)));
const ALGORITMO = { name: 'ECDSA', namedCurve: 'P-256' };

// La llave con que se firman los avisos se crea una vez y vive en el chat.
export async function llaveDeAvisos(chat) {
  const { llave } = await chat.pedir({ op: 'llaveAvisos' });
  if (llave) return llave;
  const par = await crypto.subtle.generateKey(ALGORITMO, true, ['sign', 'verify']);
  const nueva = {
    publica: b64url(await crypto.subtle.exportKey('raw', par.publicKey)),
    privada: await crypto.subtle.exportKey('jwk', par.privateKey),
  };
  return (await chat.pedir({ op: 'llaveAvisos', nueva })).llave;
}

async function enviarUno({ direccion, origen }, llave, { fetchImpl, ahora }) {
  const privada = await crypto.subtle.importKey('jwk', llave.privada, ALGORITMO, false, ['sign']);
  const cabeza = `${enTexto({ typ: 'JWT', alg: 'ES256' })}.${enTexto({ aud: new URL(direccion).origin, exp: Math.floor(ahora / 1000) + VIDA_TOKEN_S, sub: origen })}`;
  const firma = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privada, new TextEncoder().encode(cabeza));
  const r = await fetchImpl(direccion, {
    method: 'POST',
    headers: { authorization: `vapid t=${cabeza}.${b64url(firma)}, k=${llave.publica}`, ttl: String(VIDA_AVISO_S), urgency: 'high', 'content-length': '0' },
  });
  return r.status;
}

// Falló por ahora: sin red, demasiados avisos juntos o el servicio caído.
const pasajero = (estado) => estado === 0 || estado === 429 || estado >= 500;
const REINTENTO_MS = 10 * 60 * 1000;

// Manda un aviso a cada equipo. Los que ya no existen se borran, y a quien no le
// llegó a ninguno por una falla pasajera se le intenta de nuevo en unos minutos.
async function enviar(chat, equipos, { fetchImpl = fetch, ahora }) {
  if (!equipos.length) return 0;
  const llave = await llaveDeAvisos(chat);
  const estados = await Promise.all(equipos.map((e) => enviarUno(e, llave, { fetchImpl, ahora }).catch(() => 0)));
  const muertos = equipos.filter((_, i) => estados[i] === 404 || estados[i] === 410).map((e) => e.direccion);
  if (muertos.length) await chat.pedir({ op: 'quitarEquipos', direcciones: muertos });
  const llego = (i) => estados[i] >= 200 && estados[i] < 300;
  const avisados = new Set(equipos.filter((_, i) => llego(i)).map((e) => e.lector));
  const otraVez = [...new Set(equipos.filter((e, i) => pasajero(estados[i]) && !avisados.has(e.lector)).map((e) => e.lector))];
  if (otraVez.length) await chat.pedir({ op: 'avisosEnEspera', lectores: otraVez, salir: ahora + REINTENTO_MS });
  return estados.filter((_, i) => llego(i)).length;
}

// Tras publicar un mensaje. `verDe`: (equipo, canal) → { personaId, aCargo } si esa
// persona todavía puede leer ese canal, o null. Nunca hace fallar el envío.
export async function avisarDeMensaje(chat, datos, mensaje, { verDe, fetchImpl, ahora = Date.now() }) {
  try {
    const { equipos } = await chat.pedir({ op: 'equiposDeAvisos' });
    const lectores = new Map();
    for (const e of equipos) {
      const ve = lectores.has(e.lector) ? null : verDe(e, mensaje.canal);
      if (ve) lectores.set(e.lector, { lector: e.lector, ...ve });
    }
    if (!lectores.size) return 0;
    const { para } = await chat.pedir({ op: 'paraQuienes', id: mensaje.id, lectores: [...lectores.values()] });
    if (!para.length) return 0;
    const salida = salidaEnHorario(datos, ahora, HORA_AVISOS);
    if (salida > ahora) {
      await chat.pedir({ op: 'avisosEnEspera', lectores: para, salir: salida });
      return 0;
    }
    return await enviar(chat, equipos.filter((e) => para.includes(e.lector)), { fetchImpl, ahora });
  } catch (e) {
    console.error('No se pudo avisar del mensaje:', e);
    return 0;
  }
}

// Los que esperaron a las 7:00. `cuentaDe`: (equipo) → cuánto le queda sin leer.
// Fuera de horario siguen esperando: pudo agregarse un feriado o correr tarde.
export async function enviarAvisosEnEspera(chat, datos, { cuentaDe, fetchImpl, ahora = Date.now() }) {
  if (salidaEnHorario(datos, ahora, HORA_AVISOS) > ahora) return 0;
  const { lectores } = await chat.pedir({ op: 'tomarEspera', ahora });
  if (!lectores.length) return 0;
  try {
    const { equipos } = await chat.pedir({ op: 'equiposDeAvisos' });
    const listos = [];
    for (const lector of lectores) {
      const suyos = equipos.filter((e) => e.lector === lector);
      if (suyos.length && await cuentaDe(suyos[0]) > 0) listos.push(...suyos);
    }
    return await enviar(chat, listos, { fetchImpl, ahora });
  } catch (e) {
    await chat.pedir({ op: 'avisosEnEspera', lectores, salir: ahora + REINTENTO_MS });
    throw e;
  }
}
