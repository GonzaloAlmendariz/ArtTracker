// Serie de entregas: un reporte que se entrega cada semana (o cada dos) dentro
// de una macro. Cada entrega es una micro de un día con su entregable, y así
// aparece en el Cierre del día y en el formulario del equipo solo su día. La
// usan el importador (una fila con una marca por semana) y «Repetir cada
// semana» en «Nueva micro».
import { addDays } from './domain.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_ENTREGAS_SERIE = 26;

// El mismo día de la semana que `desde`, cada `cadaSemanas` semanas, hasta
// `hasta` inclusive.
export function fechasDeSerie({ desde, hasta, cadaSemanas = 1 }) {
  if (!ISO.test(desde ?? '') || !ISO.test(hasta ?? '') || hasta < desde) return [];
  const paso = 7 * (Number(cadaSemanas) === 2 ? 2 : 1);
  const fechas = [];
  for (let fecha = desde; fecha <= hasta && fechas.length < MAX_ENTREGAS_SERIE; fecha = addDays(fecha, paso)) fechas.push(fecha);
  return fechas;
}

export const nombreDeEntrega = (base, n, semanal = true) => `${String(base ?? '').trim()}, ${semanal ? 'semana' : 'entrega'} ${n}`;
