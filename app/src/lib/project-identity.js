const normalizarTexto = (valor) => String(valor ?? '')
  .normalize('NFKC')
  .trim()
  .replace(/\s+/g, ' ');

export const normalizarNombreProyecto = normalizarTexto;

export const normalizarCodigoProyecto = (valor) => normalizarTexto(valor)
  .toLocaleUpperCase('es');

export function validarIdentidadProyecto(data, candidato, { exceptoId = candidato?.id ?? null } = {}) {
  const nombre = normalizarNombreProyecto(candidato?.nombre);
  const codigo = normalizarCodigoProyecto(candidato?.codigo);
  const errores = {};
  if (!nombre) errores.nombre = 'El proyecto necesita un nombre.';
  if (!codigo) errores.codigo = 'El proyecto necesita un código.';
  if (codigo && (data?.proyectos ?? []).some((proyecto) =>
    proyecto?.id !== exceptoId && normalizarCodigoProyecto(proyecto?.codigo) === codigo)) {
    errores.codigo = 'Ya existe un proyecto con ese código.';
  }
  return {
    valido: Object.keys(errores).length === 0,
    errores,
    valor: { nombre, codigo },
  };
}

// El código pedido o, si otro proyecto ya lo usa, el siguiente que esté libre:
// PROY-2026, PROY-2026-2, PROY-2026-3.
export function codigoLibre(data, pedido) {
  const usados = new Set((data?.proyectos ?? []).map((proyecto) => normalizarCodigoProyecto(proyecto?.codigo)));
  let codigo = pedido;
  for (let n = 2; usados.has(normalizarCodigoProyecto(codigo)); n += 1) codigo = `${pedido}-${n}`;
  return codigo;
}
