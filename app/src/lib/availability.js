import { conservarDesconocidos } from './campos-desconocidos.js';
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const HORAS_POR_DIA = 8;
export const HORAS_SEMANA_POR_DEFECTO = 40;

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
  return conservarDesconocidos(registro, ['responsableId', 'semana', 'horasDisponibles', 'motivo', 'nota'], {
    responsableId,
    semana,
    horasDisponibles,
    motivo: texto(registro.motivo),
    nota: texto(registro.nota),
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

export function leerDisponibilidadSemanal(registros, responsableId, semana) {
  const id = texto(responsableId);
  const lunes = normalizarSemana(semana);
  if (!id || !lunes) return null;

  return normalizarDisponibilidadesSemanales(registros)
    .find((registro) => registro.responsableId === id && registro.semana === lunes)
    ?? {
      responsableId: id,
      semana: lunes,
      horasDisponibles: HORAS_SEMANA_POR_DEFECTO,
      motivo: '',
      nota: '',
    };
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
