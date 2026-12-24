// Cruces de una persona: al mover una micro, quién ya tiene otra ese día. Solo
// informa, porque dos en un día pueden ser normales.
import { diasLaborables, feriadosSet, rangoMicro, responsablesDeActividad } from './domain.js';
import { proyectoOperativo } from './project-lifecycle.js';
import { sumarHabiles } from './rondas.js';

const TOPE = 40; // días hábiles hasta donde se busca uno libre

// Día → [{ responsableId, id, nombre }] de las otras micros abiertas de `ids`.
// `sin`: ids de micros que no cuentan, como la que se mueve.
export function diasOcupados(data, ids, sin = []) {
  const feriados = feriadosSet(data);
  const activos = new Set((data.proyectos ?? []).filter(proyectoOperativo).map((p) => p.id));
  const salida = new Map();
  for (const x of data.micros ?? []) {
    if (sin.includes(x.id) || x.estado === 'hecha' || x.evento === true || !x.fecha || !activos.has(x.proyectoId)) continue;
    const suyos = responsablesDeActividad(x).filter((id) => ids.includes(id));
    if (!suyos.length) continue;
    const { inicio, fin } = rangoMicro(x);
    for (const dia of diasLaborables(inicio, fin, feriados)) {
      salida.set(dia, [...(salida.get(dia) ?? []), ...suyos.map((responsableId) => ({ responsableId, id: x.id, nombre: x.nombre }))]);
    }
  }
  return salida;
}

// Los cruces que trae mover `micro` a `ahora` ({ fecha, dias }), sin los que ya
// tenía: [{ responsableId, nombres }], y `libre`: el primer día en que cabe sin
// cruzarse, o null si no hay uno cerca dentro de su macro.
export function crucesAlMover(data, micro, ahora) {
  const ids = responsablesDeActividad({ ...micro, ...ahora });
  const feriados = feriadosSet(data);
  const ocupados = diasOcupados(data, ids, [micro.id]);
  const diasDe = (x) => { const { inicio, fin } = rangoMicro(x); return diasLaborables(inicio, fin, feriados); };
  const antes = new Set(diasDe(micro));
  const nuevos = diasDe({ ...micro, ...ahora }).filter((d) => !antes.has(d) && ocupados.has(d));
  const porPersona = new Map();
  for (const { responsableId, nombre } of nuevos.flatMap((d) => ocupados.get(d))) {
    porPersona.set(responsableId, new Set([...(porPersona.get(responsableId) ?? []), nombre]));
  }
  const cruces = [...porPersona].map(([responsableId, nombres]) => ({ responsableId, nombres: [...nombres] }));
  if (!cruces.length) return { cruces, libre: null };
  const macro = (data.macros ?? []).find((m) => m.id === micro.macroId);
  for (let n = 1; n <= TOPE; n += 1) {
    const fecha = sumarHabiles(ahora.fecha, n, feriados);
    const queda = { ...micro, ...ahora, fecha };
    if (macro?.fin && rangoMicro(queda).fin > macro.fin) break;
    if (fecha !== micro.fecha && !diasDe(queda).some((d) => ocupados.has(d))) return { cruces, libre: fecha };
  }
  return { cruces, libre: null };
}
