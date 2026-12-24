// Deshacer un cambio grande (registrar una reunión y lo que agregó al plan)
// sin pisar lo que haya pasado después: solo se revierte lo que ese cambio
// creó, modificó o quitó y sigue tal como lo dejó.
const COLECCIONES = ['bitacora', 'macros', 'micros'];
// Lo que puede tocar una operación del catálogo desde la interfaz: además
// del plan y la bitácora, los proyectos (entregables, conformidad, campo),
// la bandeja de propuestas, el calendario, el equipo, el historial aparte y
// las lecciones (una propuesta aceptada puede traer cualquiera de ellas).
// Deshacer tras otro cambio revierte también eso.
export const COLECCIONES_OPERACION = ['bitacora', 'macros', 'micros', 'proyectos', 'propuestas', 'eventos', 'responsables', 'historialSistema', 'lecciones', 'periodos', 'disponibilidades'];
// Una semana distinta de Horarios no lleva id: es de una persona y su lunes.
const claveDe = (item) => item.id ?? (item.semana ? `${item.responsableId}:${item.semana}` : undefined);

export function revertirCambio(actual, antes, despues, colecciones = COLECCIONES) {
  if (!actual || !antes || !despues) return actual;
  const siguiente = { ...actual };
  for (const coleccion of colecciones) {
    const previos = new Map((antes[coleccion] ?? []).map((item) => [claveDe(item), item]));
    const hechos = new Map((despues[coleccion] ?? []).map((item) => [claveDe(item), item]));
    const lista = (actual[coleccion] ?? []).flatMap((item) => {
      const previo = previos.get(claveDe(item));
      const hecho = hechos.get(claveDe(item));
      if (!previo && hecho) return [];
      if (previo && hecho === item && hecho !== previo) return [previo];
      return [item];
    });
    // Lo que el cambio quitó vuelve a su sitio, aunque después haya llegado otra cosa.
    const estan = new Set(lista.map((item) => claveDe(item)));
    (antes[coleccion] ?? []).forEach((item, i) => {
      if (!hechos.has(claveDe(item)) && !estan.has(claveDe(item))) lista.splice(Math.min(i, lista.length), 0, item);
    });
    siguiente[coleccion] = lista;
  }
  return siguiente;
}

// `aplicar` se memoriza por estado de entrada: React puede llamarlo dos veces
// con el mismo estado y ambas deben dar el mismo resultado, o deshacer
// buscaría ids que nunca se guardaron.
// Si nada cambió desde entonces, deshacer vuelve exactamente al estado
// anterior (también el orden de las filas). Si algo cambió, se usa
// `siCambioDespues` (por defecto, revertir solo lo que este cambio tocó).
// `colecciones`: qué listas revierte el camino por defecto (p. ej. proyectos
// para la etapa del estudio).
export function cambioDeshacible(cambio, { siCambioDespues = null, colecciones = COLECCIONES } = {}) {
  let memo = null;
  return {
    aplicar: (d) => {
      if (memo?.antes !== d) memo = { antes: d, despues: cambio(d) };
      return memo.despues;
    },
    deshacer: (d) => {
      if (!memo) return d;
      if (d === memo.despues) return memo.antes;
      return siCambioDespues ? siCambioDespues(d) : revertirCambio(d, memo.antes, memo.despues, colecciones);
    },
  };
}
