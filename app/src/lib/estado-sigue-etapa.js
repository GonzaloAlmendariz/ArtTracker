// El estado del proyecto sigue a su etapa (decisión L3, 15 dic 2026): al pasar
// a una etapa de trabajo, el estado avanza solo y la app avisa con Deshacer.
// Solo avanza, nunca retrocede, y no toca un proyecto finalizado.
//
//   planificación o precampo           Iniciado → Planificación
//   campo en adelante (sin cierre)     Iniciado o Planificación → Ejecución
import { ETAPAS_ESTUDIO, ETAPA_ESTUDIO_LABEL } from './domain.js';
import { estadoCicloProyecto, normalizarEstadoProyecto, proyectoFinalizado } from './project-lifecycle.js';
import { cambiarEstadoProyecto, cambiarEtapaEstudio } from './mutators.js';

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

// Un solo cambio (etapa y, si toca, estado) para todas las entradas que mueven
// la etapa: la ficha, la vista «Etapa del estudio» y el tablero «Por etapa».
// Se deshace entero desde el mismo aviso.
export function cambioDeEtapa(proyecto, etapaEstudio, fecha) {
  const estado = estadoQueSigueALaEtapa(proyecto, etapaEstudio);
  const etapaCambio = cambiarEtapaEstudio({ proyectoId: proyecto.id, etapaEstudio, fecha });
  return {
    estado,
    cambio: estado
      ? (d) => cambiarEstadoProyecto({ proyectoId: proyecto.id, estado, condicionOperativa: proyecto.condicionOperativa, fecha })(etapaCambio(d))
      : etapaCambio,
    mensaje: `"${proyecto.nombre}" pasó a ${ETAPA_ESTUDIO_LABEL[etapaEstudio]}${estado ? ` y a ${estadoCicloProyecto(estado).label}` : ''}`,
  };
}
