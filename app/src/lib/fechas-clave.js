// Fechas clave de un proyecto: lo que el dueño sigue después de aprobado
// (decisión 2026-09-25). Fecha importante = fecha final, entregables al
// cliente y controles Pulso con fecha límite; macros y micros son operativas
// y quedan fuera. Solo lee datos persistidos: no estima fechas ni inventa
// responsables. Coordinación («Qué se viene») reutiliza la misma lectura.
import { moduloActivo } from './modulos.js';
import { diffDays, entregableCerrado, hoyISO, responsablesDeEntregable } from './domain.js';
import { proyectoFinalizado } from './project-lifecycle.js';
import { faseSinAtraso } from './revision.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);

// Controles Pulso por etapa del proyecto (Controles y riesgos). Cumplido =
// aprobado o no aplica; el resto sigue abierto contra su fecha objetivo.
export const CONTROLES_CUMPLIDOS = new Set(['aprobado', 'no_aplica']);
export const CONTROL_PULSO_LABEL = {
  transferencia: 'Transferencia y asignación',
  planificacion: 'Planificación inicial',
  instrumentos: 'Instrumentos y muestra',
  campo: 'Piloto y trabajo de campo',
  productos: 'Productos y observaciones',
  cierre: 'Conformidad y cierre',
};

// Quien coordina el proyecto (funciones formales); sin ellas no se inventa
// un responsable para la fecha final.
export function coordinadoresDeProyecto(proyecto) {
  return [...new Set(lista(proyecto?.asignaciones)
    .filter((item) => item?.responsabilidad === 'coordina')
    .map((item) => item.responsableId)
    .filter(Boolean))];
}

const tieneFecha = (valor) => typeof valor === 'string' && valor.length > 0;
const estadoPorPlazo = (dias) => (dias < 0 ? 'vencida' : 'proxima');

// Fechas clave abiertas de un proyecto, en el orden en que se registran
// (fecha final, entregables, controles). Es la lectura que Coordinación
// agrega para toda la cartera: sin entregables entregados ni controles
// cumplidos, sin la fecha de aprobación.
// `conControles`: los controles Pulso son del módulo opcional de riesgos.
export function fechasClaveAbiertas(proyecto, hoy = hoyISO(), { conControles = true } = {}) {
  const items = [];
  if (!proyecto) return items;
  if (tieneFecha(proyecto.deadline)) {
    const dias = diffDays(hoy, proyecto.deadline);
    items.push({
      tipo: 'fecha-final', id: proyecto.id, titulo: 'Fecha final',
      fecha: proyecto.deadline, dias, estado: estadoPorPlazo(dias),
      responsableIds: coordinadoresDeProyecto(proyecto),
    });
  }
  for (const entregable of lista(proyecto.entregables)) {
    if (entregableCerrado(entregable) || entregable?.porDefinir || !tieneFecha(entregable?.fecha)) continue;
    const dias = diffDays(hoy, entregable.fecha);
    const fase = faseSinAtraso(entregable, hoy);
    items.push({
      tipo: 'entregable', id: entregable.id, titulo: entregable.nombre,
      fecha: entregable.fecha, dias, estado: fase ? 'proxima' : estadoPorPlazo(dias), ...(fase ? { fase } : {}),
      // Equipo actual del entregable (responsableIds + encargado de entrega);
      // el campo heredado responsableId solo cuenta si no hay equipo.
      responsableIds: responsablesDeEntregable(entregable),
    });
  }
  for (const control of conControles ? lista(proyecto.controles) : []) {
    if (!tieneFecha(control?.fechaObjetivo) || CONTROLES_CUMPLIDOS.has(control.estado)) continue;
    const dias = diffDays(hoy, control.fechaObjetivo);
    items.push({
      tipo: 'control', id: control.id,
      titulo: `Control: ${CONTROL_PULSO_LABEL[control.id] ?? control.id}`,
      fecha: control.fechaObjetivo, dias, estado: estadoPorPlazo(dias),
      responsableIds: control.responsableId ? [control.responsableId] : [],
    });
  }
  return items;
}

// A dónde lleva cada fecha clave dentro del proyecto: sección y consulta,
// o el campo de la ficha que la registra.
function destinoDe(item) {
  if (item.tipo === 'entregable') return { seccion: 'insumos-entregables', query: `entregable=${encodeURIComponent(item.id)}` };
  if (item.tipo === 'control') return { seccion: 'control-riesgos', query: `control=${encodeURIComponent(item.id)}` };
  if (item.tipo === 'aprobacion') return { seccion: 'ficha', campo: 'f-aprobacion' };
  return { seccion: 'ficha', campo: 'f-deadline' };
}

// Mismo día: primero la aprobación, luego lo que se entrega y al final el
// cierre del proyecto.
const ORDEN_TIPO = { aprobacion: 0, entregable: 1, control: 2, 'fecha-final': 3 };

// Lista completa para la ficha: la aprobación como primer hito cumplido, los
// entregables ya entregados como cumplidos (historia) y lo abierto con su
// plazo. Los controles cumplidos o que no aplican no se listan.
export function fechasClaveDeProyecto(data, proyecto, hoy = hoyISO()) {
  const objetivo = typeof proyecto === 'string'
    ? lista(data?.proyectos).find((item) => item.id === proyecto)
    : proyecto;
  if (!objetivo) return [];
  const finalizado = proyectoFinalizado(objetivo);
  const items = fechasClaveAbiertas(objetivo, hoy, { conControles: moduloActivo(data?.ajustes, 'riesgos') }).map((item) => (
    // Proyecto finalizado: su fecha final ya no está pendiente.
    item.tipo === 'fecha-final' && finalizado ? { ...item, estado: 'cumplida' } : item
  ));
  if (tieneFecha(objetivo.fechaAprobacion)) {
    items.push({
      tipo: 'aprobacion', id: objetivo.id, titulo: 'Proyecto aprobado',
      fecha: objetivo.fechaAprobacion, dias: diffDays(hoy, objetivo.fechaAprobacion), estado: 'cumplida',
      responsableIds: [],
    });
  }
  for (const entregable of lista(objetivo.entregables)) {
    if (entregable?.estado !== 'entregado' || entregable.noAplica || !tieneFecha(entregable.fecha)) continue;
    items.push({
      tipo: 'entregable', id: entregable.id, titulo: entregable.nombre,
      fecha: entregable.fecha, dias: diffDays(hoy, entregable.fecha), estado: 'cumplida',
      responsableIds: responsablesDeEntregable(entregable),
    });
  }
  return items
    .map((item) => ({ ...item, destino: destinoDe(item) }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha)
      || ORDEN_TIPO[a.tipo] - ORDEN_TIPO[b.tipo]
      || String(a.titulo ?? '').localeCompare(String(b.titulo ?? ''), 'es'));
}
