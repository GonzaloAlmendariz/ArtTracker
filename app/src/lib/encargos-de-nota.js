// Los encargos que deja una nota: de quién son, en qué macro van y qué se
// respondió de los que quedaron sin día.
import { nor } from './notas-plan/palabras.js';
import { pendientesSinDia, RESPUESTAS_DE_PENDIENTE } from './plan-de-nota.js';
import { nombreCorto, responsablesActivos } from './team-management.js';

const lista = (v) => (Array.isArray(v) ? v : []);

// La nota guarda el nombre corto de quien quedó a cargo ("Ana, Hugo").
export function quienesPorNombre(data, nombres) {
  const dichos = String(nombres ?? '').split(', ').filter(Boolean);
  if (!dichos.length) return [];
  const equipo = responsablesActivos(data);
  return dichos.map((n) => equipo.find((r) => nombreCorto(r, equipo) === n)?.id).filter(Boolean);
}

// ── En qué macro va ──────────────────────────────────────────────────────────
// Palabras que salen en todas partes y no dicen de qué macro es algo.
const DE_TODAS = new Set('para necesito reporte avance lista semana trabajo revision proyecto equipo cliente nuevo nueva version'.split(' '));
const raiz = (w) => w.replace(/(?:ciones|cion|es|s)$/, '').slice(0, 7);
const propias = (texto) => new Set((nor(String(texto ?? '')).match(/[a-zñ]{4,}/g) ?? []).filter((w) => !DE_TODAS.has(w)).map(raiz));

// Las macros que comparten una palabra propia con el encargo, la más parecida
// primero: "el avance del informe" va en "Redacción del informe de campo", y no
// en lo que esté en marcha ese día (R26, 25 dic).
export function macrosQueLoNombran(texto, macros) {
  const suyas = propias(texto);
  return macros
    .map((m) => ({ m, cuantas: [...propias(m.n)].filter((w) => suyas.has(w)).length }))
    .filter((x) => x.cuantas).sort((a, b) => b.cuantas - a.cuantas)
    .filter((x, _, todas) => x.cuantas === todas[0].cuantas).map((x) => x.m);
}

const enNumero = (d) => (typeof d === 'number' ? d : Date.parse(d) / 86400000);
const largoDe = (m) => enNumero(m.b) - enNumero(m.a);

// `macros`: las abiertas del proyecto, { n, a, b, rs }, con sus días y quién las
// lleva en la misma forma en que vienen `dia` y `quienes`. La que se nombra; si
// ninguna, la que está en marcha ese día, primero la de su responsable y la más corta.
export function macroParaEncargo(texto, macros, { dia, quienes = [] }) {
  const deQuien = (m) => quienes.some((q) => m.rs.includes(q));
  const cubre = macros.filter((m) => m.a <= dia && dia <= m.b).sort((x, y) => largoDe(x) - largoDe(y));
  const nombradas = macrosQueLoNombran(texto, macros);
  return nombradas.find(deQuien) ?? nombradas[0] ?? cubre.find(deQuien) ?? cubre[0]
    ?? macros.filter((m) => m.b >= dia).sort((x, y) => (x.a > y.a ? 1 : -1))[0] ?? macros.at(-1) ?? null;
}

export function macrosAbiertas(data, proyectoId) {
  return lista(data?.macros).filter((m) => m.proyectoId === proyectoId && m.estado !== 'hecha' && m.inicio && m.fin && !m.horaInicio)
    .map((m) => ({ id: m.id, n: m.nombre, a: m.inicio, b: m.fin, rs: lista(m.responsableIds).length ? m.responsableIds : [m.responsableId].filter(Boolean) }))
    .sort((x, y) => (x.a > y.a ? 1 : -1));
}

// ── Lo que se respondió ──────────────────────────────────────────────────────
// Un pendiente sin día de la nota, respondido: 'terminado', 'descartado' o, con
// `pasa`, la actividad en que quedó con su día. Respondidos todos, la nota ya no
// queda por atender.
export const responderPendiente = (entradaId, nombre, { respuesta = null, pasa = null }) => (d) => {
  const nota = lista(d.bitacora).find((n) => n.id === entradaId);
  const suyo = pendientesSinDia(nota).find((c) => c.nombre === nombre);
  if (!suyo || (!pasa && !RESPUESTAS_DE_PENDIENTE.includes(respuesta))) return d;
  const plan = nota.plan.map((c) => (c === suyo ? { ...c, ...(pasa ?? { respuesta }) } : c));
  const quedan = pendientesSinDia({ plan }).length > 0;
  return { ...d, bitacora: d.bitacora.map((n) => (n === nota ? { ...n, plan, ...(quedan ? {} : { seguimientoEstado: 'resuelto' }) } : n)) };
};
