// Lo que se completa sale animado (17 dic 2026, tercera vuelta de movimiento
// y accesibilidad): al marcar «Hecho» o «Entregado», la fila se desvanece y
// se corre un poco antes de irse, en vez de desaparecer de golpe. Y el foco
// no se pierde: pasa a la fila siguiente (o a la anterior si era la última),
// para seguir marcando con el teclado o el lector de pantalla.

// Primero se traza el visto en el botón tocado; luego la fila sale
// (movimiento.css, boton-cumplido y fila-sale: --dur-base cada uno).
const DURACION_VISTO = 200;
const DURACION_SALIDA = 200;

function reducirMovimiento() {
  return Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

// En la fila vecina, el mismo control que se tocó (otro «Hecho», para seguir
// marcando) o, si no lo tiene, su primer control enfocable.
export function vecinaEnfocable(fila, parecido = null) {
  for (const vecina of [fila?.nextElementSibling, fila?.previousElementSibling]) {
    const destino = (parecido && vecina?.querySelector?.(parecido))
      || vecina?.querySelector?.('button:not(:disabled), a[href], [tabindex="0"]');
    if (destino) return destino;
  }
  return null;
}

// Marca la fila como saliente, espera la animación y luego aplica el cambio.
// Sin fila (acción desde un menú) o con movimiento reducido, aplica al momento.
// `boton`: el que se tocó; muestra un visto antes de que la fila salga.
// `parecido`: selector del control al que pasa el foco en la fila vecina.
export function salirYAplicar(fila, aplicar, { parecido = null, boton = null } = {}) {
  if (!fila) { aplicar(); return; }
  if (fila.hasAttribute('data-saliendo')) return; // doble toque
  const destino = vecinaEnfocable(fila, parecido);
  const terminar = () => {
    // Se mira al final: si durante la salida el foco ya se fue a otro lado
    // (Tab, un clic), no se le quita a la persona.
    const focoEnLaFila = fila.contains?.(globalThis.document?.activeElement);
    aplicar();
    if (focoEnLaFila && destino?.isConnected) destino.focus({ preventScroll: true });
  };
  if (reducirMovimiento()) { terminar(); return; }
  fila.setAttribute('data-saliendo', '');
  boton?.setAttribute?.('data-cumplido', '');
  globalThis.setTimeout(terminar, boton ? DURACION_VISTO + DURACION_SALIDA : DURACION_SALIDA);
}
