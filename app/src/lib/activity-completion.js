export const EJECUTORES_REALIZACION = Object.freeze({
  PULSO: 'pulso',
  CLIENTE: 'cliente',
});

const EJECUTORES_VALIDOS = new Set(Object.values(EJECUTORES_REALIZACION));

const fechaHoraIsoValida = (valor) => {
  if (typeof valor !== 'string' || !valor.trim()) return false;
  const fecha = new Date(valor);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString() === valor;
};

const idsUnicos = (valores) => [...new Set(
  (Array.isArray(valores) ? valores : [])
    .filter((valor) => typeof valor === 'string' && valor.trim())
)];

export function normalizarRealizacion(realizacion, { responsablesPermitidos = null } = {}) {
  if (!realizacion || !EJECUTORES_VALIDOS.has(realizacion.ejecutor)) return null;
  if (!fechaHoraIsoValida(realizacion.confirmadoEn)) return null;

  const responsableIds = realizacion.ejecutor === EJECUTORES_REALIZACION.PULSO
    ? idsUnicos(realizacion.responsableIds)
    : [];
  const permitidos = responsablesPermitidos instanceof Set ? responsablesPermitidos : null;
  const responsablesValidos = permitidos
    ? responsableIds.filter((id) => permitidos.has(id))
    : responsableIds;

  if (realizacion.ejecutor === EJECUTORES_REALIZACION.PULSO && responsablesValidos.length === 0) {
    return null;
  }

  return {
    ejecutor: realizacion.ejecutor,
    responsableIds: responsablesValidos,
    confirmadoEn: realizacion.confirmadoEn,
  };
}

export function leerRealizacionActividad(actividad) {
  return actividad?.estado === 'hecha' ? normalizarRealizacion(actividad.realizacion) : null;
}
