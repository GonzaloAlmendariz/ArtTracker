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
