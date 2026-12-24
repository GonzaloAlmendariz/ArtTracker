// El día que una persona ya tiene lleno de entregas, dicho mientras se elige la
// fecha. Es un aviso y nunca impide guardar. Sin React.
import { addDays } from './domain.js';

// Una macro cuenta si ella misma lleva un entregable: si no, lo cuentan sus micros.
const esEntrega = (e) => ['micro', 'entregable', 'compromiso'].includes(e.sourceKind) || (e.sourceKind === 'macro' && e.esEntregable);
const YA_ESTA = ['hecha', 'completada', 'completado', 'entregado', 'aprobado', 'cancelado', 'cerrado'];
export const TOPE_DE_ENTREGAS = 2;

export const entregasDelDia = (eventos, personaId, fecha, salvo = null) => eventos.filter((e) => e.id !== salvo
  && e.fechaFin === fecha && esEntrega(e) && !YA_ESTA.includes(e.estado)
  && (e.responsableIds ?? []).includes(personaId)).length;

/**
 * { personas: [{ id, entregas }], otroDia } o null si nadie llega al tope.
 * `otroDia`: el día hábil más cercano en que todos tienen menos; null si no hay
 * uno en dos semanas.
 */
export function avisoDeCarga(eventos, { responsableIds = [], fecha, salvo = null }, { hoy, esHabil }) {
  if (!fecha || fecha < hoy) return null;
  const cuantas = (id, dia) => entregasDelDia(eventos, id, dia, salvo);
  const personas = responsableIds.map((id) => ({ id, entregas: cuantas(id, fecha) })).filter((p) => p.entregas >= TOPE_DE_ENTREGAS);
  if (!personas.length) return null;
  let otroDia = null;
  for (let n = 1; n <= 14 && !otroDia; n += 1) {
    otroDia = [addDays(fecha, n), addDays(fecha, -n)].find((dia) => dia >= hoy && esHabil(dia)
      && responsableIds.every((id) => cuantas(id, dia) < TOPE_DE_ENTREGAS)) ?? null;
  }
  return { personas, otroDia };
}

export const textoDeCarga = (aviso, responsables) => aviso.personas
  .map(({ id, entregas }) => `${responsables.find((r) => r.id === id)?.nombre ?? 'Una persona'} ya tiene ${entregas} entregas ese día`);
