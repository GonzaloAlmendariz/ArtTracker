// Un toque, una acción. Lo que se abre al levantar el dedo aparece debajo de él,
// y el navegador todavía manda a ese lugar los eventos de ratón del mismo toque:
// sin esto, abrir un detalle podía pulsar uno de sus botones (dic 2026).
// Se llama al soltar; deja de actuar con el siguiente toque.
const ESPERA = 700;
const DEL_MISMO_TOQUE = ['touchend', 'mousedown', 'mouseup', 'click'];

export function ignorarRestoDelToque(ventana = window) {
  const parar = (evento) => {
    if (evento.cancelable) evento.preventDefault();
    evento.stopPropagation();
    if (evento.type === 'click') soltar();
  };
  const opciones = { capture: true, passive: false };
  const soltar = () => {
    ventana.clearTimeout(espera);
    for (const tipo of DEL_MISMO_TOQUE) ventana.removeEventListener(tipo, parar, opciones);
    ventana.removeEventListener('pointerdown', soltar, true);
  };
  const espera = ventana.setTimeout(soltar, ESPERA);
  for (const tipo of DEL_MISMO_TOQUE) ventana.addEventListener(tipo, parar, opciones);
  ventana.addEventListener('pointerdown', soltar, true);
}

// Tras un botón que cierra su ventana, el segundo clic de un doble clic no cuenta,
// ni un segundo Enter, que caería en el botón que recibe el foco.
const DOBLE_CLIC = 400;
export function ignorarSegundoClic(ventana = window) {
  const parar = (evento) => {
    if (evento.type === 'keydown' && evento.key !== 'Enter') return;
    evento.preventDefault();
    evento.stopPropagation();
  };
  const opciones = { capture: true };
  const tipos = ['pointerdown', 'mousedown', 'click', 'dblclick', 'keydown'];
  for (const tipo of tipos) ventana.addEventListener(tipo, parar, opciones);
  ventana.setTimeout(() => { for (const tipo of tipos) ventana.removeEventListener(tipo, parar, opciones); }, DOBLE_CLIC);
}
