// Deshacer un cambio grande (registrar una reunión y lo que agregó al plan)
// sin pisar lo que haya pasado después: solo se revierte lo que ese cambio
// creó o modificó y sigue tal como lo dejó.
const COLECCIONES = ['bitacora', 'macros', 'micros'];

export function revertirCambio(actual, antes, despues, colecciones = COLECCIONES) {
  if (!actual || !antes || !despues) return actual;
  const siguiente = { ...actual };
  for (const coleccion of colecciones) {
    const previos = new Map((antes[coleccion] ?? []).map((item) => [item.id, item]));
    const hechos = new Map((despues[coleccion] ?? []).map((item) => [item.id, item]));
    siguiente[coleccion] = (actual[coleccion] ?? []).flatMap((item) => {
      const previo = previos.get(item.id);
      const hecho = hechos.get(item.id);
      if (!previo && hecho) return [];
      if (previo && hecho === item && hecho !== previo) return [previo];
      return [item];
    });
  }
  return siguiente;
}

// `aplicar` se memoriza por estado de entrada: React puede llamarlo dos veces
// con el mismo estado y ambas deben dar el mismo resultado, o deshacer
// buscaría ids que nunca se guardaron.
export function cambioDeshacible(cambio) {
  let memo = null;
  return {
    aplicar: (d) => {
      if (memo?.antes !== d) memo = { antes: d, despues: cambio(d) };
      return memo.despues;
    },
    deshacer: (d) => (memo ? revertirCambio(d, memo.antes, memo.despues) : d),
  };
}
