// La fecha final leída junto a la última entrega: si coinciden, cuántos días
// hábiles hay entre las dos o si la entrega quedó después. Nunca se mueve sola.
import { feriadosSet } from './domain.js';
import { habilesEntre } from './rondas.js';

export function fechaFinalConEntrega(data, proyecto) {
  const ultima = (proyecto?.entregables ?? []).filter((e) => e?.fecha && !e.porDefinir)
    .reduce((mayor, e) => (!mayor || e.fecha > mayor.fecha ? e : mayor), null);
  if (!ultima || !proyecto.deadline) return null;
  const relacion = ultima.fecha === proyecto.deadline ? 'junto' : ultima.fecha > proyecto.deadline ? 'despues' : 'antes';
  const dias = relacion === 'antes' ? Math.max(1, habilesEntre(ultima.fecha, proyecto.deadline, feriadosSet(data))) : 0;
  return { relacion, dias, fecha: ultima.fecha, nombre: ultima.nombre };
}
