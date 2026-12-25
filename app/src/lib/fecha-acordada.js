// La fecha acordada con el cliente (`fechaComprometida`) junto a la de trabajo
// (dueño, 25 dic 2026). Mover el trabajo no cambia lo acordado: eso lo dice una
// persona. Lógica pura.
import { diffDays, fechaDeEntrega } from './domain.js';
import { claseDe } from './revision.js';
import { detrasDeLaFecha } from './notas-plan/detras.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

// → { fecha, dias } o null. `dias`: cuánto después de lo acordado quedó el trabajo.
export function fechaAcordada(entregable) {
  const fecha = entregable?.fechaComprometida;
  if (claseDe(entregable) !== 'cliente' || !ISO.test(fecha ?? '')) return null;
  const trabajo = fechaDeEntrega(entregable);
  return { fecha, dias: trabajo ? diffDays(fecha, trabajo) : 0 };
}

// Por qué se movió, si alguien lo escribió: lo último que se dijo.
export function motivoDelCambio(data, entregable) {
  const propio = [...(entregable?.cambiosFecha ?? [])].reverse().find((c) => c?.motivo)?.motivo;
  if (propio) return propio;
  const ref = entregable?.microId ?? entregable?.macroId;
  if (!ref) return null;
  return detrasDeLaFecha(data, { kind: entregable.microId ? 'micro' : 'macro', ref }).find((x) => x.frase)?.frase ?? null;
}
