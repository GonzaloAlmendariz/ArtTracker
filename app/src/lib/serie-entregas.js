// Serie de entregas: un reporte que se entrega cada semana (o cada dos) dentro
// de una macro. Cada entrega es una micro de un día con su entregable, y así
// aparece en el Reporte del día y en el formulario del equipo solo su día. La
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

// Las micros de una serie dentro de una macro: el mismo nombre base con
// «, semana n» o «, entrega n», como las crean el importador y «Repetir». El
// cronograma y el plan las muestran en una sola fila, con una marca por fecha.
const PATRON_ENTREGA = /^(.*\S),\s*(semana|entrega)\s+(\d+)$/i;
export function seriesDeMicros(micros) {
  const grupos = new Map();
  for (const micro of micros ?? []) {
    const partes = PATRON_ENTREGA.exec(String(micro?.nombre ?? '').trim());
    if (!partes) continue;
    const clave = `${micro.macroId ?? ''}|${partes[1].toLocaleLowerCase('es')}|${partes[2].toLowerCase()}`;
    const grupo = grupos.get(clave) ?? { clave, macroId: micro.macroId ?? null, base: partes[1], semanal: partes[2].toLowerCase() === 'semana', micros: [] };
    grupo.micros.push(micro);
    grupos.set(clave, grupo);
  }
  return [...grupos.values()]
    .filter((grupo) => grupo.micros.length >= 2)
    .map((grupo) => ({ ...grupo, micros: [...grupo.micros].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))) }));
}
export const nombreDeSerie = (serie) => `${serie.base}, ${serie.semanal ? 'cada semana' : 'cada dos semanas'}`;
// El estado de la serie: hecha si todas lo están; en curso si alguna lo está.
export function estadoDeSerie(micros) {
  if (micros.length && micros.every((micro) => micro.estado === 'hecha')) return 'hecha';
  if (micros.some((micro) => micro.estado === 'en_curso' || micro.estado === 'hecha')) return 'en_curso';
  return 'pendiente';
}
