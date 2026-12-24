// Nada se envía al cliente sin haber pasado por un borrador y por el visto
// bueno de coordinación (dueño, 23 dic: «no se puede enviar algo que no haya
// pasado por un borrador, por mi visto bueno previamente»). Aquí se lee qué
// falta; quien lo exige son las operaciones que marcan un envío.
//
// Alcanza a los productos con borrador o revisión en su plan y a los que ya
// tienen versiones. Uno suelto, sin esos pasos, se sigue marcando de un toque.
import { cicloDe } from './revision.js';
import { pasoDeEnvio, pasosDelProducto } from './pasos-del-producto.js';
import { tipoDeMicro } from './tipo-micro.js';

const NINGUNO = new Set();
export const FALTA_BORRADOR = 'borrador';
export const FALTA_VISTO_BUENO = 'visto_bueno';

// Los pasos de revisión y de borrador del producto, sin el de envío: ese se
// cierra al enviarlo.
function pasosPrevios(data, proyectoId, entregable) {
  const pasos = pasosDelProducto(data, proyectoId, entregable);
  const envio = pasoDeEnvio(pasos, entregable);
  const previos = pasos.filter((mi) => mi.id !== envio?.id);
  const de = (tipo) => previos.filter((mi) => tipoDeMicro(mi.nombre)?.id === tipo);
  return { borradores: de('borrador'), revisiones: de('revision') };
}

export function llevaRevision(data, proyectoId, entregable) {
  const { borradores, revisiones } = pasosPrevios(data, proyectoId, entregable);
  return borradores.length + revisiones.length > 0;
}

// `hechas`: ids de micros que se cierran en el mismo cambio, por decisión de
// la persona. Devuelve lo que falta, en orden; vacío, se puede enviar.
export function faltaParaEnviar(data, proyectoId, entregable, hechas = NINGUNO) {
  if (!entregable || entregable.noAplica || entregable.estado === 'aprobado' || entregable.estado === 'entregado') return [];
  const { fase } = cicloDe(entregable);
  if (fase === 'visto_bueno') return [];
  const conVersiones = (entregable.rondas ?? []).length > 0;
  const { borradores, revisiones } = pasosPrevios(data, proyectoId, entregable);
  if (!conVersiones && !borradores.length && !revisiones.length) return [];
  const hecha = (mi) => mi.estado === 'hecha' || hechas.has(mi.id);
  const falta = [];
  if (!conVersiones && !borradores.every(hecha)) falta.push(FALTA_BORRADOR);
  // Con versiones manda su última ronda: abierta o devuelta, no hay visto bueno.
  if (conVersiones || !revisiones.length || !revisiones.every((mi) => hecha(mi) && !mi.noAplica)) falta.push(FALTA_VISTO_BUENO);
  return falta;
}

const NOMBRE = { [FALTA_BORRADOR]: 'el borrador', [FALTA_VISTO_BUENO]: 'el visto bueno' };
export const textoFaltaParaEnviar = (falta) => (falta.length
  ? `${falta.length > 1 ? 'Faltan' : 'Falta'} ${falta.map((f) => NOMBRE[f]).join(' y ')}` : '');
