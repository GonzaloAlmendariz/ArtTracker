// Al encargar algo, lo que esa persona ya tiene que terminar la misma semana, en
// cualquier proyecto. No propone a nadie ni frena nada: solo se ve.
import { addDays, lunesDe, rangoMicro, responsablesDeActividad } from './domain.js';
import { proyectoOperativo } from './project-lifecycle.js';

const lista = (v) => (Array.isArray(v) ? v : []);

// [{ id, nombre, fecha, proyecto }], por fecha. Una macro con pasos se cuenta
// por sus pasos, y lo que está en espera de otros no se cuenta.
export function loDeEsaSemana(data, personaId, iso) {
  const desde = lunesDe(iso);
  const hasta = addDays(desde, 6);
  const proyectos = new Map(lista(data?.proyectos).filter(proyectoOperativo).map((p) => [p.id, p]));
  const conMicros = new Set(lista(data?.micros).map((m) => m.macroId));
  return [
    ...lista(data?.micros).map((x) => ({ x, fecha: rangoMicro(x).fin })),
    ...lista(data?.macros).filter((m) => !conMicros.has(m.id)).map((x) => ({ x, fecha: x.fin })),
  ].filter(({ x, fecha }) => proyectos.has(x.proyectoId) && x.estado !== 'hecha' && fecha >= desde && fecha <= hasta
      && !(x.espera && !x.espera.llegoEn) && responsablesDeActividad(x).includes(personaId))
    .map(({ x, fecha }) => ({ id: x.id, nombre: x.nombre, fecha, proyecto: proyectos.get(x.proyectoId) }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre, 'es'));
}
