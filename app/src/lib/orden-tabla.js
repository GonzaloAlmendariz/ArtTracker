// Ordenar una tabla por columna (U24). Lectura pura: no muta la lista.
// Textos con reglas del español (sin distinguir tildes ni mayúsculas),
// números y fechas ISO en su orden natural; lo vacío siempre al final.
const vacio = (valor) => valor == null || valor === '' || (typeof valor === 'number' && Number.isNaN(valor));

export function ordenarFilas(filas, orden, accesores) {
  const lista = Array.isArray(filas) ? [...filas] : [];
  const acceso = orden?.clave ? accesores?.[orden.clave] : null;
  if (!acceso) return lista;
  const factor = orden.sentido === 'desc' ? -1 : 1;
  const colador = new Intl.Collator('es', { sensitivity: 'base', numeric: true });
  return lista
    .map((fila, indice) => ({ fila, indice, valor: acceso(fila) }))
    .sort((a, b) => {
      if (vacio(a.valor) || vacio(b.valor)) return (vacio(a.valor) - vacio(b.valor)) || a.indice - b.indice;
      const comparacion = typeof a.valor === 'number' && typeof b.valor === 'number'
        ? a.valor - b.valor
        : colador.compare(String(a.valor), String(b.valor));
      return comparacion * factor || a.indice - b.indice;
    })
    .map(({ fila }) => fila);
}

// Pulsar la misma columna invierte el sentido; otra columna empieza en asc.
export function siguienteOrden(actual, clave) {
  if (actual?.clave !== clave) return { clave, sentido: 'asc' };
  return { clave, sentido: actual.sentido === 'asc' ? 'desc' : 'asc' };
}
