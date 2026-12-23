// El plan al lado de la conversación (23 dic 2026): las entregas abiertas de lo
// que se está hablando, para nombrarlas sin salir del chat.
//   canal de un proyecto → las de ese proyecto
//   mensaje directo      → las de esa persona
//   General              → las de todo el equipo hasta en dos semanas
// Sin React.
import { addDays, diffDays, entregableCerrado, fmtCorto, lunesDe, responsablesDeEntregable } from './domain.js';
import { compromisosDeCartera } from './compromisos.js';
import { textoPlano } from './bitacora-format.js';
import { lecturaPlazo } from './revision.js';
import { productoEsDe, proyectosEnMarcha } from './que-te-toca.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const DIAS_GENERAL = 14;

export const GRUPOS_PANEL = Object.freeze([
  { id: 'atraso', titulo: 'Con atraso' },
  { id: 'semana', titulo: 'Esta semana' },
  { id: 'despues', titulo: 'Después' },
  { id: 'revision', titulo: 'En revisión' },
  { id: 'sin-fecha', titulo: 'Sin fecha' },
]);

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const diaCorto = (iso) => DIAS[new Date(`${iso}T12:00:00Z`).getUTCDay()];

// Cuándo es, corto: «Hoy», «Mañana», «vie 25 dic».
export function cuandoCorto(iso, hoy) {
  if (!iso) return '';
  const dias = diffDays(hoy, iso);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  return Math.abs(dias) < 7 ? `${diaCorto(iso)} ${fmtCorto(iso)}` : fmtCorto(iso);
}

const grupoDe = (fecha, dias, finDeSemana) => {
  if (!fecha) return 'sin-fecha';
  if (dias < 0) return 'atraso';
  return fecha <= finDeSemana ? 'semana' : 'despues';
};

export function entregasDelPanel(data, { proyectoId = null, personaId = null, hoy }) {
  const finDeSemana = addDays(lunesDe(hoy), 6);
  const limite = !proyectoId && !personaId ? addDays(hoy, DIAS_GENERAL) : null;
  const proyectos = proyectoId ? lista(data?.proyectos).filter((p) => p.id === proyectoId) : proyectosEnMarcha(data);
  const filas = [];
  for (const p of proyectos) {
    for (const e of lista(p.entregables)) {
      if (!e?.id || !e?.nombre || entregableCerrado(e)) continue;
      if (personaId && !productoEsDe(data, e, personaId)) continue;
      // Lo que ya se envió espera revisión: su fecha pasó sin que sea atraso.
      const enRevision = ['en_revision', 'aprobado'].includes(e.estado);
      const fecha = lecturaPlazo(e, hoy).plazo?.fecha ?? null;
      if (limite && !enRevision && (!fecha || fecha > limite)) continue;
      const dias = fecha ? diffDays(hoy, fecha) : null;
      filas.push({
        valor: `${p.id}/${e.id}`, proyecto: p, nombre: e.nombre, fecha, dias,
        personas: responsablesDeEntregable(e), grupo: !fecha && enRevision ? 'revision' : grupoDe(fecha, dias, finDeSemana),
      });
    }
  }
  filas.sort((a, b) => String(a.fecha ?? '9999').localeCompare(String(b.fecha ?? '9999')) || a.nombre.localeCompare(b.nombre, 'es'));
  return GRUPOS_PANEL
    .map((g) => ({ ...g, filas: filas.filter((f) => f.grupo === g.id) }))
    .filter((g) => g.filas.length);
}

// Los pendientes abiertos de la bitácora (los de «/tarea» y los de las notas)
// del mismo proyecto o de la misma persona. En General no van: son de cada uno.
export function pendientesDelPanel(data, { proyectoId = null, personaId = null }) {
  if (!proyectoId && !personaId) return [];
  return compromisosDeCartera(data, { soloAbiertos: true })
    .filter((c) => (proyectoId ? c.proyectoId === proyectoId : c.responsableIds.includes(personaId)))
    .map((c) => ({
      id: c.id, entradaId: c.entradaId, indice: c.indice, proyectoId: c.proyectoId,
      titulo: textoPlano(c.texto.replace(/@\[[^\]\n]*\]\((?:persona|fecha|plazo|estado):[^)\n]*\)/g, ' '), { unaLinea: true }).replace(/\s+([,.;:])/g, '$1').trim(),
      fecha: c.fecha ?? null, personas: c.responsableIds,
    }))
    .filter((c) => c.titulo)
    .sort((a, b) => String(a.fecha ?? '9999').localeCompare(String(b.fecha ?? '9999')));
}

// Qué filas se tiñen mientras se escribe: las que el mensaje nombra; si solo
// nombra personas, las de esas personas.
export function filasNombradas(grupos, { entregables = [], personas = [] } = {}) {
  const filas = lista(grupos).flatMap((g) => g.filas);
  const dichos = new Set(entregables);
  const directas = filas.filter((f) => dichos.has(f.valor));
  if (directas.length) return new Set(directas.map((f) => f.valor));
  const quienes = new Set(personas);
  return new Set(filas.filter((f) => f.personas.some((id) => quienes.has(id))).map((f) => f.valor));
}
