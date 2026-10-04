// Una nota escrita como oración, dicha en pantalla como piezas cortas sin
// punto final (dueño, 3 oct 2026: nada de «notas con puntos y comas»). El
// texto de origen no cambia: lo usan también informes y avisos.
// «Debía llegar el 1 oct; insiste o mueve la fecha.» → ['Debía llegar el 1 oct', 'insiste o mueve la fecha']
export function piezasDeNota(texto) {
  const protegido = String(texto ?? '').trim().replace(/\b([ap])\. m\./g, '$1\u0001m\u0001');
  return protegido
    .split(/(?<=[.;])\s+/)
    .map((pieza) => pieza.replace(/[.;]$/, '').replace(/\u0001m\u0001/g, '. m.').trim())
    .filter(Boolean)
    .map((pieza) => pieza.charAt(0).toLocaleUpperCase('es') + pieza.slice(1));
}
