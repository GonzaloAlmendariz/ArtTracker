// «Revisar lo acordado»: las propuestas de toda la reunión, listas para
// mostrarse, y lo que se crea en el plan con las que el dueño marque.
import { addDays } from './domain.js';
import * as mut from './mutators.js';
import { nombreComparable, propuestasDeAcuerdos } from './reuniones.js';
import { fechaParaNuevaMicro } from './sugerencias-plan.js';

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

// Lo que se acuerda en una reunión suele ser un paso dentro del trabajo que ya
// está en marcha: si una macro sin terminar cubre ese día, la propuesta va como
// micro dentro de ella. Si ninguna la cubre, es trabajo nuevo y va como macro.
function macroEnCurso(data, proyectoId, dia) {
  return (data.macros ?? []).find((macro) => macro.proyectoId === proyectoId
    && macro.estado !== 'hecha' && macro.inicio && macro.fin
    && macro.inicio <= dia && dia <= macro.fin) ?? null;
}

// `fecha`: el día de la reunión; ancla «esta semana» a su viernes.
export function propuestasDeLaReunion(data, notas, hoy, fecha = hoy) {
  const vistos = new Set();
  return notas.flatMap((nota) => {
    const proyecto = (data.proyectos ?? []).find((item) => item.id === nota.proyectoId);
    // Lo que ya está en el plan del proyecto (por ejemplo, un pendiente que se
    // arrastró de la reunión anterior y ya se agregó entonces) no se repite.
    const enElPlan = new Set([...(data.macros ?? []), ...(data.micros ?? [])]
      .filter((item) => item.proyectoId === nota.proyectoId)
      .map((item) => nombreComparable(item.nombre)));
    return propuestasDeAcuerdos(nota.texto, data, hoy, { fechaNota: nota.fecha ?? fecha ?? hoy }).flatMap((propuesta) => {
      const clave = `${nota.proyectoId}:${nombreComparable(propuesta.nombre)}`;
      if (enElPlan.has(nombreComparable(propuesta.nombre)) || vistos.has(clave)) return [];
      vistos.add(clave);
      const sinFecha = !propuesta.fin;
      const enCurso = propuesta.tipo === 'macro'
        ? macroEnCurso(data, nota.proyectoId, propuesta.fin ?? hoy)
        : null;
      const base = {
        ...propuesta,
        id: `${nota.proyectoId}:${propuesta.linea}`,
        proyectoId: nota.proyectoId,
        proyectoNombre: proyecto?.nombre ?? '',
        sinFecha,
      };
      if (enCurso || propuesta.tipo === 'micro') {
        const destino = enCurso ?? (data.macros ?? []).find((item) => item.id === propuesta.macroId);
        // Sin fecha dicha, el mismo día que propondría «+ Micro» en esa macro.
        const dia = propuesta.fin
          ?? fechaParaNuevaMicro(destino, (data.micros ?? []).filter((item) => item.macroId === destino?.id))
          ?? hoy;
        return [{
          ...base,
          tipo: 'micro',
          macroId: destino?.id ?? propuesta.macroId,
          etapaId: destino?.etapaId ?? propuesta.etapaId ?? null,
          inicio: dia,
          fin: dia,
          dias: 1,
          faltan: propuesta.faltan.filter((falta) => falta !== 'fase'),
        }];
      }
      const inicio = propuesta.inicio ?? hoy;
      const fin = propuesta.fin ?? addDays(hoy, DIAS_MACRO_SIN_FECHA);
      return [{
        ...base,
        inicio,
        fin,
        etapaId: propuesta.etapaId ?? faseDeLaFecha(proyecto, fin)?.id ?? null,
      }];
    });
  });
}

// Lo que se crea en el plan, en el mismo cambio que registra la reunión.
// `entradas`: la nota recién registrada de cada proyecto (proyectoId → entrada);
// con ella, cada actividad guarda de qué reunión y de qué línea salió.
export function crearLoAcordado(propuestas, entradas = new Map()) {
  return propuestas.map((propuesta) => {
    // El esfuerzo elegido (1 a 10) va a quien la hará; sin responsable, a la
    // actividad. Sin elegir, la actividad pesa 5 como siempre.
    const esfuerzo = propuesta.esfuerzo ?? null;
    const conEsfuerzo = esfuerzo === null ? {}
      : propuesta.responsableId
        ? { esfuerzoPorResponsable: { [propuesta.responsableId]: esfuerzo } }
        : { esfuerzo };
    const entrada = entradas.get(propuesta.proyectoId);
    const origen = entrada
      ? { origen: { reunionId: entrada.reunionId ?? null, entradaId: entrada.id, linea: propuesta.linea } }
      : {};
    return propuesta.tipo === 'micro'
      ? mut.addMicro({
        proyectoId: propuesta.proyectoId, macroId: propuesta.macroId, nombre: propuesta.nombre,
        fecha: propuesta.fin, dias: 1, responsableId: propuesta.responsableId, ...conEsfuerzo, ...origen,
      })
      : mut.addMacro({
        proyectoId: propuesta.proyectoId, etapaId: propuesta.etapaId, nombre: propuesta.nombre,
        inicio: propuesta.inicio, fin: propuesta.fin, responsableId: propuesta.responsableId, ...conEsfuerzo, ...origen,
      });
  });
}

// Registrar la reunión y crear lo acordado en una sola transición: las notas
// nuevas se leen del resultado del registro, así cada actividad sabe de dónde
// salió.
export function registrarConLoAcordado(registro, propuestas) {
  return (d) => {
    const registrado = registro(d);
    const previas = new Set((d.bitacora ?? []).map((entrada) => entrada.id));
    const entradas = new Map((registrado.bitacora ?? [])
      .filter((entrada) => !previas.has(entrada.id))
      .map((entrada) => [entrada.proyectoId, entrada]));
    return crearLoAcordado(propuestas, entradas).reduce((acc, crear) => crear(acc), registrado);
  };
}
