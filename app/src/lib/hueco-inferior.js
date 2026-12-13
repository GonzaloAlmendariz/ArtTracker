// Espacio muerto bajo la barra en la app instalada del iPhone (12 dic).
// Con la barra de estado translúcida, iOS 26 entrega a la app instalada una
// ventana más baja que la pantalla: el alto que falta es el de la barra de
// estado. La página empieza arriba del todo y termina antes del borde, y lo
// que va «abajo del todo» (la barra de pestañas, las hojas) queda flotando
// sobre una franja vacía. Esta función mide cuánto falta; la app estira el
// documento y baja lo fijo esa misma cantidad. Contrato puro, sin DOM.

// Tope: más que una barra de estado no es esta falla (puede ser el teclado,
// una ventana partida en iPad o un navegador con su propia barra).
export const HUECO_MAXIMO = 80;

export function huecoInferior({ instalada, pantallaAlto, ventanaAlto, margenSuperior }) {
  if (!instalada) return 0;
  // Sin margen seguro arriba la página no pasa bajo la barra de estado: ahí
  // una ventana más baja que la pantalla es lo esperado.
  if (!(margenSuperior > 0)) return 0;
  const hueco = Math.round(Number(pantallaAlto) - Number(ventanaAlto));
  if (!Number.isFinite(hueco) || hueco <= 0 || hueco > HUECO_MAXIMO) return 0;
  return hueco;
}

// En el iPhone, screen.height es siempre el lado largo: en horizontal, el
// alto de la pantalla es el lado corto.
export function altoDePantalla({ ancho, alto, horizontal }) {
  return horizontal ? Math.min(ancho, alto) : Math.max(ancho, alto);
}
