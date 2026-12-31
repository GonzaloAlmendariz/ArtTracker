// Devolver con comentarios y una nueva fecha alarga la actividad (dueño,
// 1 oct: «son devueltos con una nueva fecha para que lo entreguen, y este
// proceso puede tomar hasta 4 o 5 veces»; «sí, se alarga»). Así el cronograma
// y la carga ven esos días. Solo para lo interno: una fecha oficial (una
// entrega al cliente, lo importado del cronograma del cliente) no se mueve
// sola. Nunca acorta.
//
// Si el plan tiene un paso de revisión, la vuelta se ve en él (21 dic): la
// revisión queda hecha y detrás nacen la subsanación, de quien lo elabora y
// hasta el plazo, y la revisión siguiente (lib/pasos-del-producto.js).
import {
  MAX_DIAS_MICRO, feriadosSet, fmtCorto, hoyISO, rangoMicro, responsablesDeActividad,
} from './domain.js';
import { elaboranProducto, fechasHasta, microHasta, nombreRevision, nombreSubsanacion, pasoDeRevision, pasosDelProducto } from './pasos-del-producto.js';
import { moverDiasHabiles } from './revision.js';
import * as mut from './mutators.js';
import { esOficial } from './cronograma-oficial.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const esInterno = (entregable) => Boolean(entregable) && !esOficial(entregable);

// La revisión va el día hábil después del plazo, salvo que eso la pase del envío.
function diaDeRevision(plazo, envio, feriados) {
  const siguiente = moverDiasHabiles(plazo, 1, feriados);
  return envio && siguiente > rangoMicro(envio).inicio ? plazo : siguiente;
}

// Las dos actividades que nacen al devolver, con sus fechas; null si el plan
// del producto no tiene un paso de revisión. La revisión siguiente va el día
// hábil después del plazo, salvo que eso la pase del envío: entonces, el mismo
// día del plazo.
export function vueltaEnElPlan(data, proyectoId, entregableId, plazo, dia = hoyISO()) {
  const entregable = (data?.proyectos ?? []).find((item) => item.id === proyectoId)?.entregables?.find((item) => item.id === entregableId);
  if (!entregable || !ISO.test(plazo ?? '')) return null;
  const pasos = pasosDelProducto(data, proyectoId, entregable);
  const revision = pasoDeRevision(pasos, entregable);
  if (!revision) return null;
  const n = Math.max(1, (entregable.rondas ?? []).length);
  const propia = pasos.find((mi) => mi.id === entregable.microId);
  const antesDelEnvio = pasos.indexOf(propia) > pasos.indexOf(revision);
  return {
    revision,
    pasos,
    antesDelEnvio,
    subsanacion: {
      nombre: nombreSubsanacion(revision, n), responsableIds: elaboranProducto(entregable, pasos),
      ...fechasHasta(dia < plazo ? dia : plazo, plazo, MAX_DIAS_MICRO, feriadosSet(data)),
    },
    siguiente: {
      nombre: nombreRevision(revision, n + 1), responsableIds: responsablesDeActividad(revision),
      fecha: diaDeRevision(plazo, antesDelEnvio ? propia : null, feriadosSet(data)), dias: 1,
    },
  };
}

const ultimaMicro = (d) => d.micros.at(-1);

// Pone la vuelta en el plan: detrás de la revisión y en la misma cadena, así
// lo que esperaba a la revisión pasa a esperar a la siguiente.
function agregarVuelta(d, { proyectoId, entregableId, vuelta }) {
  const { revision, subsanacion, siguiente } = vuelta;
  const comun = { proyectoId, macroId: revision.macroId };
  let x = mut.updMicro(revision.id, { estado: 'hecha' })(d);
  const ronda = d.proyectos.find((p) => p.id === proyectoId).entregables.find((e) => e.id === entregableId).rondas.length;
  x = mut.addMicro({ ...comun, ...subsanacion, predecesoraClave: `micro:${revision.id}` })(x);
  const corrige = ultimaMicro(x);
  x = mut.addMicro({ ...comun, ...siguiente, predecesoraClave: `micro:${corrige.id}` })(x);
  const revisa = ultimaMicro(x);
  const sucesoras = d.micros.filter((mi) => mi.proyectoId === proyectoId && mi.predecesoraClave === `micro:${revision.id}`);
  for (const mi of sucesoras) x = mut.updMicro(mi.id, { predecesoraClave: `micro:${revisa.id}` })(x);
  // Sin cadena en el plan, el envío queda esperando a la revisión siguiente:
  // si no, la fecha del plazo podría dejar la vuelta después de él.
  const propia = vuelta.antesDelEnvio ? vuelta.pasos.at(-1) : null;
  if (propia && !sucesoras.length && !propia.predecesoraClave) x = mut.updMicro(propia.id, { predecesoraClave: `micro:${revisa.id}` })(x);
  const nuevas = [
    // Empieza ya: el producto está en manos de quien lo corrige.
    { ...corrige, estado: 'en_curso', vuelta: { entregableId, ronda, tipo: 'subsanacion' } },
    { ...revisa, vuelta: { entregableId, ronda: ronda + 1, tipo: 'revision' } },
  ];
  const resto = x.micros.filter((mi) => mi.id !== corrige.id && mi.id !== revisa.id);
  const lugar = resto.findIndex((mi) => mi.id === revision.id) + 1;
  return { ...x, micros: [...resto.slice(0, lugar), ...nuevas, ...resto.slice(lugar)] };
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
    const { fecha, dias } = microHasta(micro, plazo, MAX_DIAS_MICRO, feriadosSet(data));
    const nuevoFin = rangoMicro({ fecha, dias }).fin;
    const macro = (data.macros ?? []).find((item) => item.id === micro.macroId);
    return {
      kind: 'micro', id: micro.id, nombre: micro.nombre, fecha, dias, fin: nuevoFin,
      macro: macro?.fin && nuevoFin > macro.fin ? { id: macro.id, nombre: macro.nombre, fin: nuevoFin } : null,
    };
  }
  const macro = entregable.macroId ? (data.macros ?? []).find((item) => item.id === entregable.macroId) : null;
  if (!macro?.fin || plazo <= macro.fin) return null;
  return { kind: 'macro', id: macro.id, nombre: macro.nombre, fin: plazo, macro: null };
}

// Lo que va entre la revisión y el envío (una versión final) y quedaría antes
// de la revisión siguiente: pasa a después de ella, sin pasar del día en que
// termina el envío, se mueva este o no. Una fecha oficial no se mueve.
function intermediasMovidas(vuelta, alargue, feriados) {
  if (!vuelta?.antesDelEnvio) return [];
  const { pasos, revision, siguiente } = vuelta;
  const tope = alargue?.kind === 'micro' ? alargue.fin : rangoMicro(pasos.at(-1)).fin;
  return pasos.slice(pasos.indexOf(revision) + 1, -1)
    .filter((mi) => mi.estado !== 'hecha' && !esOficial(mi) && mi.fecha < siguiente.fecha)
    .map((mi) => {
      const seguida = rangoMicro({ ...mi, fecha: siguiente.fecha }).fin <= tope;
      const { fecha, dias } = seguida ? { fecha: siguiente.fecha, dias: mi.dias ?? 1 } : microHasta(mi, tope, MAX_DIAS_MICRO, feriados);
      return { id: mi.id, nombre: mi.nombre, fecha, dias, fin: rangoMicro({ fecha, dias }).fin, antes: mi.fecha };
    })
    .filter((mi) => mi.fecha > mi.antes);
}

export function textoDeAlargue(alargue) {
  if (!alargue) return null;
  if (alargue.kind === 'macro') return `La macro "${alargue.nombre}" se alarga hasta el ${fmtCorto(alargue.fin)}`;
  return `La micro "${alargue.nombre}" pasa a terminar el ${fmtCorto(alargue.fin)}${alargue.macro ? ` y su macro "${alargue.macro.nombre}" se alarga hasta esa fecha` : ''}`;
}

// Todo lo que cambia en el plan con ese plazo, para decirlo antes de devolver.
export function textoDeDevolucion(data, proyectoId, entregableId, plazo, dia = hoyISO()) {
  const vuelta = vueltaEnElPlan(data, proyectoId, entregableId, plazo, dia);
  const alargue = alargaConLaRonda(data, proyectoId, entregableId, plazo);
  // Lo que va al cliente no se mueve solo: si la corrección pasa de esa fecha, se dice.
  const entregable = data.proyectos.find((item) => item.id === proyectoId)?.entregables?.find((item) => item.id === entregableId);
  const pasada = entregable && esOficial(entregable) && ISO.test(plazo ?? '') && ISO.test(entregable.fecha ?? '') && plazo > entregable.fecha
    ? `La entrega al cliente sigue siendo el ${fmtCorto(entregable.fecha)}, antes de esa fecha` : null;
  if (!vuelta) return pasada ?? textoDeAlargue(alargue);
  const { subsanacion, siguiente } = vuelta;
  const nuevas = `Se agregan al plan "${subsanacion.nombre}", hasta el ${fmtCorto(rangoMicro(subsanacion).fin)}, y "${siguiente.nombre}", el ${fmtCorto(siguiente.fecha)}`;
  if (!vuelta.antesDelEnvio) return [nuevas, pasada].filter(Boolean).join('. ');
  const movidas = intermediasMovidas(vuelta, alargue, feriadosSet(data)).map((mi) => textoDeAlargue({ ...mi, kind: 'micro' }));
  return [nuevas, ...movidas, textoDeAlargue(alargue), pasada].filter(Boolean).join('. ');
}

// Un paso que movería la fecha de algo que va al cliente no se da: una macro o
// una micro puede llevar también una entrega oficial, y su fecha la sigue.
const sinMoverOficiales = (paso) => (d) => {
  const oficiales = (x) => x.proyectos.flatMap((p) => (p.entregables ?? []).filter((e) => esOficial(e)).map((e) => `${e.id} ${e.fecha}`)).join();
  const x = paso(d);
  return oficiales(x) === oficiales(d) ? x : d;
};

// Corre la entrega, y su macro, hasta que quepa la corrección. Nunca acorta.
function conEntregaAlcanzada(d, { proyectoId, entregableId, fecha, nota, vuelta = null }) {
  const entregable = d.proyectos.find((p) => p.id === proyectoId)?.entregables?.find((e) => e.id === entregableId);
  if (!esInterno(entregable)) return d;
  // El producto cuelga de su borrador, ya hecho: solo se alarga la macro.
  if (vuelta && !vuelta.antesDelEnvio) {
    const macro = d.macros.find((item) => item.id === vuelta.revision.macroId);
    return macro?.fin && macro.fin < vuelta.siguiente.fecha ? sinMoverOficiales(mut.updMacro(macro.id, { fin: vuelta.siguiente.fecha }, nota))(d) : d;
  }
  if (!entregable.microId && !entregable.macroId) {
    return entregable.fecha && entregable.fecha < fecha ? mut.updSub(proyectoId, 'entregables', entregableId, { fecha }, nota)(d) : d;
  }
  const alargue = alargaConLaRonda(d, proyectoId, entregableId, fecha);
  return alargue ? aplicarAlargue(d, { vuelta, alargue, nota, dar: sinMoverOficiales }) : d;
}

function aplicarAlargue(d, { vuelta, alargue, nota, dar = (paso) => paso }) {
  const conIntermedias = intermediasMovidas(vuelta, alargue, feriadosSet(d))
    .reduce((x, mi) => dar(mut.updMicro(mi.id, { fecha: mi.fecha, dias: mi.dias }, nota))(x), d);
  if (!alargue) return conIntermedias;
  if (alargue.kind === 'macro') return dar(mut.updMacro(alargue.id, { fin: alargue.fin }, nota))(conIntermedias);
  const conMicro = dar(mut.updMicro(alargue.id, { fecha: alargue.fecha, dias: alargue.dias }, nota))(conIntermedias);
  return alargue.macro ? dar(mut.updMacro(alargue.macro.id, { fin: alargue.macro.fin }, nota))(conMicro) : conMicro;
}

// Más plazo para corregir: cambia el plazo de la versión devuelta y, si está en
// el plan, su subsanación y la revisión que sigue. La entrega se mueve solo si
// quedaría antes de la corrección (dueño, 30 dic); la que va al cliente, nunca.
export const moverCorreccion = ({ proyectoId, entregableId, fecha, motivo = '' }) => (d) => {
  const entregable = d.proyectos.find((p) => p.id === proyectoId)?.entregables?.find((e) => e.id === entregableId);
  const rondas = entregable?.rondas ?? [];
  if (rondas.at(-1)?.resultado !== 'comentarios') return d;
  const nota = { motivo: motivo || `Más plazo para la corrección: ${fmtCorto(fecha)}` };
  const x = mut.updSub(proyectoId, 'entregables', entregableId, {
    rondas: rondas.map((r, i) => (i === rondas.length - 1 ? { ...r, plazoCorreccion: fecha } : r)),
  })(d);
  const enPlan = (tipo, ronda) => d.micros.find((mi) => mi.vuelta?.entregableId === entregableId && mi.vuelta.tipo === tipo && mi.vuelta.ronda === ronda && mi.estado !== 'hecha');
  const corrige = enPlan('subsanacion', rondas.length);
  const revisa = enPlan('revision', rondas.length + 1);
  const conCorreccion = corrige
    ? mut.updMicro(corrige.id, fechasHasta(corrige.fecha < fecha ? corrige.fecha : fecha, fecha, MAX_DIAS_MICRO, feriadosSet(d)), nota)(x) : x;
  if (!revisa) return conEntregaAlcanzada(conCorreccion, { proyectoId, entregableId, fecha, nota });
  const pasos = pasosDelProducto(d, proyectoId, entregable);
  const envio = pasos.find((mi) => mi.id === entregable.microId);
  const antesDelEnvio = pasos.indexOf(envio) > pasos.findIndex((mi) => mi.id === revisa.id);
  const siguiente = { fecha: diaDeRevision(fecha, antesDelEnvio ? envio : null, feriadosSet(d)) };
  const conRevision = mut.updMicro(revisa.id, siguiente, nota)(conCorreccion);
  return conEntregaAlcanzada(conRevision, { proyectoId, entregableId, fecha, nota, vuelta: { pasos, revision: revisa, siguiente, antesDelEnvio } });
};

// Lo que cambia además de la corrección, para decirlo antes de aceptar.
export function textoDeMoverCorreccion(data, { proyectoId, entregableId, fecha }) {
  const de = (x) => x.proyectos.find((p) => p.id === proyectoId)?.entregables?.find((e) => e.id === entregableId);
  const antes = de(data);
  if (!antes) return null;
  const x = moverCorreccion({ proyectoId, entregableId, fecha })(data);
  const luego = de(x);
  if (esOficial(antes)) return antes.fecha && fecha > antes.fecha ? `La entrega al cliente sigue siendo el ${fmtCorto(antes.fecha)}, antes de esa fecha` : null;
  // Otra entrega al cliente en la misma actividad no se mueve, y se dice.
  const macroId = antes.macroId ?? data.micros.find((mi) => mi.id === antes.microId)?.macroId;
  const cliente = data.proyectos.find((p) => p.id === proyectoId).entregables
    .find((e) => e.id !== entregableId && esOficial(e) && e.fecha && e.fecha < fecha && ((macroId && e.macroId === macroId) || (antes.microId && e.microId === antes.microId)));
  const macro = x.macros.find((m) => m.fin !== data.macros.find((o) => o.id === m.id)?.fin);
  return [
    luego.fecha !== antes.fecha ? `La entrega final pasa del ${fmtCorto(antes.fecha)} al ${fmtCorto(luego.fecha)}`
      : macro ? textoDeAlargue({ kind: 'macro', nombre: macro.nombre, fin: macro.fin }) : null,
    cliente ? `"${cliente.nombre}" va al cliente y sigue para el ${fmtCorto(cliente.fecha)}` : null,
  ].filter(Boolean).join('. ') || null;
}

export const devolverYAlargar = ({ proyectoId, entregableId, comentarios = '', mensaje = '', observaciones = null, plazo = null, fecha }) => (d) => {
  const devuelto = mut.devolverConComentarios({ proyectoId, entregableId, comentarios, mensaje, observaciones, plazo, ...(fecha ? { fecha } : {}) })(d);
  if (devuelto === d) return d;
  const entregable = devuelto.proyectos.find((item) => item.id === proyectoId)?.entregables?.find((item) => item.id === entregableId);
  const rondas = entregable?.rondas ?? [];
  const plazoFinal = rondas.at(-1)?.plazoCorreccion ?? plazo;
  const motivo = { motivo: `Corrección de la versión ${rondas.length}: nueva entrega el ${fmtCorto(plazoFinal)}` };
  const vuelta = vueltaEnElPlan(devuelto, proyectoId, entregableId, plazoFinal, hoyISO(fecha ? new Date(fecha) : new Date()));
  const conVuelta = vuelta ? agregarVuelta(devuelto, { proyectoId, entregableId, vuelta }) : devuelto;
  // Con la vuelta en el plan, el producto que cuelga de su borrador no se
  // mueve: solo su macro, si hace falta, para que la vuelta quepa.
  if (vuelta && !vuelta.antesDelEnvio) {
    const macro = conVuelta.macros.find((item) => item.id === vuelta.revision.macroId);
    return macro?.fin && macro.fin < vuelta.siguiente.fecha && esInterno(entregable)
      ? mut.updMacro(macro.id, { fin: vuelta.siguiente.fecha }, motivo)(conVuelta) : conVuelta;
  }
  const alargue = alargaConLaRonda(conVuelta, proyectoId, entregableId, plazoFinal);
  return aplicarAlargue(conVuelta, { vuelta, alargue, nota: motivo });
};
