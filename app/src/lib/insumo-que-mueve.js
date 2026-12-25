// Un insumo que todavía no llega y la actividad que lo necesita para empezar
// (dueño, 25 dic 2026). `insumo.actividadClave`: "macro:id" o "micro:id". Se
// propone una actividad y la confirma una persona. Cuando se acaba el margen se
// pregunta si se mueve: nada se mueve solo. Lógica pura.
import { esDiaHabil, feriadosSet, rangoMicro } from './domain.js';
import { fechasQueNoLlegan } from './cascada.js';
import { habilesEntre, primerHabil, sumarHabiles } from './rondas.js';

const lista = (v) => (Array.isArray(v) ? v : []);

const comoActividad = (kind, a) => {
  const { inicio, fin } = kind === 'micro' ? rangoMicro(a) : a;
  return { clave: `${kind}:${a.id}`, kind, id: a.id, nombre: a.nombre, inicio, fin, dias: a.dias ?? null, hecha: a.estado === 'hecha' };
};
export function actividadesDelProyecto(data, proyectoId) {
  const macros = lista(data?.macros).filter((m) => m.proyectoId === proyectoId);
  const ids = new Set(macros.map((m) => m.id));
  const micros = lista(data?.micros).filter((m) => m.proyectoId === proyectoId || ids.has(m.macroId));
  const conMicros = new Set(micros.map((m) => m.macroId));
  return [...macros.filter((m) => !conMicros.has(m.id)).map((m) => comoActividad('macro', m)), ...micros.map((m) => comoActividad('micro', m))]
    .filter((a) => a.inicio && a.fin).sort((a, b) => a.inicio.localeCompare(b.inicio) || a.fin.localeCompare(b.fin));
}

export const actividadDelInsumo = (data, proyectoId, insumo) => (insumo?.actividadClave
  ? actividadesDelProyecto(data, proyectoId).find((a) => a.clave === insumo.actividadClave) ?? null : null);

// La primera que empieza después de la fecha en que se espera.
export function actividadPropuesta(data, proyectoId, insumo) {
  if (insumo?.estado !== 'pendiente' || !insumo.esperadoPara || insumo.actividadClave) return null;
  return actividadesDelProyecto(data, proyectoId).find((a) => !a.hecha && a.inicio > insumo.esperadoPara) ?? null;
}

// Cuántos días hábiles hay entre que llega y que empieza la actividad. `agotado`:
// sigue pendiente y la actividad ya no puede empezar a tiempo.
export function margenDelInsumo(data, proyectoId, insumo, hoy) {
  const actividad = actividadDelInsumo(data, proyectoId, insumo);
  if (!actividad || insumo.estado !== 'pendiente' || actividad.hecha) return null;
  const llega = insumo.esperadoPara && insumo.esperadoPara > hoy ? insumo.esperadoPara : hoy;
  return { actividad, dias: Math.max(0, habilesEntre(llega, actividad.inicio, feriadosSet(data))), agotado: llega >= actividad.inicio };
}

// Dónde quedaría: empieza el día hábil siguiente a que llegue y dura lo mismo.
// → argumentos de `actividad.mover`.
export function moverPorInsumo(data, proyectoId, insumo, hoy) {
  const margen = margenDelInsumo(data, proyectoId, insumo, hoy);
  if (!margen?.agotado) return null;
  const feriados = feriadosSet(data);
  const { actividad } = margen;
  const llega = insumo.esperadoPara && insumo.esperadoPara > hoy ? insumo.esperadoPara : hoy;
  const inicio = sumarHabiles(esDiaHabil(llega, feriados) ? llega : primerHabil(llega, feriados), esDiaHabil(llega, feriados) ? 1 : 0, feriados);
  const motivo = `Espera "${insumo.nombre}"`;
  if (actividad.kind === 'micro') return { tipo: 'micro', id: actividad.id, fecha: inicio, motivo };
  return { tipo: 'macro', id: actividad.id, inicio, fin: sumarHabiles(inicio, Math.max(0, habilesEntre(actividad.inicio, actividad.fin, feriados)), feriados), motivo };
}

// Lo que cambia en las entregas del proyecto: las que se mueven con la actividad
// y las que dejarían de llegar. [{ id, nombre, antes, ahora, noLlega }]
export function efectoEnEntregas(antes, despues, proyectoId, hoy) {
  const de = (d) => lista(d?.proyectos).find((p) => p.id === proyectoId)?.entregables ?? [];
  const previas = new Map(de(antes).map((e) => [e.id, e]));
  const yaNoLlegaban = fechasQueNoLlegan(antes, proyectoId, hoy);
  const noLlegan = fechasQueNoLlegan(despues, proyectoId, hoy);
  return de(despues).flatMap((e) => {
    const previa = previas.get(e.id);
    const clave = e.microId ? `micro:${e.microId}` : e.macroId ? `macro:${e.macroId}` : null;
    if (previa && previa.fecha !== e.fecha) return [{ id: e.id, nombre: e.nombre, antes: previa.fecha, ahora: e.fecha, noLlega: false }];
    if (clave && noLlegan.has(clave) && !yaNoLlegaban.has(clave)) return [{ id: e.id, nombre: e.nombre, antes: e.fecha, ahora: noLlegan.get(clave).fin, noLlega: true }];
    return [];
  });
}
