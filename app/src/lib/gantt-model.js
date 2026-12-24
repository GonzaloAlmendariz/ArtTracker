import { estadoCicloProyecto, proyectoAprobado, proyectoFinalizado, proyectoOperativo } from './project-lifecycle.js';
import { responsablesDeActividad } from './domain.js';
import { esFrente } from './frentes.js';
import { estaVencida } from './estado-actividad.js';

const ORDEN_ESTADO = { ejecucion: 0, planificacion: 1, iniciado: 2 };

const lista = (valor) => Array.isArray(valor) ? valor : [];

export function proyectosCronogramaVisibles(proyectos, {
  alcance = 'todos',
  proyectoId = null,
  incluirPlanificados = true,
  soloAprobados = false,
} = {}) {
  if (alcance === 'proyecto') {
    const seleccionado = lista(proyectos).find((proyecto) => proyecto?.id === proyectoId);
    return seleccionado && proyectoOperativo(seleccionado) ? [seleccionado] : [];
  }
  return lista(proyectos)
    // «Solo aprobados» (U10): el mismo filtro que Alertas y Coordinación.
    .filter((proyecto) => !soloAprobados || proyectoAprobado(proyecto))
    .filter((proyecto) => incluirPlanificados
      ? proyectoOperativo(proyecto)
      : estadoCicloProyecto(proyecto?.estado).id === 'ejecucion' && !proyectoFinalizado(proyecto))
    // Los frentes internos van al final, después de los proyectos con cliente.
    .sort((a, b) => Number(esFrente(a)) - Number(esFrente(b))
      || (ORDEN_ESTADO[estadoCicloProyecto(a.estado).id] ?? 9) - (ORDEN_ESTADO[estadoCicloProyecto(b.estado).id] ?? 9)
      || String(a.deadline ?? '9999-12-31').localeCompare(String(b.deadline ?? '9999-12-31'))
      || String(a.nombre ?? '').localeCompare(String(b.nombre ?? ''), 'es'));
}

export function colapsadasParaNivel(proyectos, nivel = 'etapas') {
  if (nivel === 'detalle' || nivel === 'macros' || nivel === 'semanas') return new Set();
  if (nivel === 'resumen') {
    return new Set(lista(proyectos).map((proyecto) => `p:${proyecto.id}`));
  }
  return new Set(lista(proyectos).flatMap((proyecto) =>
    lista(proyecto?.etapas).map((etapa) => `e:${proyecto.id}:${etapa.id}`)));
}

export function actividadCoincideCronograma(actividad, {
  responsableId = 'todos',
  soloFueraDeFecha = false,
  hoy = null,
} = {}) {
  if (!actividad) return false;
  if (responsableId !== 'todos' && !responsablesDeActividad(actividad).includes(responsableId)) return false;
  if (soloFueraDeFecha) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(hoy ?? '')) return false;
    if (!estaVencida(actividad, actividad.finReal, hoy)) return false;
  }
  return true;
}
