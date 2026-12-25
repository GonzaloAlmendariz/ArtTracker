// Las filas de "Anotar entregables": { id, texto, fecha, paraQuien, referencia,
// tipo }. `leer(texto)` es leerLineasEntregables: lo que entiende de lo escrito
// pasa a la fila y el texto queda con el nombre. `tipo` sin elegir (undefined)
// sale del nombre. Sin React.
let cuenta = 0;
export const filaVacia = (texto = '') => ({ id: `fila-${cuenta += 1}`, texto, fecha: null, paraQuien: 'cliente', referencia: '', tipo: undefined });

// → { nombre, referencia, paraQuien, fecha, tipo } o null si no hay nombre.
export function leerFila(fila, leer) {
  const [leida] = leer(fila.texto);
  if (!leida) return null;
  return {
    nombre: leida.nombre,
    referencia: leida.referencia || fila.referencia,
    paraQuien: leida.paraQuien === 'interno' ? 'interno' : fila.paraQuien,
    fecha: leida.fecha ?? fila.fecha,
    tipo: fila.tipo === undefined ? leida.tipo : fila.tipo,
  };
}

// Lo entendido sale del texto y queda en los datos de la fila.
export function filaDeTexto(fila, leer) {
  const leida = leerFila(fila, leer);
  return leida ? { ...fila, texto: leida.nombre, fecha: leida.fecha, paraQuien: leida.paraQuien, referencia: leida.referencia } : fila;
}

export const filasDePegado = (texto, leer) => String(texto).split(/\r?\n/).map((linea) => filaDeTexto(filaVacia(linea.trim()), leer)).filter((f) => leerFila(f, leer));
