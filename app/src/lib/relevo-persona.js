// Pasar el trabajo de alguien antes de retirarlo del equipo (24 dic 2026): por
// proyecto, sus funciones, sus actividades abiertas y sus entregas pasan
// juntas a otra persona. Lo que no es de un proyecto va aparte.
import { capacidadDisponibleDias } from './capacity-planning.js';
import { compromisosDeEntrada } from './compromisos.js';
import { desdeCuandoCuenta, asignacionesDe, entregableCerrado, hoyISO, lunesDe, matrizCarga, responsablesDeActividad, responsablesDeEntregable, responsablesMedibles } from './domain.js';
import { cambiarFunciones, candidatosDeFuncion, claveFuncion } from './funciones-equipo.js';
import { setControlProyecto, updEntrada, updEvento, updMacro, updMicro, updOportunidad, updRiesgo, updSub } from './mutators.js';
import { CONTROLES_CUMPLIDOS } from './fechas-clave.js';
import { proyectoFinalizado } from './project-lifecycle.js';
import { cambioDePersona } from './quien-la-toma.js';
import { eventoPorVenir, referenciasOperativasResponsable } from './team-management.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const COLECCIONES = { macros: updMacro, micros: updMicro };
const cambiarId = (ids, de, a) => [...new Set(lista(ids).map((id) => (id === de ? a : id)))];

const suyasEn = (data, coleccion, proyectoId, id) => lista(data[coleccion])
  .filter((x) => x.proyectoId === proyectoId && x.estado !== 'hecha' && responsablesDeActividad(x).includes(id));
const entregasEn = (proyecto, id) => lista(proyecto.entregables)
  .filter((e) => e && !entregableCerrado(e) && responsablesDeEntregable(e).includes(id));

// { proyectos: [{ proyecto, funciones, actividades, entregas, candidatos }],
//   otros: { agenda, oportunidades, seguimientos }, notas: [{ entradaId, etiqueta }], total }
export function trabajoPorPasar(data, id) {
  const proyectos = lista(data.proyectos).filter((p) => !proyectoFinalizado(p)).map((proyecto) => ({
    proyecto,
    funciones: asignacionesDe(data, proyecto.id).filter((x) => x.responsableId === id).map((x) => x.responsabilidad),
    actividades: Object.keys(COLECCIONES).flatMap((c) => suyasEn(data, c, proyecto.id, id)).length,
    entregas: entregasEn(proyecto, id).length,
    candidatos: candidatosDeFuncion(data, proyecto.id, [id]),
  })).filter((x) => x.funciones.length || x.actividades || x.entregas);
  const { agenda, oportunidades, bitacora: seguimientos, total } = referenciasOperativasResponsable(data, id);
  const notas = lista(data.bitacora).flatMap((entrada) => compromisosDeEntrada(entrada)
    .filter((c) => c.responsableIds.includes(id) && !c.completada && !c.arrastrado)
    .map((c) => ({ entradaId: entrada.id, etiqueta: c.etiqueta })));
  return { proyectos, otros: { agenda, oportunidades, seguimientos }, notas, total };
}

// Días libres de cada persona esta semana; negativo si ya pasa de lo que puede.
// Solo de quien se le mide la carga.
export function libresEstaSemana(data, hoy = hoyISO()) {
  const lunes = lunesDe(hoy);
  const desde = desdeCuandoCuenta(hoy);
  const fila = matrizCarga(data, [lunes], { desde }).get(lunes);
  return new Map(responsablesMedibles(data).map((p) => [p.id, Math.round((capacidadDisponibleDias(data, p.id, lunes, { desde }) - (fila?.get(p.id)?.dias ?? 0)) * 10) / 10]));
}

// A quién proponer: a quien no está con carga de más, y entre ellos el primero
// de la lista. Si todos lo están, a quien menos.
export function sugeridaParaRecibir(candidatos, libres) {
  const de = (p) => libres.get(p.id) ?? 0;
  return candidatos.find((p) => de(p) > 0) ?? [...candidatos].sort((a, b) => de(b) - de(a))[0] ?? null;
}

export const pasarProyecto = ({ proyectoId, de, a, fecha }) => (d) => {
  if (!d.responsables.some((p) => p.id === a && p.estado !== 'retirado') || a === de) return d;
  const nombre = (id) => d.responsables.find((p) => p.id === id)?.nombre;
  const nota = { motivo: `Pasó de ${nombre(de)} a ${nombre(a)}` };
  const antes = asignacionesDe(d, proyectoId);
  const vistas = new Set();
  const despues = antes.map((x) => (x.responsableId === de ? { ...x, responsableId: a } : x))
    .filter((x) => !vistas.has(claveFuncion(x)) && vistas.add(claveFuncion(x)));
  let siguiente = antes.some((x) => x.responsableId === de) ? cambiarFunciones({ proyectoId, antes, despues, fecha })(d) : d;
  for (const [coleccion, upd] of Object.entries(COLECCIONES)) {
    for (const x of suyasEn(siguiente, coleccion, proyectoId, de)) siguiente = upd(x.id, cambioDePersona(x, de, a), nota)(siguiente);
  }
  const proyecto = siguiente.proyectos.find((p) => p.id === proyectoId);
  for (const e of entregasEn(proyecto, de)) {
    siguiente = updSub(proyectoId, 'entregables', e.id, {
      responsableIds: cambiarId(Array.isArray(e.responsableIds) ? e.responsableIds : [e.responsableId].filter(Boolean), de, a),
      ...(e.encargadoEntregaId === de ? { encargadoEntregaId: a } : {}),
    }, nota)(siguiente);
  }
  for (const r of lista(proyecto.riesgos)) {
    if (r.responsableId === de && r.estado !== 'cerrado') siguiente = updRiesgo(proyectoId, r.id, { responsableId: a })(siguiente);
  }
  for (const c of lista(proyecto.controles)) {
    if (c.responsableId === de && !CONTROLES_CUMPLIDOS.has(c.estado)) siguiente = setControlProyecto(proyectoId, c.id, { responsableId: a }, nota.motivo)(siguiente);
  }
  return siguiente;
};

const OPORTUNIDADES_TERMINADAS = ['ganada', 'no_continuar', 'no_ganada'];
export const pasarOtros = ({ de, a }) => (d) => {
  if (!d.responsables.some((p) => p.id === a && p.estado !== 'retirado') || a === de) return d;
  let siguiente = d;
  for (const e of lista(d.eventos)) {
    if (eventoPorVenir(e) && lista(e.responsableIds).includes(de)) siguiente = updEvento(e.id, { responsableIds: cambiarId(e.responsableIds, de, a) })(siguiente);
  }
  for (const o of lista(d.oportunidades)) {
    if (o.responsableId === de && !OPORTUNIDADES_TERMINADAS.includes(o.estado)) siguiente = updOportunidad(o.id, { responsableId: a })(siguiente);
  }
  for (const n of lista(d.bitacora)) {
    if (n.seguimientoResponsableId === de && !['resuelto', 'registrado'].includes(n.seguimientoEstado)) siguiente = updEntrada(n.id, { seguimientoResponsableId: a })(siguiente);
  }
  return siguiente;
};
