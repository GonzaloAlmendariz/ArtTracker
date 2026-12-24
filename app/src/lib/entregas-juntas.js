// Varias entregas de una persona, de proyectos distintos, en pocos días de
// trabajo. La sobrecarga solo mira cuatro semanas; esto avisa con más de un
// mes, cuando todavía se puede mover una. Son fechas del plan: no estima cuánto
// trabajo es cada entrega.
import { addDays, entregableCerrado } from './domain.js';
import { proyectoEnPausa, proyectosOperativos } from './project-lifecycle.js';
import { productoEsDe } from './que-te-toca.js';
import { sumarHabiles } from './rondas.js';

const MINIMO = 3;
const DIAS_HABILES = 2;
const VISTA = 45;

export function entregasJuntas(data, hoy, feriados) {
  const tope = addDays(hoy, VISTA);
  const abiertas = proyectosOperativos(data.proyectos ?? []).filter((p) => !proyectoEnPausa(p))
    .flatMap((p) => (p.entregables ?? [])
      .filter((e) => e.fecha > hoy && e.fecha <= tope && !entregableCerrado(e) && !e.noAplica && !e.porDefinir)
      .map((e) => ({ entregable: e, id: e.id, nombre: e.nombre, fecha: e.fecha, proyectoId: p.id })))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const avisos = [];
  for (const persona of data.responsables ?? []) {
    const suyas = abiertas.filter((x) => productoEsDe(data, x.entregable, persona.id));
    let grupo = [];
    for (const primera of suyas) {
      const fin = sumarHabiles(primera.fecha, DIAS_HABILES - 1, feriados);
      const juntas = suyas.filter((x) => x.fecha >= primera.fecha && x.fecha <= fin);
      // El grupo más grande de los que avisan: uno de un solo proyecto no tapa a otro.
      if (juntas.length >= MINIMO && juntas.length > grupo.length && new Set(juntas.map((x) => x.proyectoId)).size > 1) grupo = juntas;
    }
    if (!grupo.length) continue;
    const proyectoIds = [...new Set(grupo.map((x) => x.proyectoId))];
    avisos.push({
      responsableId: persona.id, persona, proyectoIds,
      entregas: grupo.map(({ id, nombre, fecha, proyectoId }) => ({ id, nombre, fecha, proyectoId })),
      desde: grupo[0].fecha, hasta: grupo.at(-1).fecha,
    });
  }
  return avisos.sort((a, b) => a.desde.localeCompare(b.desde));
}
