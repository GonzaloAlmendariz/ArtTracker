// Devolver con comentarios y una nueva fecha alarga la actividad (dueño,
// 1 oct: «son devueltos con una nueva fecha para que lo entreguen, y este
// proceso puede tomar hasta 4 o 5 veces»; «sí, se alarga»). Así el cronograma
// y la carga ven esos días. Solo para lo interno: una fecha oficial (una
// entrega al cliente, lo importado del cronograma del cliente) no se mueve
// sola. Nunca acorta.
import { addDays, esFinDeSemana, fmtCorto, rangoMicro } from './domain.js';
import * as mut from './mutators.js';
import { esOficial } from './cronograma-oficial.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const esInterno = (entregable) => Boolean(entregable) && !esOficial(entregable);

// El día en que debe empezar una micro de `dias` hábiles para terminar en `fin`.
function inicioParaTerminar(fin, dias = 1) {
  let inicio = fin;
  for (let restantes = Math.max(1, dias) - 1; restantes > 0;) {
    inicio = addDays(inicio, -1);
    if (!esFinDeSemana(inicio)) restantes -= 1;
  }
  return inicio;
}

// Qué se alargaría con ese plazo, para decirlo antes de devolver.
export function alargaConLaRonda(data, proyectoId, entregableId, plazo) {
  const proyecto = (data?.proyectos ?? []).find((item) => item.id === proyectoId);
  const entregable = proyecto?.entregables?.find((item) => item.id === entregableId);
  if (!entregable || !ISO.test(plazo ?? '') || !esInterno(entregable)) return null;
  const micro = entregable.microId ? (data.micros ?? []).find((item) => item.id === entregable.microId) : null;
  if (micro) {
    const fin = rangoMicro(micro).fin;
    if (!fin || plazo <= fin) return null;
    // Conserva sus días y termina el día pedido.
    const fecha = inicioParaTerminar(plazo, micro.dias ?? 1);
    const nuevoFin = rangoMicro({ ...micro, fecha }).fin;
    const macro = (data.macros ?? []).find((item) => item.id === micro.macroId);
    return {
      kind: 'micro', id: micro.id, nombre: micro.nombre, fecha, fin: nuevoFin,
      macro: macro?.fin && nuevoFin > macro.fin ? { id: macro.id, nombre: macro.nombre, fin: nuevoFin } : null,
    };
  }
  const macro = entregable.macroId ? (data.macros ?? []).find((item) => item.id === entregable.macroId) : null;
  if (!macro?.fin || plazo <= macro.fin) return null;
  return { kind: 'macro', id: macro.id, nombre: macro.nombre, fin: plazo, macro: null };
}

export function textoDeAlargue(alargue) {
  if (!alargue) return null;
  if (alargue.kind === 'macro') return `La macro «${alargue.nombre}» se alarga hasta el ${fmtCorto(alargue.fin)}.`;
  return `La micro «${alargue.nombre}» pasa a terminar el ${fmtCorto(alargue.fin)}${alargue.macro ? ` y su macro «${alargue.macro.nombre}» se alarga hasta esa fecha` : ''}.`;
}

export const devolverYAlargar = ({ proyectoId, entregableId, comentarios = '', observaciones = null, plazo = null, fecha }) => (d) => {
  const devuelto = mut.devolverConComentarios({ proyectoId, entregableId, comentarios, observaciones, plazo, ...(fecha ? { fecha } : {}) })(d);
  if (devuelto === d) return d;
  const entregable = devuelto.proyectos.find((item) => item.id === proyectoId)?.entregables?.find((item) => item.id === entregableId);
  const rondas = entregable?.rondas ?? [];
  const plazoFinal = rondas.at(-1)?.plazoCorreccion ?? plazo;
  const alargue = alargaConLaRonda(devuelto, proyectoId, entregableId, plazoFinal);
  if (!alargue) return devuelto;
  const motivo = { motivo: `Corrección de la ronda ${rondas.length}: nueva entrega el ${fmtCorto(plazoFinal)}` };
  if (alargue.kind === 'macro') return mut.updMacro(alargue.id, { fin: alargue.fin }, motivo)(devuelto);
  const conMicro = mut.updMicro(alargue.id, { fecha: alargue.fecha }, motivo)(devuelto);
  return alargue.macro ? mut.updMacro(alargue.macro.id, { fin: alargue.macro.fin }, motivo)(conMicro) : conMicro;
};
