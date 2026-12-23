// Días y horario de trabajo de cada persona (tanda 6 del plan del equipo).
// Quien no tiene los suyos usa los del espacio (Ajustes del espacio; los de
// partida: lunes a viernes, de 8:00 a 17:00). Sirve para marcar un plazo que
// cae en un día en que esa persona no trabaja, al crearlo. Los avisos que
// callan fuera del horario llegan en la versión 2.
//
// Lógica pura: leer, decir en palabras y guardar como productor (data) => data.
import { jornadaNormalizada, leerEspacio } from './espacio.js';
import { feriadoDe } from './domain.js';
import { DIAS_LARGOS } from './selector-fecha.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Lunes primero, como la semana de la app.
export const ORDEN_DIAS = Object.freeze([1, 2, 3, 4, 5, 6, 0]);
export const DIAS_INICIAL = Object.freeze(['D', 'L', 'M', 'X', 'J', 'V', 'S']);

const diaDe = (iso) => new Date(`${iso}T12:00:00`).getDay();
const persona = (data, id) => lista(data?.responsables).find((p) => p.id === id) ?? null;
const plural = (dia) => (dia === 'sábado' || dia === 'domingo' ? `${dia}s` : dia);

// La jornada del espacio y la de una persona (la propia, si la tiene).
export const jornadaDelEspacio = (data) => leerEspacio(data).jornada;
export function jornadaDe(data, personaId) {
  const propia = persona(data, personaId)?.jornada;
  const base = jornadaDelEspacio(data);
  return propia && typeof propia === 'object' ? { ...jornadaNormalizada(propia, base), propia: true } : { ...base, propia: false };
}

export const trabajaEl = (jornada, iso) => ISO.test(iso ?? '') && jornada.dias.includes(diaDe(iso));

// «8:00» en vez de «08:00».
export const horaCorta = (hora) => String(hora ?? '').replace(/^0(\d)/, '$1');

// «Lunes a viernes», «Lunes, miércoles y viernes», «Todos los días».
export function textoDias(dias) {
  const orden = ORDEN_DIAS.filter((d) => dias.includes(d));
  if (!orden.length) return 'Ningún día';
  if (orden.length === 7) return 'Todos los días';
  const posiciones = orden.map((d) => ORDEN_DIAS.indexOf(d));
  const seguidos = posiciones.every((p, i) => i === 0 || p === posiciones[i - 1] + 1);
  const nombres = orden.map((d) => DIAS_LARGOS[d]);
  const texto = seguidos && orden.length > 2
    ? `${nombres[0]} a ${nombres.at(-1)}`
    : orden.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export const textoJornada = (jornada) => `${textoDias(jornada.dias)}, de ${horaCorta(jornada.inicio)} a ${horaCorta(jornada.fin)}`;

// Por qué un plazo en `iso` cae en un día no laborable, o null. Con
// `responsableId` (o `responsableIds`), según los días de esas personas; sin
// ellas, los del espacio. Un feriado registrado también cuenta.
export function avisoDiaNoLaborable(data, iso, { responsableId = null, responsableIds = null } = {}) {
  if (!ISO.test(iso ?? '')) return null;
  const feriado = feriadoDe(data, iso);
  if (feriado) return `Es feriado${feriado.nombre ? ` (${feriado.nombre})` : ''}`;
  const dia = DIAS_LARGOS[diaDe(iso)];
  const quienes = (responsableIds ?? [responsableId]).map((id) => persona(data, id)).filter(Boolean);
  if (!quienes.length) return trabajaEl(jornadaDelEspacio(data), iso) ? null : `Cae ${dia}, día no laborable`;
  const noTrabajan = quienes.filter((p) => !trabajaEl(jornadaDe(data, p.id), iso));
  if (!noTrabajan.length) return null;
  const nombres = noTrabajan.map((p) => String(p.nombre ?? '').trim().split(/\s+/)[0] || 'Alguien');
  const sujeto = nombres.length === 1 ? nombres[0] : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
  return `${sujeto} no ${nombres.length === 1 ? 'trabaja' : 'trabajan'} los ${plural(dia)}`;
}

// Guarda los días y el horario propios de una persona; `null` vuelve a los
// del espacio.
export const guardarJornadaPersona = (personaId, jornada) => (data) => {
  const responsables = lista(data?.responsables);
  if (!responsables.some((p) => p.id === personaId)) return data;
  return {
    ...data,
    responsables: responsables.map((p) => {
      if (p.id !== personaId) return p;
      if (!jornada) {
        const { jornada: _quitada, ...resto } = p;
        return resto;
      }
      return { ...p, jornada: jornadaNormalizada(jornada, jornadaDelEspacio(data)) };
    }),
  };
};
