// Corrimiento de la tira de pestañas en el teléfono (dueño, 12 dic).
// La tira se corría para mostrar la pestaña activa, pero quedaba una astilla
// de la pestaña anterior pegada al borde izquierdo («ˌ Cronograma general»).
// Ahora la tira arranca justo donde empieza una pestaña entera.
// `items` son { inicio, ancho } relativos al comienzo de la tira.
export function corrimientoDeTira({ items, activa, anchoVisible, actual = 0 }) {
  const item = items[activa];
  if (!item) return actual;
  const derecha = item.inicio + item.ancho;
  const total = items.reduce((max, it) => Math.max(max, it.inicio + it.ancho), 0);
  if (total <= anchoVisible) return 0;
  if (item.inicio >= actual && derecha <= actual + anchoVisible) return actual;
  const maximo = total - anchoVisible;
  // En la última, la tira llega a su final: a medias, el borde que se
  // desvanece le borraba las letras.
  if (derecha >= total) return maximo;
  const deseado = Math.max(0, derecha - anchoVisible + item.ancho / 2);
  // Comienzos de pestaña que dejan la activa entera a la vista y que la tira
  // puede alcanzar (al final no se corre más allá de su último borde).
  const candidatos = items
    .map((it) => it.inicio)
    .filter((inicio) => inicio <= item.inicio && inicio + anchoVisible >= derecha && inicio <= maximo);
  if (!candidatos.length) return Math.min(item.inicio, maximo);
  return candidatos.reduce((mejor, inicio) => (Math.abs(inicio - deseado) < Math.abs(mejor - deseado) ? inicio : mejor));
}
