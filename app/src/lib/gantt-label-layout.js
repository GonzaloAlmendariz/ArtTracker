export const LAYOUT_ETIQUETA = Object.freeze({
  UNA_LINEA: 'una-linea',
  DOS_LINEAS: 'dos-lineas',
  FUERA: 'fuera',
});

export function resolverLayoutEtiqueta({
  kind,
  layout,
  clientWidth,
  scrollWidth,
  clientHeight,
  scrollHeight,
}) {
  const desbordaAncho = scrollWidth > clientWidth + 1;
  const desbordaAlto = scrollHeight > clientHeight + 1;
  const desborda = layout === LAYOUT_ETIQUETA.DOS_LINEAS
    ? desbordaAncho || desbordaAlto
    : desbordaAncho;
  if (!desborda) return layout;
  if (layout === LAYOUT_ETIQUETA.UNA_LINEA && kind === 'macro') {
    return LAYOUT_ETIQUETA.DOS_LINEAS;
  }
  return LAYOUT_ETIQUETA.FUERA;
}
