// Pautas de revisión por tipo de producto (tanda 6, parte A): lo que se
// repasa antes de dar por enviada una versión. Cada tipo de «Lo que
// entregamos» (espacio.tiposEntregable) puede tener su pauta; se guardan en
// `catalogos.pautasRevision` como { [tipoId]: [texto, …] } y sin nada
// guardado vale la de partida. Al registrar una versión, lo marcado queda en
// la ronda como `pauta: [{ texto, ok }]`. Es una ayuda, no un candado: se
// puede enviar con puntos sin marcar y queda dicho cuáles.
import { leerEspacio } from './espacio.js';

export const MAX_PUNTOS_PAUTA = 12;
const MAX_TEXTO = 160;

export const PAUTAS_POR_DEFECTO = Object.freeze({
  instrumento: Object.freeze([
    'Las preguntas responden a los objetivos del estudio',
    'Saltos y filtros revisados',
    'Redacción clara, sin preguntas dobles',
    'Opciones de respuesta completas y sin superponerse',
    'Probado en la plataforma con datos de ensayo',
    'Versión y fecha en el nombre del archivo',
  ]),
  'base-de-datos': Object.freeze([
    'Variables con nombre y etiqueta',
    'Sin casos duplicados ni fuera de cuota',
    'Valores perdidos codificados',
    'Respuestas «Otros» recodificadas',
    'Sin datos personales en la versión que se comparte',
    'Libro de códigos incluido',
  ]),
  informe: Object.freeze([
    'Responde a los objetivos del estudio',
    'Las cifras coinciden con las tablas',
    'Fuente y base en cada gráfico',
    'Ficha técnica con muestra, fechas y margen de error',
    'Ortografía y formato revisados',
  ]),
  'reporte-de-avance': Object.freeze([
    'Avance contra la meta',
    'Casos supervisados y observados',
    'Problemas y cómo se resuelven',
    'Próximos pasos con fecha',
  ]),
  presentacion: Object.freeze([
    'Mensajes clave al inicio',
    'Las cifras coinciden con el informe',
    'Formato de la organización',
  ]),
});

const lista = (v) => (Array.isArray(v) ? v : []);
const textoPunto = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXTO) : '');

export function normalizarPauta(valor) {
  const vistos = new Set();
  return lista(valor).map(textoPunto).filter((t) => t && !vistos.has(t) && vistos.add(t)).slice(0, MAX_PUNTOS_PAUTA);
}

// Las pautas de todos los tipos del espacio: { [tipoId]: [texto] }.
export function pautasDe(data) {
  const guardadas = data?.catalogos?.pautasRevision;
  const tipos = leerEspacio(data).tiposEntregable;
  const salida = {};
  for (const tipo of tipos) {
    const propia = guardadas && typeof guardadas === 'object' && Object.hasOwn(guardadas, tipo.id) ? guardadas[tipo.id] : PAUTAS_POR_DEFECTO[tipo.id];
    salida[tipo.id] = normalizarPauta(propia);
  }
  return salida;
}

// La pauta de un entregable según su tipo; vacía si no tiene tipo o pauta.
export function pautaDeEntregable(data, entregable) {
  const tipo = entregable?.tipo;
  return tipo ? (pautasDe(data)[tipo] ?? []) : [];
}

// Guarda la pauta de un tipo. Una lista vacía deja el tipo sin pauta.
export const guardarPauta = ({ tipoId, puntos }) => (d) => {
  if (typeof tipoId !== 'string' || !tipoId) return d;
  const actuales = d?.catalogos?.pautasRevision && typeof d.catalogos.pautasRevision === 'object' ? d.catalogos.pautasRevision : {};
  const siguiente = normalizarPauta(puntos);
  const previa = Object.hasOwn(actuales, tipoId) ? normalizarPauta(actuales[tipoId]) : null;
  if (previa && previa.length === siguiente.length && previa.every((t, i) => t === siguiente[i])) return d;
  return { ...d, catalogos: { ...d?.catalogos, pautasRevision: { ...actuales, [tipoId]: siguiente } } };
};

// Lo marcado al enviar: [{ texto, ok }] desde la pauta y el conjunto de
// puntos marcados.
export function pautaMarcada(puntos, marcados) {
  const si = marcados instanceof Set ? marcados : new Set(lista(marcados));
  return normalizarPauta(puntos).map((texto) => ({ texto, ok: si.has(texto) }));
}

export function normalizarPautaMarcada(valor) {
  return lista(valor)
    .map((p) => ({ texto: textoPunto(p?.texto), ok: p?.ok === true }))
    .filter((p) => p.texto)
    .slice(0, MAX_PUNTOS_PAUTA);
}

// Guarda en la última versión de un entregable la pauta que se repasó.
export const anotarPautaEnRonda = ({ proyectoId, entregableId, pauta }) => (d) => {
  const limpia = normalizarPautaMarcada(pauta);
  if (!limpia.length) return d;
  let cambio = false;
  const proyectos = lista(d?.proyectos).map((p) => (p.id !== proyectoId ? p : {
    ...p,
    entregables: lista(p.entregables).map((e) => {
      const rondas = lista(e.rondas);
      if (e.id !== entregableId || !rondas.length) return e;
      cambio = true;
      return { ...e, rondas: rondas.map((r, i) => (i === rondas.length - 1 ? { ...r, pauta: limpia } : r)) };
    }),
  }));
  return cambio ? { ...d, proyectos } : d;
};

// «3 de 4 puntos de la pauta» para la ronda, o null.
export function textoPauta(ronda) {
  const pauta = normalizarPautaMarcada(ronda?.pauta);
  if (!pauta.length) return null;
  const ok = pauta.filter((p) => p.ok).length;
  return ok === pauta.length ? 'Pauta revisada completa' : `${ok} de ${pauta.length} puntos de la pauta`;
}
