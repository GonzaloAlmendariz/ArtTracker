// «Revisar lo acordado»: las propuestas de toda la reunión, listas para
// mostrarse, y lo que se crea en el plan con las que el dueño marque.
import { addDays } from './domain.js';
import * as mut from './mutators.js';
import { propuestasDeAcuerdos } from './reuniones.js';

// Sin fecha dicha, la propuesta se fija desde hoy: una micro de un día o una
// macro de una semana. Queda escrito en la fila para que no pase inadvertido.
const DIAS_MACRO_SIN_FECHA = 6;

function faseDeLaFecha(proyecto, fecha) {
  const etapas = proyecto?.etapas ?? [];
  return etapas.find((etapa) => etapa.inicio <= fecha && fecha <= etapa.fin)
    ?? etapas.find((etapa) => fecha < etapa.inicio)
    ?? etapas[etapas.length - 1]
    ?? null;
}

export function propuestasDeLaReunion(data, notas, hoy) {
  return notas.flatMap((nota) => {
    const proyecto = (data.proyectos ?? []).find((item) => item.id === nota.proyectoId);
    return propuestasDeAcuerdos(nota.texto, data, hoy).map((propuesta) => {
      const sinFecha = !propuesta.fin;
      const inicio = propuesta.inicio ?? hoy;
      const fin = propuesta.fin ?? (propuesta.tipo === 'micro' ? hoy : addDays(hoy, DIAS_MACRO_SIN_FECHA));
      return {
        ...propuesta,
        id: `${nota.proyectoId}:${propuesta.linea}`,
        proyectoId: nota.proyectoId,
        proyectoNombre: proyecto?.nombre ?? '',
        inicio,
        fin,
        sinFecha,
        etapaId: propuesta.etapaId ?? faseDeLaFecha(proyecto, fin)?.id ?? null,
      };
    });
  });
}

// Lo que se crea en el plan, en el mismo cambio que registra la reunión.
export function crearLoAcordado(propuestas) {
  return propuestas.map((propuesta) => {
    // El esfuerzo elegido (1 a 10) va a quien la hará; sin responsable, a la
    // actividad. Sin elegir, la actividad pesa 5 como siempre.
    const esfuerzo = propuesta.esfuerzo ?? null;
    const conEsfuerzo = esfuerzo === null ? {}
      : propuesta.responsableId
        ? { esfuerzoPorResponsable: { [propuesta.responsableId]: esfuerzo } }
        : { esfuerzo };
    return propuesta.tipo === 'micro'
      ? mut.addMicro({
        proyectoId: propuesta.proyectoId, macroId: propuesta.macroId, nombre: propuesta.nombre,
        fecha: propuesta.fin, dias: 1, responsableId: propuesta.responsableId, ...conEsfuerzo,
      })
      : mut.addMacro({
        proyectoId: propuesta.proyectoId, etapaId: propuesta.etapaId, nombre: propuesta.nombre,
        inicio: propuesta.inicio, fin: propuesta.fin, responsableId: propuesta.responsableId, ...conEsfuerzo,
      });
  });
}

