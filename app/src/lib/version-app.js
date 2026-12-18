// Versión de la app y señales de que la copia abierta quedó vieja.
//
// - VERSION_APP: la versión de app/package.json, fijada en el build por Vite
//   (`__VERSION_APP__`, ver vite.config.js). Fuera de Vite (pruebas, Worker)
//   vale null y quien la necesite la recibe por parámetro.
// - compararVersiones: semver numérico (1.10.0 > 1.9.0), no como texto.
// - marcarVersionVieja / alCambiarVersionVieja: el servidor rechazó un guardado
//   porque esta copia de la app es vieja (426); la interfaz lo escucha para
//   pedir recargar en vez de reintentar.
// - esErrorDeCargaDeModulo: una sección no pudo descargar su código (después
//   de publicar, los archivos con el hash anterior ya no existen); se arregla
//   recargando la página, no remontando la sección.

/* global __VERSION_APP__ */
export const VERSION_APP = typeof __VERSION_APP__ === 'undefined' ? null : __VERSION_APP__;

export const CABECERA_VERSION = 'x-arttracker-version';

const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

function partes(version) {
  const m = SEMVER.exec(String(version ?? '').trim());
  if (!m) return null;
  return { nums: [Number(m[1]), Number(m[2]), Number(m[3])], previa: m[4] ?? null };
}

export const versionValida = (version) => partes(version) !== null;

// -1, 0 o 1. Una versión previa (1.2.0-beta) va antes que la final (1.2.0).
// Lanza si alguna no es semver: quien llama decide qué hacer con una inválida.
export function compararVersiones(a, b) {
  const pa = partes(a);
  const pb = partes(b);
  if (!pa || !pb) throw new Error(`Versión no válida: ${!pa ? a : b}`);
  for (let i = 0; i < 3; i += 1) {
    if (pa.nums[i] !== pb.nums[i]) return pa.nums[i] < pb.nums[i] ? -1 : 1;
  }
  if (pa.previa === pb.previa) return 0;
  if (pa.previa === null) return 1;
  if (pb.previa === null) return -1;
  return compararPrevias(pa.previa, pb.previa);
}

// Precedencia semver de la parte previa: por identificadores separados por
// punto; los numéricos se comparan como números y van antes que los de texto;
// con todo igual, la lista más corta va antes (beta < beta.1).
function compararPrevias(a, b) {
  const ia = a.split('.');
  const ib = b.split('.');
  for (let i = 0; i < Math.max(ia.length, ib.length); i += 1) {
    if (ia[i] === undefined) return -1;
    if (ib[i] === undefined) return 1;
    const na = /^\d+$/.test(ia[i]);
    const nb = /^\d+$/.test(ib[i]);
    if (na && nb) {
      const d = Number(ia[i]) - Number(ib[i]);
      if (d !== 0) return d < 0 ? -1 : 1;
    } else if (na !== nb) {
      return na ? -1 : 1;
    } else if (ia[i] !== ib[i]) {
      return ia[i] < ib[i] ? -1 : 1;
    }
  }
  return 0;
}

// true si `version` (la que trae la app) alcanza la mínima. Sin versión o con
// una inválida, no alcanza.
export function versionAlcanza(version, minima) {
  if (!versionValida(version)) return false;
  if (!versionValida(minima)) return true;
  return compararVersiones(version, minima) >= 0;
}

// --- La copia abierta es vieja (aviso para la interfaz) ---
let versionVieja = false;
const oyentes = new Set();

export function marcarVersionVieja() {
  if (versionVieja) return;
  versionVieja = true;
  for (const oyente of oyentes) {
    try { oyente(); } catch (e) { console.error(e); }
  }
}
export const versionViejaMarcada = () => versionVieja;
export function alCambiarVersionVieja(oyente) {
  oyentes.add(oyente);
  return () => { oyentes.delete(oyente); };
}
// Solo para pruebas.
export function _olvidarVersionVieja() { versionVieja = false; }

// --- Fallo al descargar el código de una sección ---
const CARGA_FALLIDA = [
  /failed to fetch dynamically imported module/i, // Chrome, Edge
  /error loading dynamically imported module/i, // Firefox
  /importing a module script failed/i, // Safari
  /unable to preload css/i, // Vite, CSS de un chunk
  /loading (css )?chunk [\w-]+ failed/i,
  /(does not|doesn't) provide an export named/i, // un archivo viejo en caché junto a uno nuevo
];

export function esErrorDeCargaDeModulo(error) {
  if (!error) return false;
  if (error.name === 'ChunkLoadError') return true;
  const texto = String(error.message ?? error);
  return CARGA_FALLIDA.some((patron) => patron.test(texto));
}

// --- ¿Hay una versión nueva publicada? ---
// Tras publicar, una pestaña abierta con la versión anterior puede fallar al
// abrir una sección de formas que no siempre dicen «no se pudo descargar»
// (piezas de dos versiones mezcladas). La app publicada arranca con un único
// script de entrada (assets/index-<hash>.js): si el index.html del servidor
// apunta a otro, esta pestaña es vieja y lo que corresponde es recargar.
const SCRIPT_MODULO = /<script\b[^>]*\btype=["']module["'][^>]*>/gi;
const ATRIBUTO_SRC = /\bsrc=["']([^"']+)["']/i;

export function scriptDeEntrada(html) {
  for (const etiqueta of String(html ?? '').match(SCRIPT_MODULO) ?? []) {
    const src = ATRIBUTO_SRC.exec(etiqueta)?.[1];
    if (src) return src;
  }
  return null;
}

const nombreDeArchivo = (ruta) => String(ruta ?? '').split(/[?#]/)[0].split('/').pop();

export async function hayVersionNueva({
  fetchImpl = globalThis.fetch?.bind(globalThis),
  doc = globalThis.document,
  ubicacion = globalThis.location,
  ahora = Date.now,
} = {}) {
  try {
    if (!fetchImpl || !/^https?:$/.test(ubicacion?.protocol ?? '')) return false;
    const actual = doc?.querySelector?.('script[type="module"][src]')?.getAttribute('src');
    if (!actual || !/\/assets\//.test(actual)) return false; // en desarrollo no hay versiones
    // Con una marca en la consulta: la app guardada para usarse sin red
    // (sw.js) respondería «/» con el index.html de la versión vieja.
    const pedido = new URL('/', ubicacion.href);
    pedido.searchParams.set('version', String(ahora()));
    const respuesta = await fetchImpl(pedido.href, { cache: 'no-store', credentials: 'same-origin' });
    if (!respuesta?.ok) return false;
    const nuevo = scriptDeEntrada(await respuesta.text());
    return Boolean(nuevo) && nombreDeArchivo(nuevo) !== nombreDeArchivo(actual);
  } catch {
    return false;
  }
}
