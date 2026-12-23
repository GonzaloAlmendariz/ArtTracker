// App de escritorio con el servidor como única fuente (tanda 0c-2).
//
// El proceso principal guarda la sesión y habla con el servidor
// (app/electron/servidor.cjs); la interfaz usa el mismo backend que la web
// (backend-nube.js) con un fetch que va por IPC. Aquí, la lógica pura:
//   - fetchPorIpc: el fetch que entiende backend-nube, sobre servidor.pedir.
//   - abrirConServidor: qué abrir al arrancar (servidor, copia sin conexión o
//     versión vieja) y en qué modo.
//   - avisoServidor y textos de la hora de la copia, en hora de Lima.
import { versionAlcanza } from './version-app.js';

// Dónde se descarga la versión nueva de la app de escritorio: ajuste de la
// instalación (package.json › config.urlDescarga, que vite pasa como
// __URL_DESCARGA__), no va en el código. Sin ajuste, el aviso no ofrece enlace.
/* global __URL_DESCARGA__ */
export const URL_DESCARGA_APP = (typeof __URL_DESCARGA__ !== 'undefined' && __URL_DESCARGA__) || null;

const SIN_CUERPO = new Set([101, 204, 205, 304]);

// fetch(recurso, opciones) → Response, sobre pedir(ruta, opciones) del
// proceso principal. Sin red, rechaza como fetch (TypeError) para que
// backend-nube lo marque «sin conexión».
export function fetchPorIpc(pedir) {
  return async (recurso, opciones = {}) => {
    const url = new URL(String(recurso), 'http://servidor.invalid');
    const ruta = `${url.pathname}${url.search}`;
    const r = await pedir(ruta, { method: opciones.method ?? 'GET', headers: opciones.headers ?? {}, body: opciones.body });
    if (!r || r.error) {
      if (r?.error === 'no_conectado') {
        return new Response('{"ok":false,"error":"Tu sesión con el servidor venció. Vuelve a pegar tu enlace en Ajustes."}', { status: 401, headers: { 'content-type': 'application/json' } });
      }
      throw new TypeError(r?.error === 'ruta_no_permitida' ? 'Ruta no permitida.' : 'Failed to fetch');
    }
    const status = Number(r.status) >= 200 && Number(r.status) <= 599 ? Number(r.status) : 502;
    return new Response(SIN_CUERPO.has(status) ? null : (r.body ?? ''), { status, headers: r.headers ?? {} });
  };
}

// true si la app no alcanza la versión mínima del servidor.
export function versionDesactualizada(version, minima) {
  if (!minima) return false;
  return !versionAlcanza(version, minima);
}

// Qué abrir al arrancar conectado. Devuelve
//   { datos, modo: 'servidor' | 'version-vieja' | 'sin-conexion', motivo, sincronizado }
// y lanza (carga fallida) si no hay servidor ni copia.
//   motivo (sin-conexion): 'red' | 'sesion' | 'vacio' | 'error'
export async function abrirConServidor({ fetchImpl, backend, leerCopia, version, sinSesion = () => false }) {
  let minima = null;
  try {
    const r = await fetchImpl('/api/version', { cache: 'no-store' });
    if (r.ok) minima = (await r.json())?.minima ?? null;
  } catch {
    // Sin red: la carga de abajo lo confirma y abre la copia.
  }
  let motivo;
  let fallo = null;
  try {
    const datos = await backend.load();
    if (datos) {
      const vieja = versionDesactualizada(version, minima);
      return { datos, modo: vieja ? 'version-vieja' : 'servidor', minima, motivo: null, sincronizado: null };
    }
    motivo = 'vacio';
  } catch (error) {
    fallo = error;
    motivo = sinSesion() ? 'sesion' : error?.sinConexion ? 'red' : 'error';
  }
  const copia = await leerCopia().catch(() => null);
  if (!copia?.datos) {
    const error = fallo ?? new Error('El servidor no tiene datos y esta Mac no tiene una copia.');
    if (motivo === 'red') error.sinConexion = true;
    throw error;
  }
  return { datos: copia.datos, modo: 'sin-conexion', minima, motivo, sincronizado: copia.sincronizado ?? null };
}

// --- Hora de la copia, en hora de Lima ---
const ZONA = 'America/Lima';
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

function partesLima(fecha) {
  const partes = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(fecha).map((p) => [p.type, p.value]));
  return {
    dia: `${partes.year}-${partes.month}-${partes.day}`,
    mes: Number(partes.month), diaMes: Number(partes.day), hora: Number(partes.hour) % 24, minuto: Number(partes.minute),
  };
}

const horaLegible = ({ hora, minuto }) => `${hora % 12 || 12}:${String(minuto).padStart(2, '0')} ${hora >= 12 ? 'p. m.' : 'a. m.'}`;

// «las 3:40 p. m.» hoy; «del 12 dic a las 3:40 p. m.» otro día; null sin hora.
export function cuandoSeSincronizo(iso, ahora = new Date()) {
  const fecha = iso ? new Date(iso) : null;
  if (!fecha || Number.isNaN(fecha.getTime())) return null;
  const p = partesLima(fecha);
  const hoy = partesLima(ahora);
  const articulo = p.hora % 12 === 1 ? 'la' : 'las';
  if (p.dia === hoy.dia) return `${articulo} ${horaLegible(p)}`;
  return `del ${p.diaMes} ${MESES[p.mes - 1]}${p.dia.slice(0, 4) !== hoy.dia.slice(0, 4) ? ` de ${p.dia.slice(0, 4)}` : ''} a ${articulo} ${horaLegible(p)}`;
}

// «Sin conexión. Datos de las 3:40 p. m.»
export function textoSinConexion(iso, ahora = new Date()) {
  const cuando = cuandoSeSincronizo(iso, ahora);
  // La hora ya termina en «m.»: no se agrega otro punto.
  return cuando ? `Sin conexión. Datos ${cuando.startsWith('del ') ? cuando : `de ${cuando}`}` : 'Sin conexión.';
}

// El aviso tranquilo de arriba: { titulo, detalle, accion? } o null.
export function avisoServidor(estado, ahora = new Date()) {
  if (!estado) return null;
  if (estado.modo === 'version-vieja') {
    return {
      tipo: 'version',
      titulo: 'Hay una versión nueva de ArtTracker.',
      detalle: 'Descárgala para seguir guardando. Mientras tanto puedes consultar todo, pero los cambios no se guardan.',
      ...(URL_DESCARGA_APP ? { accion: { etiqueta: 'Descargar versión nueva', url: URL_DESCARGA_APP } } : {}),
    };
  }
  if (estado.modo !== 'sin-conexion') return null;
  const titulo = textoSinConexion(estado.sincronizado, ahora);
  const detalles = {
    sesion: 'Tu sesión con el servidor venció. Pega de nuevo tu enlace personal en Ajustes › Servidor. Mientras tanto se puede consultar esta copia.',
    vacio: 'El servidor no tiene datos. Se puede consultar la copia de esta Mac. Para editar, revisa el servidor en Ajustes › Servidor.',
    error: 'El servidor no respondió bien. Se puede consultar todo. ArtTracker vuelve a intentarlo solo.',
    red: 'Se puede consultar todo. Para editar, espera a que vuelva la conexión. ArtTracker vuelve a intentarlo solo.',
  };
  return { tipo: 'sin-conexion', titulo, detalle: detalles[estado.motivo] ?? detalles.red };
}
