// Deshacer un cambio grande (registrar una reunión y lo que agregó al plan)
// sin pisar lo que haya pasado después: solo se revierte lo que ese cambio
// creó, modificó o quitó y sigue tal como lo dejó.
import { aplicarCambios, calcularCambios, iguales } from './cambios.js';

const COLECCIONES = ['bitacora', 'macros', 'micros'];
// Lo que puede tocar una operación del catálogo desde la interfaz: además
// del plan y la bitácora, los proyectos (entregables, conformidad, campo),
// la bandeja de propuestas, el calendario, el equipo, el historial aparte y
// las lecciones (una propuesta aceptada puede traer cualquiera de ellas).
// Deshacer tras otro cambio revierte también eso.
export const COLECCIONES_OPERACION = ['bitacora', 'macros', 'micros', 'proyectos', 'propuestas', 'eventos', 'responsables', 'historialSistema', 'lecciones', 'periodos'];

// Lo que hay en una ruta de cambios.js, o undefined si ya no existe.
const valorEn = (nodo, ruta) => ruta.reduce((x, paso) => {
  if (typeof paso === 'string') return x?.[paso];
  const [clave] = Object.keys(paso);
  return Array.isArray(x) ? x.find((y) => y?.[clave] === paso[clave]) : undefined;
}, nodo);

// Se compara por contenido y campo a campo: al guardar otra persona, la app
// recibe del servidor los mismos datos en objetos nuevos, y en un proyecto
// puede haber cambiado algo que no es lo que se deshace.
export function revertirCambio(actual, antes, despues, colecciones = COLECCIONES) {
  if (!actual || !antes || !despues) return actual;
  const de = (d) => Object.fromEntries(colecciones.map((c) => [c, d[c] ?? []]));
  const [previo, hecho] = [de(antes), de(despues)];
  const sigue = ({ op, ruta }) => (op === 'poner' || (op === 'quitar' && typeof ruta.at(-1) === 'string')
    ? iguales(valorEn(actual, ruta), valorEn(hecho, ruta))
    : op !== 'insertar' || valorEn(actual, ruta) === undefined);
  return aplicarCambios(actual, calcularCambios(hecho, previo).filter(sigue)).datos;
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
