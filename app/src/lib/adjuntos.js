// Archivos entregados por la app junto con una versión (21 dic). Quien tiene
// a cargo el producto los sube desde su computadora al enviar la versión; el
// servidor los guarda (servicios/web/src/archivos.js) y la ronda lleva la
// lista en `adjuntos`:
//   ronda.adjuntos: [{ id, nombre, tipo, bytes, subidoEn, subidoPor?, pieza?, excel? }]
// Distinto de ronda.archivo, que apunta a un archivo que ya está en Drive.
//
// Lógica pura, compartida por la app y el Worker.

export const ID_ADJUNTO = /^ad-[a-z0-9]{8,32}$/;
export const MAX_BYTES_ADJUNTO = 20 * 1024 * 1024;
export const MAX_ADJUNTOS = 12;

const lista = (v) => (Array.isArray(v) ? v : []);
const instante = (v) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : null);

// Un nombre de archivo que se puede mostrar y usar en la descarga: sin rutas,
// sin caracteres de control, hasta 160 caracteres.
export function nombreDeAdjunto(valor) {
  const base = String(valor ?? '').split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  const nombre = base.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (nombre.length <= 160) return nombre;
  // Se acorta el nombre, no su extensión: sin ella el archivo no se abre. Por
  // letras enteras, porque medio emoji no se puede enviar.
  const extension = nombre.match(/\.[a-z0-9]{1,10}$/i)?.[0] ?? '';
  let corto = '';
  for (const letra of nombre.slice(0, nombre.length - extension.length)) {
    if (corto.length + letra.length + extension.length > 160) break;
    corto += letra;
  }
  return `${corto.trimEnd()}${extension}`;
}

export function tamanoLegible(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  const mb = n / (1024 * 1024);
  return `${mb < 10 ? mb.toFixed(1).replace('.', ',') : Math.round(mb)} MB`;
}

const MAX_COLUMNAS_MARCADAS = 6;
const entero = (v, tope = 10_000_000) => (Number.isFinite(v) && v > 0 ? Math.min(Math.round(v), tope) : 0);
// Lo que se leyó de un Excel antes de enviarlo (lib/leer-excel-enviado.js): solo
// cifras y nombres de columnas, nunca lo que dice una celda.
export function normalizarExcel(v) {
  if (!v || typeof v !== 'object') return null;
  const personales = lista(v.personales).filter((p) => typeof p === 'string' && p.trim()).map((p) => p.trim().slice(0, 60)).slice(0, MAX_COLUMNAS_MARCADAS);
  const limpio = {
    casos: entero(v.casos), columnas: entero(v.columnas), hojas: entero(v.hojas),
    ...(personales.length ? { personales } : {}),
    ...(entero(v.repetidos) ? { repetidos: entero(v.repetidos) } : {}),
  };
  return limpio.columnas ? limpio : null;
}

export function normalizarAdjunto(a) {
  if (!a || typeof a !== 'object' || !ID_ADJUNTO.test(a.id ?? '')) return null;
  const nombre = nombreDeAdjunto(a.nombre);
  if (!nombre) return null;
  const bytes = Number.isFinite(a.bytes) && a.bytes > 0 ? Math.round(a.bytes) : null;
  return {
    id: a.id,
    nombre,
    ...(typeof a.tipo === 'string' && a.tipo.length <= 120 ? { tipo: a.tipo } : {}),
    ...(bytes ? { bytes } : {}),
    ...(instante(a.subidoEn) ? { subidoEn: a.subidoEn } : {}),
    ...(typeof a.subidoPor === 'string' && a.subidoPor ? { subidoPor: a.subidoPor } : {}),
    // Qué parte de la entrega es, si la persona la eligió (lib/piezas-de-entrega.js).
    ...(typeof a.pieza === 'string' && a.pieza.length <= 60 ? { pieza: a.pieza } : {}),
    ...(normalizarExcel(a.excel) ? { excel: normalizarExcel(a.excel) } : {}),
  };
}

// Sin repetidos y con tope.
export function normalizarAdjuntos(valor) {
  const vistos = new Set();
  const salida = [];
  for (const a of lista(valor)) {
    const limpio = normalizarAdjunto(a);
    if (!limpio || vistos.has(limpio.id)) continue;
    vistos.add(limpio.id);
    salida.push(limpio);
    if (salida.length >= MAX_ADJUNTOS) break;
  }
  return salida;
}

export const urlDeAdjunto = (adjunto) => `/api/archivos/${encodeURIComponent(adjunto.id)}`;

// Todos los archivos de una versión en un .zip (servicios/web/src/archivos.js).
export const urlDeZip = (adjuntos, nombre) => `/api/archivos/zip?ids=${adjuntos.map((a) => encodeURIComponent(a.id)).join(',')}&nombre=${encodeURIComponent(nombre)}`;

// La extensión en mayúsculas para la etiqueta del archivo (XLSX, QMD…).
export function extensionDe(nombre) {
  const m = String(nombre ?? '').match(/\.([a-z0-9]{1,6})$/i);
  return m ? m[1].toUpperCase() : '';
}
