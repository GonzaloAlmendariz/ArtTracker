// Reloj del reporte del equipo: mientras ArtTracker está abierto publica las
// hojas de la semana, trae los reportes cada pocos minutos y, a la hora
// límite, avisa quién envió y quién no. La conexión la hace Electron
// (window.arttracker.reporteEquipo); en la app web (build:nube) la hace el
// Worker con su propia clave (/api/reporte/*, ver servicios/web/src/reporte.js); en el
// navegador de desarrollo se usa un puente al servicio local (npm run local en
// servicios/reporte-equipo/).
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { addDays, hoyISO } from './domain.js';
import { ajustesCierreDia, esDiaDeCierre } from './cierre-dia.js';
import {
  ajustesReporteEquipo, estadoReportesDelDia, fusionarReportes, hojasDelEquipo, textoAvisoReportes,
} from './reporte-equipo.js';
import { guardarReportesEquipo, registrarAvisoListo } from './mutators.js';

const CADA_LECTURA_MS = 5 * 60 * 1000;
const CADA_REVISION_MS = 30 * 1000;
const ESPERA_PUBLICAR_MS = 4000;
// Pasadas tres horas de la hora límite ya no se avisa: la Mac estuvo apagada.
const VENTANA_AVISO_MS = 3 * 3600 * 1000;
const CLAVE_AVISADO = 'arttracker:reporte-avisado';

// ── Canal ───────────────────────────────────────────────────────────────────
function puenteDesarrollo() {
  const CLAVE = 'arttracker:reporte-dev';
  const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch { return null; } };
  const pedir = async (config, metodo, ruta, cuerpo) => {
    try {
      const respuesta = await fetch(`/__reporte${ruta}`, {
        method: metodo,
        headers: { authorization: `Bearer ${config.clave}`, 'content-type': 'application/json' },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      });
      const datos = await respuesta.json().catch(() => null);
      if (respuesta.status === 401) return { ok: false, error: 'La clave del servicio no es correcta.' };
      return datos?.ok ? datos : { ok: false, error: datos?.error || `El servicio respondió ${respuesta.status}.` };
    } catch {
      return { ok: false, error: 'No se pudo conectar con el servicio del reporte.' };
    }
  };
  return {
    estado: async () => ({ configurado: Boolean(leer()), url: leer()?.url ?? '' }),
    conectar: async ({ url, clave }) => {
      const prueba = await pedir({ clave }, 'GET', '/api/dueno/estado');
      if (!prueba.ok) return prueba;
      const origen = String(url).trim().replace(/\/+$/, '');
      try { localStorage.setItem(CLAVE, JSON.stringify({ url: origen, clave })); } catch { /* sin almacenamiento */ }
      return { ok: true, url: origen, avisoTelefono: Boolean(prueba.avisoTelefono) };
    },
    olvidar: async () => { try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } return { ok: true }; },
    publicar: async (paquete) => (leer() ? pedir(leer(), 'PUT', '/api/dueno/hojas', paquete) : { ok: false, error: 'Falta conectar el servicio del reporte.' }),
    leer: async (desde) => (leer() ? pedir(leer(), 'GET', `/api/dueno/reportes?desde=${desde}`) : { ok: false, error: 'Falta conectar el servicio del reporte.' }),
    avisos: async (desde) => (leer() ? pedir(leer(), 'GET', `/api/dueno/avisos?desde=${desde}`) : { ok: false, error: 'Falta conectar el servicio del reporte.' }),
    avisar: avisarEnNavegador,
  };
}

// Notificación del navegador para el aviso de la hora límite.
async function avisarEnNavegador({ title, body }) {
  if (typeof Notification === 'undefined') return false;
  if (Notification.permission === 'default') await Notification.requestPermission();
  if (Notification.permission === 'granted') new Notification(title, { body });
  return true;
}

// App web: la clave del servicio vive como secreto del Worker; el navegador
// nunca la ve. Conectar y olvidar se hacen en Cloudflare, no desde la app.
export function canalNube(fetchImpl = (...args) => globalThis.fetch(...args)) {
  const pedir = async (metodo, ruta, cuerpo) => {
    try {
      const respuesta = await fetchImpl(`/api/reporte${ruta}`, {
        method: metodo,
        credentials: 'same-origin',
        headers: cuerpo ? { 'content-type': 'application/json' } : {},
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      });
      const datos = await respuesta.json().catch(() => null);
      return datos?.ok ? datos : { ok: false, error: datos?.error || `El servidor respondió ${respuesta.status}.` };
    } catch {
      return { ok: false, error: 'Sin conexión con el servidor de ArtTracker.' };
    }
  };
  const enServidor = { ok: false, error: 'En la app web, el servicio del reporte se conecta en Cloudflare (REPORTE_URL y REPORTE_CLAVE). Ver servicios/web/LEEME.md.' };
  return {
    estado: async () => {
      const r = await pedir('GET', '/estado');
      return { configurado: Boolean(r.ok && r.configurado), url: r.url ?? '' };
    },
    conectar: async () => enServidor,
    olvidar: async () => enServidor,
    publicar: (paquete) => pedir('PUT', '/hojas', paquete),
    leer: (desde) => pedir('GET', `/reportes?desde=${encodeURIComponent(desde ?? '')}`),
    avisos: (desde) => pedir('GET', `/avisos?desde=${encodeURIComponent(desde ?? '')}`),
    avisar: avisarEnNavegador,
  };
}

let canalCache;
export function canalReporte() {
  if (canalCache !== undefined) return canalCache;
  if (typeof window === 'undefined') return null;
  canalCache = window.arttracker?.reporteEquipo
    ?? (import.meta.env?.VITE_BACKEND === 'nube' ? canalNube() : null)
    ?? (import.meta.env?.DEV ? puenteDesarrollo() : null);
  return canalCache;
}

// ── Estado compartido (lo lee el Reporte del día) ─────────────────────────────
let estado = { disponible: false, configurado: false, url: '', ultimaLectura: null, error: '', leyendo: false };
const oyentes = new Set();
const fijar = (parcial) => {
  estado = { ...estado, ...parcial };
  for (const oyente of oyentes) oyente();
};
const suscribir = (oyente) => { oyentes.add(oyente); return () => oyentes.delete(oyente); };
export const useEstadoReporte = () => useSyncExternalStore(suscribir, () => estado);

export async function refrescarConexion() {
  const canal = canalReporte();
  if (!canal) { fijar({ disponible: false }); return estado; }
  const { configurado, url } = await canal.estado();
  fijar({ disponible: true, configurado, url, error: '' });
  return estado;
}

export async function conectarServicio(datos) {
  const canal = canalReporte();
  if (!canal) return { ok: false, error: 'La conexión solo funciona en la app de escritorio.' };
  const res = await canal.conectar(datos);
  if (res.ok) fijar({ configurado: true, url: res.url, error: '' });
  return res;
}

export async function olvidarServicio() {
  await canalReporte()?.olvidar();
  fijar({ configurado: false, url: '', ultimaLectura: null });
}

// El último `data` y `mutate` que montó el reloj: «Traer reportes» los usa.
const vivo = { data: null, mutate: null };

async function traer() {
  const canal = canalReporte();
  if (!canal || !estado.configurado || !vivo.data) return null;
  fijar({ leyendo: true });
  const res = await canal.leer(addDays(hoyISO(), -7));
  if (!res.ok) { fijar({ leyendo: false, error: res.error }); return null; }
  vivo.mutate?.(guardarReportesEquipo(res.reportes));
  await traerAvisos(canal);
  fijar({ leyendo: false, error: '', ultimaLectura: new Date().toISOString() });
  return res.reportes;
}

// Productos que el equipo marcó listos: cada aviso nuevo abre su ronda de
// revisión (una sola vez) y avisa al dueño en el momento.
async function traerAvisos(canal) {
  if (!canal.avisos) return;
  const res = await canal.avisos(addDays(hoyISO(), -7));
  if (!res?.ok || !res.avisos?.length) return;
  let d = vivo.data;
  const nuevos = [];
  for (const aviso of res.avisos) {
    const siguiente = registrarAvisoListo(aviso)(d);
    if (siguiente !== d) { nuevos.push(aviso); d = siguiente; }
  }
  if (!nuevos.length) return;
  vivo.mutate?.((actual) => res.avisos.reduce((acc, aviso) => registrarAvisoListo(aviso)(acc), actual));
  const body = nuevos.length === 1
    ? `${nuevos[0].nombre}: ${nuevos[0].entregable}`
    : nuevos.map((aviso) => `${aviso.nombre}: ${aviso.entregable}`).join('; ');
  await canal.avisar?.({ title: nuevos.length === 1 ? 'Producto listo para revisión' : `${nuevos.length} productos listos para revisión`, body, destino: 'revisiones' });
}
export const traerReportesAhora = () => traer();

const leerAvisado = () => { try { return localStorage.getItem(CLAVE_AVISADO); } catch { return null; } };
const marcarAvisado = (fecha) => { try { localStorage.setItem(CLAVE_AVISADO, fecha); } catch { /* sin almacenamiento */ } };

// A la hora límite: trae lo último y avisa una vez por día.
async function revisarAviso() {
  const data = vivo.data;
  if (!data || !estado.configurado) return;
  const { hora, aviso } = ajustesCierreDia(data);
  const hoy = hoyISO();
  if (!aviso || !esDiaDeCierre(data, hoy) || leerAvisado() === hoy) return;
  const limiteMs = Date.parse(`${hoy}T${hora}:00-05:00`);
  const ahora = Date.now();
  if (ahora < limiteMs || ahora > limiteMs + VENTANA_AVISO_MS) return;
  marcarAvisado(hoy);
  const recibidos = await traer();
  const resumen = estadoReportesDelDia(recibidos ? fusionarReportes(vivo.data, recibidos) : vivo.data, hoy);
  const body = textoAvisoReportes(resumen);
  if (body) await canalReporte()?.avisar({ title: 'Reporte del equipo', body });
}

// Se monta una vez, en la raíz de la app.
export function useSincronizarReporte(data, mutate) {
  vivo.data = data;
  vivo.mutate = mutate;
  const activo = Boolean(data) && ajustesReporteEquipo(data).activo;
  const configurado = useSyncExternalStore(suscribir, () => estado.configurado);
  const publicado = useRef('');

  useEffect(() => { refrescarConexion(); }, []);

  // Publicar las hojas cuando cambian las tareas, el equipo o la hora.
  const paquete = useMemo(
    () => (activo && configurado ? JSON.stringify(hojasDelEquipo(data, hoyISO())) : ''),
    [activo, configurado, data],
  );
  useEffect(() => {
    if (!paquete || paquete === publicado.current) return undefined;
    const reloj = setTimeout(async () => {
      const res = await canalReporte()?.publicar(JSON.parse(paquete));
      if (res?.ok) publicado.current = paquete;
      else if (res) fijar({ error: res.error });
    }, ESPERA_PUBLICAR_MS);
    return () => clearTimeout(reloj);
  }, [paquete]);

  useEffect(() => {
    if (!activo || !configurado) return undefined;
    traer();
    const lectura = setInterval(traer, CADA_LECTURA_MS);
    const revision = setInterval(revisarAviso, CADA_REVISION_MS);
    revisarAviso();
    return () => { clearInterval(lectura); clearInterval(revision); };
  }, [activo, configurado]);
}
