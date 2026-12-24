// Quién va antes y quién sigue de una actividad, según los vínculos del plan
// (dueño, 23 dic 2026: "Sí, con nombre y fecha, sin decir 'atrasada'"). Sin
// vínculo registrado no dice nada: no se adivina.
import { rangoMicro, responsablesDeActividad } from './domain.js';
import { claveActividadCronograma } from './schedule-critical.js';

const COLECCION = { macro: 'macros', micro: 'micros' };

const ficha = (kind, x) => {
  const { inicio, fin } = kind === 'micro' ? rangoMicro(x) : x;
  return { clave: claveActividadCronograma(kind, x.id), kind, id: x.id, nombre: x.nombre, responsableIds: responsablesDeActividad(x), inicio, fin, hecha: x.estado === 'hecha' };
};

// { antes: ficha | null, siguen: [ficha] }
export function antesYDespues(data, clave) {
  const corte = String(clave ?? '').indexOf(':');
  const kind = String(clave ?? '').slice(0, corte);
  const buscar = (k, id) => (data?.[COLECCION[k]] ?? []).find((x) => x.id === id) ?? null;
  const actividad = buscar(kind, String(clave ?? '').slice(corte + 1));
  if (!actividad) return { antes: null, siguen: [] };
  const de = actividad.predecesoraClave ?? '';
  const previa = de && de !== clave ? buscar(de.slice(0, de.indexOf(':')), de.slice(de.indexOf(':') + 1)) : null;
  const siguen = Object.entries(COLECCION).flatMap(([k, coleccion]) => (data[coleccion] ?? [])
    .filter((x) => x.predecesoraClave === clave && x.proyectoId === actividad.proyectoId && x.id !== actividad.id)
    .map((x) => ficha(k, x)))
    .sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)));
  return { antes: previa?.proyectoId === actividad.proyectoId ? ficha(de.slice(0, de.indexOf(':')), previa) : null, siguen };
}
