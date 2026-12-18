// Gráfico de barras apiladas en pantallas angostas (dueño, 12 dic).
// El SVG se dibuja a 960 unidades de ancho y se encoge para caber: a 390 px
// el texto quedaba en 4 px y la gráfica en una franja de 48 px de alto. Por
// debajo de ANCHO_ANGOSTO el lienzo usa el ancho real en píxeles (texto a
// su tamaño) y un alto propio; en escritorio nada cambia.
export const ANCHO_ANGOSTO = 600;
export const ALTO_ANGOSTO = 208;
export const ALTO_MEDIO = 180;

export function lienzoApiladas({ ancho, anchoBase, altoBase }) {
  const medido = Math.round(Number(ancho));
  if (!Number.isFinite(medido) || medido <= 0) {
    return { W: anchoBase, alto: altoBase, angosto: false };
  }
  // Pantallas anchas (17 dic): estirar las 960 unidades a 1370 px agrandaba
  // las fechas y las cifras un 40 % («14 dic» a 18 px). Por encima del ancho
  // base el lienzo usa el ancho real y el texto queda a su tamaño.
  if (medido > anchoBase) return { W: medido, alto: altoBase, angosto: false };
  // iPad (18 dic): entre 600 px y el ancho base, encoger las 960 unidades
  // dejaba la gráfica en 75 px de alto con texto de 6 px. Usa el ancho real
  // y un alto mínimo, con la cifra completa sobre cada barra.
  if (medido >= ANCHO_ANGOSTO) return { W: medido, alto: Math.max(altoBase, ALTO_MEDIO), angosto: false };
  return { W: medido, alto: Math.max(altoBase, ALTO_ANGOSTO), angosto: true };
}
