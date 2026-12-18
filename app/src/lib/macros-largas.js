// Macros largas sin esfuerzo declarado (18 dic, con los proyectos reales: el
// campo de dos estudios, que el coordinador solo sigue, contaba jornada
// completa cada día y lo dejaba en «10 de 5 días»). La regla de carga no
// cambia: sin esfuerzo, una actividad pesa 5. Esta lista solo dice cuáles
// conviene revisar cuando alguien queda sobre su capacidad.
import {
  addDays, diasLaborables, esfuerzoDeActividadPersona, feriadosSet, macroTieneMicros,
  nivelDeEsfuerzo, responsablesDeActividad, ESFUERZO_NORMAL,
} from './domain.js';

// Desde cuántos días hábiles una macro se considera larga.
export const DIAS_MACRO_LARGA = 10;

export function macrosLargasSinEsfuerzo(data, responsableId, semana) {
  const feriados = feriadosSet(data);
  const finSemana = addDays(semana, 4);
  return (data?.macros ?? [])
    .filter((macro) => macro.estado !== 'hecha'
      && responsablesDeActividad(macro).includes(responsableId)
      && macro.inicio <= finSemana && macro.fin >= semana
      && !macroTieneMicros(data, macro.id)
      && nivelDeEsfuerzo(macro.esfuerzoPorResponsable?.[responsableId]) === null
      && nivelDeEsfuerzo(macro.esfuerzo) === null
      && esfuerzoDeActividadPersona(macro, responsableId) === ESFUERZO_NORMAL
      && diasLaborables(macro.inicio, macro.fin, feriados).length >= DIAS_MACRO_LARGA)
    .map((macro) => ({ id: macro.id, nombre: macro.nombre, proyectoId: macro.proyectoId }));
}
