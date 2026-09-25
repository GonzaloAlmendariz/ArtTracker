// Dónde cae una fila arrastrada: antes o después de la fila bajo el mouse,
// según la mitad en que esté. El orden resultante no depende de si se
// arrastra hacia arriba o hacia abajo.
export function reordenar(orden, arrastradaId, destinoId, posicion = 'antes') {
  if (arrastradaId === destinoId) return [...orden];
  const resto = orden.filter((id) => id !== arrastradaId);
  const indice = resto.indexOf(destinoId);
  if (indice < 0 || !orden.includes(arrastradaId)) return [...orden];
  resto.splice(posicion === 'despues' ? indice + 1 : indice, 0, arrastradaId);
  return resto;
}

// Para mover a otro contenedor, el mutador pide «antes de cuál» (o null: al
// final). «Después de la última» es al final.
export function antesDeCual(orden, destinoId, posicion = 'antes') {
  if (posicion !== 'despues') return destinoId;
  const indice = orden.indexOf(destinoId);
  return indice >= 0 ? orden[indice + 1] ?? null : null;
}

// La mitad de la fila en que está el mouse.
export const mitadDeFila = (clientY, { top, height }) => (clientY > top + height / 2 ? 'despues' : 'antes');
