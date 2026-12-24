import { conservarDesconocidos } from './campos-desconocidos.js';
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const HORAS_POR_DIA = 8;
export const HORAS_SEMANA_POR_DEFECTO = 40;

// 1 lunes, 5 viernes.
const mas = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const diasDeSemana = (lunes) => [0, 1, 2, 3, 4].map((i) => mas(lunes, i));

function texto(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

function numeroFinito(valor) {
  if (valor === '' || valor === null || valor === undefined) return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

export function normalizarSemana(semana) {
  if (typeof semana !== 'string' || !ISO_DATE.test(semana)) return null;
  const fecha = new Date(`${semana}T00:00:00.000Z`);
  if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== semana) return null;
  const diasDesdeLunes = (fecha.getUTCDay() + 6) % 7;
  fecha.setUTCDate(fecha.getUTCDate() - diasDesdeLunes);
  return fecha.toISOString().slice(0, 10);
}

export function normalizarDisponibilidadSemanal(registro) {
  if (!registro || typeof registro !== 'object') return null;
  const responsableId = texto(registro.responsableId);
  const semana = normalizarSemana(registro.semana);
  if (!responsableId || !semana) return null;

  const horasRecibidas = numeroFinito(registro.horasDisponibles);
  const horasDisponibles = horasRecibidas === null
    ? HORAS_SEMANA_POR_DEFECTO
    : Math.min(HORAS_SEMANA_POR_DEFECTO, Math.max(0, horasRecibidas));

  // Lo que esta versión no conoce pasa sin tocar (lib/campos-desconocidos.js).
  return conservarDesconocidos(registro, ['responsableId', 'semana', 'horasDisponibles', 'motivo', 'nota', 'dias'], {
    responsableId,
    semana,
    horasDisponibles,
    motivo: texto(registro.motivo),
    nota: texto(registro.nota),
    // Qué días no trabaja (24 dic 2026). Los registros sin este dato siguen valiendo por horas.
    ...(Array.isArray(registro.dias) ? { dias: diasDeSemana(semana).filter((d) => registro.dias.includes(d)) } : {}),
  });
}

export function normalizarDisponibilidadesSemanales(registros) {
  const porResponsableYSemana = new Map();
  for (const registro of Array.isArray(registros) ? registros : []) {
    const normalizado = normalizarDisponibilidadSemanal(registro);
    if (!normalizado) continue;
    porResponsableYSemana.set(`${normalizado.responsableId}\u0000${normalizado.semana}`, normalizado);
  }
  return [...porResponsableYSemana.values()].sort((a, b) =>
    a.semana.localeCompare(b.semana) || a.responsableId.localeCompare(b.responsableId));
}

// Las horas de siempre de una persona (23 dic 2026): valen todas las semanas y
// se guardan en ella solo si no son las 40. Una semana distinta es un registro.
export function horasHabituales(responsables, responsableId) {
  const valor = numeroFinito((Array.isArray(responsables) ? responsables : []).find((p) => p?.id === responsableId)?.horasSemana);
  return valor === null ? HORAS_SEMANA_POR_DEFECTO : Math.min(HORAS_SEMANA_POR_DEFECTO, Math.max(0, valor));
}

// Los días de la semana que nunca trabaja: [5] es "los viernes".
export function diasLibresDe(responsables, responsableId) {
  const dias = (Array.isArray(responsables) ? responsables : []).find((p) => p?.id === responsableId)?.diasLibres;
  return Array.isArray(dias) ? [1, 2, 3, 4, 5].filter((n) => dias.includes(n)) : [];
}

// Lo que tiene una persona en una semana: su excepción o, si no hay, lo habitual.
export const horasEnSemana = (data, responsableId, semana) => leerDisponibilidadSemanal(
  data?.disponibilidades, responsableId, semana, horasHabituales(data?.responsables, responsableId),
)?.horasDisponibles;

export function leerDisponibilidadSemanal(registros, responsableId, semana, habituales = HORAS_SEMANA_POR_DEFECTO) {
  const id = texto(responsableId);
  const lunes = normalizarSemana(semana);
  if (!id || !lunes) return null;

  return normalizarDisponibilidadesSemanales(registros)
    .find((registro) => registro.responsableId === id && registro.semana === lunes)
    ?? {
      responsableId: id,
      semana: lunes,
      horasDisponibles: habituales,
      motivo: '',
      nota: '',
    };
}

// Los días que alguien no viene esa semana, aunque esa semana trabaje: los de
// siempre, o los que diga el registro de esa semana. Map(día → motivo).
export function diasSinVenir(data, responsableId, semana) {
  const lunes = normalizarSemana(semana);
  const registro = (data?.disponibilidades ?? []).findLast((r) => r?.responsableId === responsableId && normalizarSemana(r.semana) === lunes);
  if (registro && !(normalizarDisponibilidadSemanal(registro).horasDisponibles > 0)) return new Map();
  const dias = Array.isArray(registro?.dias) ? registro.dias
    : diasLibresDe(data?.responsables, responsableId).map((n) => mas(lunes, n - 1));
  return new Map(diasDeSemana(lunes).filter((d) => dias.includes(d)).map((d) => [d, texto(registro?.motivo)]));
}

const NOMBRE_DIA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes'];
const enSerie = (x) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} y ${x.at(-1)}`);
export const nombreDia = (iso) => NOMBRE_DIA[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7] ?? '';
// "el jueves y viernes"; con números (de 1 a 5), los de siempre: "los viernes".
export const textoDias = (dias) => (typeof dias[0] === 'number' ? `los ${enSerie(dias.map((n) => NOMBRE_DIA[n - 1]))}`
  : `el ${enSerie(dias.map(nombreDia))}`);

// Cuántas horas trabaja cada día de la semana, sin feriados ni días que no
// viene. Las horas anotadas para una semana ya son las que quedan con su
// feriado; las de siempre se reparten y el feriado se descuenta.
export function horasPorDia(data, responsableId, semana, feriados = null) {
  const dias = diasDeSemana(normalizarSemana(semana));
  const libres = diasSinVenir(data, responsableId, semana);
  const laborables = dias.filter((d) => !libres.has(d));
  const abiertos = laborables.filter((d) => !feriados?.has(d));
  const horas = horasEnSemana(data, responsableId, semana) ?? 0;
  const anotada = (data?.disponibilidades ?? []).some((r) => r?.responsableId === responsableId && normalizarSemana(r.semana) === dias[0]);
  const entre = anotada ? abiertos : laborables;
  const cada = entre.length ? Math.min(HORAS_POR_DIA, horas / entre.length) : 0;
  return new Map(dias.map((d) => [d, abiertos.includes(d) ? cada : 0]));
}

export function horasADias(horas) {
  const valor = numeroFinito(horas);
  if (valor === null) return 0;
  return Math.max(0, valor) / HORAS_POR_DIA;
}

// Lo que se escribe en el campo de horas («37,5»), o null si no es de 0 a 40.
export function leerHoras(escrito) {
  const limpio = String(escrito ?? '').trim().replace(',', '.');
  const valor = /^\d+(\.\d*)?$/.test(limpio) ? Number(limpio) : null;
  return valor !== null && valor <= HORAS_SEMANA_POR_DEFECTO ? valor : null;
}

export function puedeAceptarDiasAdicionales({
  disponibilidades = [],
  responsableId,
  semana,
  cargaAsignadaDias = 0,
  diasAdicionales = 0,
} = {}) {
  const carga = numeroFinito(cargaAsignadaDias);
  const adicionales = numeroFinito(diasAdicionales);
  if (carga === null || adicionales === null || carga < 0 || adicionales < 0) return false;

  const disponibilidad = leerDisponibilidadSemanal(disponibilidades, responsableId, semana);
  if (!disponibilidad) return false;
  const capacidadDias = horasADias(disponibilidad.horasDisponibles);
  return carga + adicionales <= capacidadDias + Number.EPSILON;
}
