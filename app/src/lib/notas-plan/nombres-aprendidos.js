// Cómo le dice el equipo a cada actividad de un proyecto. Cuando una nota
// pregunta de cuál se habla, lo que se contesta queda con lo que se había
// escrito (`dicho`, en `nota.plan`). Dos respuestas iguales en notas distintas,
// y ninguna contraria, ponen esa actividad primera la próxima vez. La pregunta
// se sigue haciendo. Vale para todo el equipo y solo en ese proyecto.
import { claveActividadCronograma } from '../schedule-critical.js';
import { nor } from './palabras.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const VECES = 2;
const MAXIMO = 3;
const COLECCION = { macro: 'macros', micro: 'micros' };

export const comoSeDijo = (texto) => nor(String(texto ?? '')).replace(/[^a-zñ0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:el|la|los|las|un|una)\s+/, '').slice(0, 60);

// Las palabras con que la frase nombra su actividad, si nombra una sola.
export function dichoEn(texto, x, capsulas) {
  const suyas = capsulas.filter((c) => c.k === 'act' && c.i >= x.ini && c.i < x.fin);
  return suyas.length === 1 ? comoSeDijo(texto.slice(suyas[0].i, suyas[0].i + suyas[0].l)) : '';
}

// Solo enseña algo quien tuvo que elegir entre varias actividades.
export const seAprende = (x, op) => Boolean(op?.t) && !x.sinEntender && x.op.o === 'duda' && lista(x.opciones).some((o) => o.t !== op.t);

// [{ dicho, kind, id, nombre, veces }], por orden alfabético.
export function nombresAprendidos(data, proyectoId) {
  const porDicho = new Map();
  for (const nota of lista(data?.bitacora)) {
    if (nota?.proyectoId !== proyectoId) continue;
    const vistos = new Set();
    for (const c of lista(nota.plan)) {
      const dicho = c.dicho && COLECCION[c.kind] ? comoSeDijo(c.dicho) : '';
      const clave = `${dicho}|${c.kind}:${c.id}`;
      if (!dicho || vistos.has(clave)) continue;
      vistos.add(clave);
      if (!porDicho.has(dicho)) porDicho.set(dicho, []);
      porDicho.get(dicho).push(c);
    }
  }
  return [...porDicho].flatMap(([dicho, cs]) => {
    const [{ kind, id }] = cs;
    if (cs.length < VECES || cs.some((c) => c.kind !== kind || c.id !== id)) return [];
    const actividad = lista(data[COLECCION[kind]]).find((x) => x.id === id);
    return actividad ? [{ dicho, kind, id, nombre: actividad.nombre, veces: cs.length }] : [];
  }).sort((a, b) => a.dicho.localeCompare(b.dicho, 'es'));
}

export const mapaDeNombres = (data, proyectoId) => new Map(nombresAprendidos(data, proyectoId).map((x) => [x.dicho, claveActividadCronograma(x.kind, x.id)]));

// La aprendida, primera entre las opciones.
export function conNombreAprendido(x, { texto, capsulas, plan }) {
  if (x.op.o !== 'duda' || !x.op.t || x.sinEntender || !plan.nombres?.size) return x;
  const t = plan.nombres.get(dichoEn(texto, x, capsulas));
  if (!t || x.opciones[0].t === t || !plan.t.some((y) => y.id === t && !y.hecho)) return x;
  const suya = x.opciones.find((o) => o.t === t) ?? { ...x.opciones[0], t };
  const opciones = [suya, ...x.opciones.filter((o) => o !== suya)].slice(0, MAXIMO);
  return { ...x, op: { ...x.op, t, c: suya }, opciones };
}
