// Quién tiene ahora una entrega y en qué paso va, y si su fecha cae en un día
// que no se trabaja.
import { addDays, diffDays, esDiaHabil, feriadosSet, nombresDeFeriados, primerDiaHabil, rangoMicro, responsablesDeActividad, responsablesDeEntregable } from './domain.js';
import { pasosDelProducto } from './pasos-del-producto.js';
import { cicloDe } from './revision.js';
import { habilesEntre } from './rondas.js';

const FASE = { listo: 'En revisión', revision: 'En revisión', comentarios: 'En subsanación', visto_bueno: 'Por enviar' };

// El paso de ahora y el que sigue: [{ id, persona, que, fecha }]. Sin pasos en
// el plan, quien la lleva.
export function turnoDeEntrega(data, proyecto, entregable) {
  const persona = (ids) => ids.map((id) => data.responsables?.find((r) => r.id === id)).find(Boolean) ?? null;
  const pasos = pasosDelProducto(data, proyecto.id, entregable);
  const porHacer = pasos.filter((mi) => mi.estado !== 'hecha' && !mi.noAplica);
  if (pasos.length > 1 && porHacer.length) {
    return porHacer.slice(0, 2).map((mi) => ({ id: mi.id, persona: persona(responsablesDeActividad(mi)), que: mi.nombre, fecha: mi.fecha ? rangoMicro(mi).fin : null }));
  }
  const ciclo = cicloDe(entregable);
  const suya = persona(ciclo.turno === 'dueno' ? [data.ajustes?.miResponsableId] : responsablesDeEntregable(entregable));
  if (!suya && !FASE[ciclo.fase]) return [];
  return [{ id: entregable.id, persona: suya, que: FASE[ciclo.fase] ?? suya.nombre, fecha: ciclo.plazo }];
}

// { nombre, pasarA } si ese día es feriado o no se trabaja. Se propone el día de
// trabajo anterior y, si ya pasó, el siguiente.
export function diaSinTrabajo(data, fecha, hoy) {
  const feriados = feriadosSet(data);
  if (!feriados.has(fecha)) return null;
  let antes = addDays(fecha, -1);
  while (!esDiaHabil(antes, feriados)) antes = addDays(antes, -1);
  return { nombre: nombresDeFeriados(data).get(fecha) || 'Feriado', pasarA: antes >= hoy ? antes : primerDiaHabil(addDays(fecha, 1), feriados) };
}

// Cuánto falta, en días de trabajo.
export function plazoEnDiasDeTrabajo(data, hoy, fecha) {
  const corridos = diffDays(hoy, fecha);
  if (corridos === 0) return 'hoy';
  if (corridos === 1) return 'mañana';
  const n = Math.abs(habilesEntre(hoy, fecha, feriadosSet(data)));
  if (corridos < 0) return n ? `venció hace ${n} ${n === 1 ? 'día' : 'días'} de trabajo` : 'venció';
  return n ? `en ${n} ${n === 1 ? 'día' : 'días'} de trabajo` : `en ${corridos} días`;
}
