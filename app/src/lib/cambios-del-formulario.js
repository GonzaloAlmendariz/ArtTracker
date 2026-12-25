// Lo que la persona cambió en un formulario, comparado con cómo estaba al abrirlo
// (`form.antes`). Guardar todo devolvía a su valor anterior lo que otra persona
// había cambiado mientras tanto (25 dic 2026). Uno nuevo se guarda entero.
const comparable = (valor) => JSON.stringify(valor ?? '');

const VAN_JUNTOS = [['inicio', 'fin'], ['horaInicio', 'horaFin']];

// `ahora`: el elemento como está guardado en este momento. Con él, el lado del par
// que no se tocó conserva lo que otra persona puso, salvo que quedaran al revés.
export function cambiosDelFormulario({ antes, ahora = null, ...campos }) {
  if (!antes) return campos;
  const cambio = new Set(Object.keys(campos).filter((campo) => comparable(campos[campo]) !== comparable(antes[campo])));
  // Pasar a evento, o dejar de serlo, depende del día.
  if (cambio.has('evento')) cambio.add('inicio').add('fin');
  for (const par of VAN_JUNTOS) {
    if (!par.some((campo) => cambio.has(campo))) continue;
    const [desde, hasta] = par.map((campo) => (ahora && !cambio.has(campo) ? ahora[campo] : campos[campo]));
    if (!ahora || !desde || !hasta || desde > hasta) par.forEach((campo) => cambio.add(campo));
  }
  // Una serie que otra persona movió no puede quedar terminando antes de empezar.
  if (ahora && (cambio.has('fecha') || cambio.has('recurrenciaHasta'))) {
    const [desde, hasta] = ['fecha', 'recurrenciaHasta'].map((campo) => (cambio.has(campo) ? campos[campo] : ahora[campo]));
    if (desde && hasta && desde > hasta) cambio.add('fecha').add('recurrenciaHasta');
  }
  return Object.fromEntries(Object.entries(campos).filter(([campo]) => cambio.has(campo)));
}
