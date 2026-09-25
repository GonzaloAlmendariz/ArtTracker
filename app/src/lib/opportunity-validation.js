const fechaValida = (valor) => {
  if (!valor) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
};

const texto = (valor) => String(valor ?? '').trim().replace(/\s+/g, ' ');

export function validarOportunidad(candidata = {}) {
  const valor = {
    ...candidata,
    nombre: texto(candidata.nombre),
    cliente: texto(candidata.cliente),
    valorEstimado: String(candidata.valorEstimado ?? '').trim(),
  };
  const errores = {};
  if (!valor.nombre) errores.nombre = 'La oportunidad necesita un nombre.';
  if (!valor.cliente) errores.cliente = 'La oportunidad necesita un cliente.';

  const fechas = ['fechaIdentificada', 'fechaLimitePropuesta', 'fechaPresentacion', 'fechaEntregaEstimada'];
  for (const campo of fechas) {
    if (!fechaValida(valor[campo])) errores[campo] = 'La fecha no es válida.';
  }
  if (
    valor.fechaIdentificada && valor.fechaPresentacion
    && valor.fechaIdentificada > valor.fechaPresentacion
  ) errores.fechaPresentacion = 'La fecha de presentación no puede ser anterior a la de identificación.';
  if (
    valor.fechaIdentificada && valor.fechaEntregaEstimada
    && valor.fechaIdentificada > valor.fechaEntregaEstimada
  ) errores.fechaEntregaEstimada = 'La fecha de entrega no puede ser anterior a la de identificación.';
  if (
    valor.fechaPresentacion && valor.fechaEntregaEstimada
    && valor.fechaPresentacion > valor.fechaEntregaEstimada
  ) errores.fechaEntregaEstimada = 'La fecha de entrega no puede ser anterior a la de presentación.';

  if (valor.valorEstimado) {
    const monto = Number(valor.valorEstimado);
    if (!Number.isFinite(monto) || monto < 0) errores.valorEstimado = 'El monto debe ser un número igual o mayor que cero.';
  }
  return { valido: Object.keys(errores).length === 0, errores, valor };
}
