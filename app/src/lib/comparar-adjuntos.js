// Qué trae de nuevo una versión respecto a la anterior (dueño, 25 dic 2026). Se
// compara por nombre, sin lo que solo dice de qué versión es ("v2", "final",
// "corregido", la fecha), y por peso. Que pese lo mismo no prueba que sea el
// mismo archivo: por eso se dice "Mismo peso". Lógica pura.
import { extensionDe } from './adjuntos.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const MESES = 'ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic';
const DE_VERSION = [
  /\b\d{4}[ -]?\d{2}[ -]?\d{2}\b/g, /\b\d{1,2}[ -]\d{1,2}[ -]\d{2,4}\b/g,
  new RegExp(`\\b\\d{1,2} ?(de )?(${MESES})[a-z]*( ?(de )?\\d{2,4})?\\b`, 'g'),
  /\b(v|ver|vs|version|ronda|rev) ?\d+( \d+)?\b/g,
  /\b(final|finales|corregid[oa]s?|subsanad[oa]s?|ajustad[oa]s?|actualizad[oa]s?|revisad[oa]s?|nuev[oa]s?|ultim[oa]s?|copia|copy|definitiv[oa]s?)\b/g,
  /\(\d+\)/g,
];

// "Base_limpia_v2 FINAL (1).xlsx" y "Base limpia.xlsx" son el mismo archivo.
export function claveDeArchivo(nombre) {
  const ext = extensionDe(nombre).toLowerCase();
  const base = String(nombre ?? '').slice(0, ext ? -(ext.length + 1) : undefined);
  const llano = base.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[_.,-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const sinVersion = DE_VERSION.reduce((texto, patron) => texto.replace(patron, ' '), llano).replace(/\s+/g, ' ').trim();
  return `${sinVersion || llano}.${ext}`;
}

// → null sin nada con qué comparar, o { de: Map(id → 'nuevo' | 'cambio' |
// 'mismo-peso' | null), faltan: [nombre] }.
export function compararAdjuntos(adjuntos, anteriores) {
  const ahora = lista(adjuntos);
  const antes = [...lista(anteriores)];
  if (!ahora.length || !antes.length) return null;
  const pareja = new Map();
  const unir = (igual) => {
    for (const a of ahora) {
      if (pareja.has(a.id)) continue;
      const i = antes.findIndex((b) => igual(a, b));
      if (i >= 0) pareja.set(a.id, antes.splice(i, 1)[0]);
    }
  };
  unir((a, b) => a.nombre === b.nombre);
  unir((a, b) => claveDeArchivo(a.nombre) === claveDeArchivo(b.nombre));
  unir((a, b) => Boolean(a.pieza) && a.pieza === b.pieza);
  // Uno solo de cada lado y del mismo tipo: es el mismo con otro nombre.
  const sueltos = ahora.filter((a) => !pareja.has(a.id));
  if (sueltos.length === 1 && antes.length === 1 && extensionDe(sueltos[0].nombre) === extensionDe(antes[0].nombre)) pareja.set(sueltos[0].id, antes.pop());
  const estado = (a) => {
    const b = pareja.get(a.id);
    if (!b) return 'nuevo';
    return a.bytes && b.bytes ? (a.bytes === b.bytes ? 'mismo-peso' : 'cambio') : null;
  };
  return { de: new Map(ahora.map((a) => [a.id, estado(a)])), faltan: antes.map((b) => b.nombre) };
}
