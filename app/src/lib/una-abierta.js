// Por revisar abre una entrega a la vez: la elegida o, sin elegir, la primera
// que espera algo de coordinación. `elegida` vacía ('') es que se contrajo la
// que estaba abierta. Lo que el equipo corrige solo se abre si se toca.
// `lista`: [{ id, grupo }] en el orden en que se ve.
const SE_ABRE_SOLA = new Set(['esperando', 'revisando', 'por_enviar', 'vencidas']);

export function elegirAbierta(lista, elegida) {
  if (elegida === '' || lista.some((x) => x.id === elegida)) return elegida;
  return lista.find((x) => SE_ABRE_SOLA.has(x.grupo))?.id ?? '';
}

// La que sigue tras responder: la siguiente por revisar o, si era la última, la
// primera que quedó. Sin más por revisar, sigue a la vista la que se respondió.
export function siguienteAbierta(lista, id) {
  const porRevisar = lista.filter((x) => x.grupo === 'esperando' || x.grupo === 'revisando');
  const aqui = porRevisar.findIndex((x) => x.id === id);
  return (porRevisar.slice(aqui + 1)[0] ?? porRevisar.find((x) => x.id !== id))?.id ?? id;
}
