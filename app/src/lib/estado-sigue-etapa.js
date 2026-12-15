// El estado del proyecto sigue a su etapa (decisión L3, 15 dic 2026): al pasar
// a una etapa de trabajo, el estado avanza solo y la app avisa con Deshacer.
// Solo avanza, nunca retrocede, y no toca un proyecto finalizado.
//
//   planificación o precampo           Iniciado → Planificación
//   campo en adelante (sin cierre)     Iniciado o Planificación → Ejecución
import { ETAPAS_ESTUDIO } from './domain.js';
import { normalizarEstadoProyecto, proyectoFinalizado } from './project-lifecycle.js';

const ORDEN_ESTADO = ['iniciado', 'planificacion', 'ejecucion'];
const indiceEtapa = (etapa) => ETAPAS_ESTUDIO.indexOf(etapa);

export function estadoQueSigueALaEtapa(proyecto, etapa) {
  if (!proyecto || proyectoFinalizado(proyecto)) return null;
  const i = indiceEtapa(etapa);
  if (i < 0) return null;
  const destino = i >= indiceEtapa('campo') ? 'ejecucion'
    : i >= indiceEtapa('planificacion') ? 'planificacion'
      : null;
  if (!destino) return null;
  const actual = normalizarEstadoProyecto(proyecto.estado);
  const desde = ORDEN_ESTADO.indexOf(actual);
  if (desde < 0 || desde >= ORDEN_ESTADO.indexOf(destino)) return null;
  return destino;
}
