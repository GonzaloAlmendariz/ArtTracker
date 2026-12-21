// Un proyecto está en marcha cuando ya se trabaja en él, tenga o no registrada
// su aprobación. Un proyecto nuevo nace «Iniciado» y sin fecha de aprobación;
// si nadie completa esa ficha, la reunión de estatus lo dejaba fuera aunque el
// equipo llevara semanas trabajando (dueño, 21 dic 2026).
//
// Cuenta cualquiera de estas señales: está aprobado, su etapa pasó de
// Planificación, una actividad del plan ya empezó (por estado o por fecha) o un
// entregable ya se movió.
import { ETAPAS_ESTUDIO, hoyISO } from './domain.js';
import { proyectoAprobado, proyectoFinalizado, proyectosOperativos } from './project-lifecycle.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const PRECAMPO = ETAPAS_ESTUDIO.indexOf('precampo');

// Lo cerrado como «ya no aplica» queda «hecha» con `noAplica`: no es trabajo.
const actividadEmpezada = (actividad, inicio, hoy) => !actividad.noAplica
  && (['en_curso', 'hecha'].includes(actividad.estado) || Boolean(inicio && inicio <= hoy));

export function proyectoEnMarcha(data, proyecto, hoy = hoyISO()) {
  if (!proyecto || proyectoFinalizado(proyecto)) return false;
  if (proyectoAprobado(proyecto)) return true;
  if (ETAPAS_ESTUDIO.indexOf(proyecto.etapaEstudio) >= PRECAMPO) return true;
  const delProyecto = (item) => item?.proyectoId === proyecto.id;
  return lista(data?.macros).some((macro) => delProyecto(macro) && actividadEmpezada(macro, macro.inicio, hoy))
    || lista(data?.micros).some((micro) => delProyecto(micro) && actividadEmpezada(micro, micro.fecha, hoy))
    || lista(proyecto.entregables).some((entregable) => entregable?.estado && !entregable.noAplica && entregable.estado !== 'pendiente');
}

export const proyectosEnMarcha = (data, hoy = hoyISO()) => proyectosOperativos(data?.proyectos)
  .filter((proyecto) => proyectoEnMarcha(data, proyecto, hoy));
