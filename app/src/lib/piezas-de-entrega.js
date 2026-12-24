// Lo que incluye una entrega (dueño, 23 dic 2026): "base limpia con su libro de
// códigos" son dos archivos, y si falta uno la app pregunta y deja enviar. Las
// piezas salen del nombre del entregable mientras coordinación no las fije
// (`entregable.incluye`), y cada archivo se reconoce por su nombre y extensión.
// Lógica pura, compartida por la app y el Worker.

export const MAX_PIEZAS = 12;
export const MAX_TEXTO_PIEZA = 60;

const lista = (v) => (Array.isArray(v) ? v : []);
const sinTildes = (v) => String(v ?? '').normalize('NFC').toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');

export function normalizarPiezas(valor) {
  const vistas = new Set();
  const salida = [];
  for (const v of lista(valor)) {
    const pieza = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXTO_PIEZA) : '';
    if (!pieza || vistas.has(sinTildes(pieza))) continue;
    vistas.add(sinTildes(pieza));
    salida.push(pieza);
    if (salida.length >= MAX_PIEZAS) break;
  }
  return salida;
}

// Lo que dice el nombre de un entregable, en este orden.
const EN_EL_NOMBRE = [
  ['Base', /\bbases?\b/],
  ['Libro de códigos', /\blibro de codigos\b|\bdiccionario de (?:datos|variables)\b/],
  ['Script', /\bscripts?\b|\bsintaxis\b/],
  ['Informe', /\binforme\b/],
  ['Presentación', /\bppt\b|\bpresentacion\b/],
  ['Tablas', /\btablas?\b/],
  ['Cuestionario', /\bcuestionario\b/],
  ['Bitácora', /\bbitacora\b/],
];
// "Estructura del informe" no es el informe, y "a partir de la base" no la trae.
const NO_ES_LA_PIEZA = [
  /\([^)]*\)/g,
  /\b(?:(?:estructura|indice|analisis|revision|esqueleto|codificacion|programacion|depuracion|limpieza|propuesta|esquema)\s+(?:de la|de los|de las|del?)\s+)+\S+/g,
  /\b(?:a partir de|sobre|segun|para)\b.*/g,
];

export function piezasDelNombre(nombre) {
  const limpio = NO_ES_LA_PIEZA.reduce((t, re) => t.replace(re, ' '), sinTildes(nombre));
  const piezas = EN_EL_NOMBRE.filter(([, re]) => re.test(limpio)).map(([pieza]) => pieza);
  // "Informe en PPT" es una sola pieza.
  return /\binforme (?:final )?en (?:ppt|presentacion)\b/.test(limpio) ? piezas.filter((p) => p !== 'Informe') : piezas;
}

// Las piezas de un entregable. Las que fijó coordinación mandan, también si las
// dejó vacías. Del nombre solo salen cuando son dos o más: con una, basta con
// que haya un archivo.
export function piezasDe(entregable) {
  if (Array.isArray(entregable?.incluye)) return normalizarPiezas(entregable.incluye);
  const delNombre = piezasDelNombre(entregable?.nombre);
  return delNombre.length > 1 ? delNombre : [];
}

// [pieza, palabras del nombre, extensiones que valen, extensiones que bastan].
const DEL_ARCHIVO = [
  ['Libro de códigos', /libro ?de ?codigos|libro ?codigos|codigos|codebook|diccionario/, /^(?:pdf|xlsx?|docx?|html)$/, null],
  ['Bitácora', /bitacora/, null, null],
  ['Script', /script|sintaxis/, /^(?:qmd|r|rmd|sps|do|py)$/, /^(?:qmd|r|rmd|sps|do|py)$/],
  ['Tablas', /tablas?|cruces|frecuencias/, /^(?:xlsx?|pdf)$/, null],
  ['Cuestionario', /cuestionario|xlsform|formulario|instrumento/, /^(?:xlsx?|docx?|pdf)$/, null],
  ['Presentación', /presentacion|ppt/, /^(?:pptx?|pdf)$/, /^pptx?$/],
  ['Informe', /informe|reporte/, /^(?:docx?|pdf|pptx?|html)$/, null],
  ['Base', /base|data|limpi|consolidad/, /^(?:xlsx?|csv|sav|dta)$/, /^(?:sav|dta)$/],
];
const partes = (nombre) => {
  const junto = String(nombre ?? '').replace(/([a-zñ])([A-Z0-9])/g, '$1 $2');
  const ext = sinTildes(junto.match(/\.([a-z0-9]{1,6})$/i)?.[1] ?? '');
  return { ext, texto: sinTildes(junto).replace(/\.[a-z0-9]{1,6}$/, '').replace(/[_\-.]+/g, ' ') };
};

// Qué pieza es un archivo, entre las que se esperan. Una pieza escrita por
// coordinación ("Manual de campo") se reconoce por sus propias palabras.
export function piezaDeArchivo(nombre, piezas) {
  const { ext, texto } = partes(nombre);
  const propia = lista(piezas).find((p) => {
    const palabras = sinTildes(p).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 3);
    return palabras.length > 1 && palabras.every((w) => texto.includes(w));
  });
  if (propia) return propia;
  const conocida = DEL_ARCHIVO.find(([, , , basta]) => basta?.test(ext))
    ?? DEL_ARCHIVO.find(([, palabras, vale]) => palabras.test(texto) && (!vale || vale.test(ext)));
  return conocida ? lista(piezas).find((p) => sinTildes(p) === sinTildes(conocida[0])) ?? null : null;
}

// Cada archivo en su lugar: { filas: [{ pieza, archivos }], otros, faltan }.
// Lo que la persona eligió (`archivo.pieza`; cadena vacía, "Otros") manda sobre
// lo reconocido. Si queda una pieza vacía y un solo archivo sin reconocer, es esa.
export function repartir(piezas, archivos) {
  const filas = lista(piezas).map((pieza) => ({ pieza, archivos: [] }));
  const otros = [];
  for (const a of lista(archivos)) {
    const pieza = typeof a.pieza === 'string' ? a.pieza : piezaDeArchivo(a.nombre, piezas);
    (filas.find((f) => f.pieza === pieza)?.archivos ?? otros).push(a);
  }
  const vacias = filas.filter((f) => !f.archivos.length);
  const sueltos = otros.filter((a) => typeof a.pieza !== 'string');
  if (vacias.length === 1 && otros.length === 1 && sueltos.length === 1) vacias[0].archivos.push(otros.pop());
  return { filas, otros, faltan: filas.filter((f) => !f.archivos.length).map((f) => f.pieza) };
}

// "libro de códigos y script", para decirlo dentro de una frase.
export const enFrase = (piezas) => {
  const nombres = lista(piezas).map((p) => (/^\p{Lu}\p{Ll}/u.test(p) ? p.charAt(0).toLocaleLowerCase('es') + p.slice(1) : p));
  return nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0] ?? '';
};
