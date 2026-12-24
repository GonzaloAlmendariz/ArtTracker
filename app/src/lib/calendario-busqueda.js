// Buscador del Calendario (C18): sin tildes, por lo que dice el evento y también
// por su macro, su proyecto y sus personas. Con varias palabras, todas cuentan.
import { llano } from './buscar.js';

export function indiceDeEventos(eventos, { proyectos = [], responsables = [] } = {}) {
  const deProyecto = new Map(proyectos.map((p) => [p.id, `${p.codigo ?? ''} ${p.nombre ?? ''}`]));
  const dePersona = new Map(responsables.map((r) => [r.id, r.nombre ?? '']));
  return new Map(eventos.map((e) => [e.id, llano([
    e.titulo, e.descripcion, e.macroNombre, deProyecto.get(e.proyectoId),
    ...[...(e.responsableIds ?? []), ...(e.quienesIds ?? [])].map((id) => dePersona.get(id)),
  ].filter(Boolean).join(' \n '))]));
}

export function coincideConBusqueda(texto, consulta) {
  const palabras = llano(consulta).trim().split(/\s+/).filter(Boolean);
  return palabras.every((palabra) => String(texto ?? '').includes(palabra));
}

const porFecha = (a, b) => `${a.fechaInicio}${a.horaInicio || ''}`.localeCompare(`${b.fechaInicio}${b.horaInicio || ''}`);
// Primero lo de hoy en adelante; lo que ya pasó va después, lo más reciente arriba.
export function resultadosPorFecha(eventos, hoy) {
  return {
    proximos: eventos.filter((e) => e.fechaFin >= hoy).sort(porFecha),
    pasados: eventos.filter((e) => e.fechaFin < hoy).sort((a, b) => porFecha(b, a)),
  };
}
