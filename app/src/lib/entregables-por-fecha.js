// La lista de entregables por fecha (dueño, 25 dic 2026): primero lo que pide
// algo ahora, después lo que viene y al final lo entregado.
import { addDays, entregableCerrado, entregablePorDefinir } from './domain.js';
import { cicloDe, plazoVigente } from './revision.js';

const PRONTO = 3;
const EN_CICLO = new Set(['listo', 'revision', 'comentarios', 'visto_bueno']);
const TITULOS = { ahora: 'Ahora', despues: 'Después', entregado: 'Entregado' };

// La fecha que vence: la de la corrección si está en subsanación. Lo que no la
// tiene va al final de su grupo.
const venceEl = (e) => plazoVigente(e)?.fecha ?? (entregablePorDefinir(e) ? '9999' : e.fecha ?? '9999');

export function grupoPorFecha(entregable, hoy) {
  if (entregableCerrado(entregable)) return 'entregado';
  return EN_CICLO.has(cicloDe(entregable).fase) || venceEl(entregable) <= addDays(hoy, PRONTO) ? 'ahora' : 'despues';
}

// Con la misma forma que `entregablesPorPlan`, para dibujarse en la misma lista.
export function entregablesPorFecha(entregables, hoy) {
  const orden = [...entregables].sort((a, b) => venceEl(a).localeCompare(venceEl(b)) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
  return Object.keys(TITULOS).map((clave) => ({
    clave, titulo: TITULOS[clave],
    grupos: [{ clave, tipo: 'fecha', entregables: orden.filter((e) => grupoPorFecha(e, hoy) === clave) }],
  })).filter((s) => s.grupos[0].entregables.length);
}

// Quién lo tiene: lo que está en revisión o por enviar espera a coordinación.
export const loTieneCoordinacion = (entregable) => ['listo', 'revision', 'visto_bueno'].includes(cicloDe(entregable).fase);
