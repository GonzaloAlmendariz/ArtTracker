import { ESTADO_RESOLUCION_LABEL } from './committee-planning.js';
import { evaluarPreparacionComite } from './committee-readiness.js';

const lista = (valor) => Array.isArray(valor) ? valor : [];
export const ESTADO_CONFIRMACION_LABEL = { pendiente: 'Pendiente', confirmada: 'Confirmada', declinada: 'No asistirá' };

// El calendario trabaja con ocurrencias derivadas. Esta proyección vuelve al
// evento fuente para leer la agenda congelada y el acta sin duplicar esos datos
// ni permitir que una edición de calendario los desincronice.
export function leerComiteCalendario(data, ocurrencia) {
  if (!ocurrencia || ocurrencia.sourceKind !== 'evento') return null;
  const evento = lista(data?.eventos).find((item) => item.id === ocurrencia.sourceId);
  const origen = evento?.origenComite;
  if (origen?.tipo !== 'cartera' || !lista(origen.agenda).length) return null;

  const proyectos = new Map(lista(data?.proyectos).map((item) => [item.id, item]));
  const personas = new Map(lista(data?.responsables).map((item) => [item.id, item]));
  const acta = origen.acta?.cerradaEn ? origen.acta : null;
  const cancelacion = evento.estado === 'cancelado' && origen.cancelacion?.fecha && origen.cancelacion?.motivo
    ? origen.cancelacion : null;
  const resoluciones = new Map(lista(acta?.resoluciones).map((item) => [item.itemId, item]));
  const reprogramaciones = lista(origen.reprogramaciones).filter((item) =>
    item?.fechaCambio && item?.desde?.fecha && item?.hasta?.fecha
    && item.desde.horaInicio && item.desde.horaFin
    && item.hasta.horaInicio && item.hasta.horaFin)
    .slice(-20);
  const logisticaHistorial = lista(origen.logisticaHistorial).filter((item) =>
    item?.fechaCambio && item?.desde && item?.hasta
    && typeof item.desde.ubicacion === 'string' && typeof item.desde.enlace === 'string'
    && typeof item.hasta.ubicacion === 'string' && typeof item.hasta.enlace === 'string')
    .slice(-20);
  const sucesora = lista(data?.eventos).find((item) => item.id === origen.reconvocadaComo);
  const predecesora = lista(data?.eventos).find((item) => item.id === origen.reconvocadaDe);
  const participantes = lista(evento.responsableIds)
    .map((id) => personas.get(id))
    .filter(Boolean);
  const respuestaPorPersona = new Map(lista(origen.confirmaciones).map((item) => [item.responsableId, item]));
  const confirmaciones = participantes.map((persona) => {
    const respuesta = respuestaPorPersona.get(persona.id);
    const estado = ESTADO_CONFIRMACION_LABEL[respuesta?.estado] ? respuesta.estado : 'pendiente';
    return {
      responsableId: persona.id, nombre: persona.nombre, estado,
      estadoLabel: ESTADO_CONFIRMACION_LABEL[estado], actualizadoEn: respuesta?.actualizadoEn ?? null,
    };
  });
  const conductoresConfirmados = confirmaciones
    .filter((item) => item.estado === 'confirmada')
    .map(({ responsableId, nombre }) => ({ responsableId, nombre }));
  const agendaPorId = new Map(origen.agenda.map((item) => [item.itemId, item]));
  const conduccionHistorial = lista(origen.conduccionHistorial)
    .filter((item) => item?.itemId && item?.fechaCambio && typeof item?.hastaResponsableId === 'string')
    .slice(-80)
    .map((item) => ({
      itemId: item.itemId,
      titulo: agendaPorId.get(item.itemId)?.titulo ?? 'Decisión de agenda',
      desdeResponsableId: item.desdeResponsableId ?? null,
      desdeNombre: personas.get(item.desdeResponsableId)?.nombre ?? 'Sin conductor',
      hastaResponsableId: item.hastaResponsableId,
      hastaNombre: personas.get(item.hastaResponsableId)?.nombre ?? 'Responsable no disponible',
      fechaCambio: item.fechaCambio,
    }));

  return {
    eventoId: evento.id,
    estado: cancelacion ? 'cancelado' : acta ? 'cerrado' : 'programado',
    cerradaEn: acta?.cerradaEn ?? null,
    canceladaEn: cancelacion?.fecha ?? null,
    motivoCancelacion: cancelacion?.motivo ?? null,
    preparacion: evaluarPreparacionComite(data, evento.id),
    reconvocadaComo: sucesora ? {
      eventoId: sucesora.id, fecha: sucesora.fecha, horaInicio: sucesora.horaInicio, horaFin: sucesora.horaFin,
    } : null,
    reconvocadaDe: predecesora ? {
      eventoId: predecesora.id, fecha: predecesora.fecha, canceladaEn: predecesora.origenComite?.cancelacion?.fecha ?? null,
    } : null,
    participantes,
    confirmaciones,
    confirmadas: confirmaciones.filter((item) => item.estado === 'confirmada').length,
    conductoresConfirmados,
    conduccionHistorial,
    ultimaReasignacion: conduccionHistorial.at(-1) ?? null,
    reprogramaciones,
    ultimaReprogramacion: reprogramaciones.at(-1) ?? null,
    logisticaHistorial,
    ultimaLogistica: logisticaHistorial.at(-1) ?? null,
    agenda: origen.agenda.map((item, indice) => {
      const resolucion = resoluciones.get(item.itemId) ?? null;
      const proyecto = proyectos.get(item.proyectoId);
      const conductor = personas.get(item.responsableId);
      const responsableAcuerdo = personas.get(resolucion?.responsableId);
      return {
        indice: indice + 1,
        itemId: item.itemId,
        prioridad: item.prioridad,
        titulo: item.titulo,
        decision: item.decision,
        proyectoCodigo: proyecto?.codigo ?? null,
        conductorId: item.responsableId ?? null,
        conductorNombre: conductor?.nombre ?? null,
        conductorEstado: respuestaPorPersona.get(item.responsableId)?.estado ?? 'pendiente',
        resolucion: resolucion ? {
          estado: resolucion.estado,
          estadoLabel: ESTADO_RESOLUCION_LABEL[resolucion.estado] ?? 'Registrada',
          acuerdo: resolucion.acuerdo,
          responsableNombre: responsableAcuerdo?.nombre ?? null,
          seguimientoFecha: resolucion.seguimientoFecha ?? null,
        } : null,
      };
    }),
  };
}
