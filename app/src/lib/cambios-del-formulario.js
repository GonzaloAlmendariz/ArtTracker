// Lo que la persona cambió en un formulario, comparado con cómo estaba al abrirlo
// (`form.antes`). Guardar todo devolvía a su valor anterior lo que otra persona
// había cambiado mientras tanto (25 dic 2026). Uno nuevo se guarda entero.
const comparable = (valor) => JSON.stringify(valor ?? '');

// Un inicio y un fin de momentos distintos podrían quedar al revés.
const VAN_JUNTOS = [['inicio', 'fin'], ['horaInicio', 'horaFin']];

export function cambiosDelFormulario({ antes, ...campos }) {
  if (!antes) return campos;
  const cambio = new Set(Object.keys(campos).filter((campo) => comparable(campos[campo]) !== comparable(antes[campo])));
  // Pasar a evento, o dejar de serlo, depende del día.
  if (cambio.has('evento')) cambio.add('inicio');
  for (const par of VAN_JUNTOS) if (par.some((campo) => cambio.has(campo))) par.forEach((campo) => cambio.add(campo));
  return Object.fromEntries(Object.entries(campos).filter(([campo]) => cambio.has(campo)));
}
