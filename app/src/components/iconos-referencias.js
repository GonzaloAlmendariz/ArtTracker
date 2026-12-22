// Qué icono lleva cada sugerencia del editor de notas. Antes cada fila repetía
// la tecla que abrió el menú («/», «@»): no decía nada y, al ser una letra,
// caía según la fuente y se veía chueca (dueño, 22 dic).
import {
  IconAcuerdo, IconAprobado, IconAprobar, IconAyuda, IconCalendario, IconCartera, IconDatos, IconDependencia,
  IconEditar, IconEnCurso, IconEntregable, IconEnviar, IconEstadoEspera, IconEstadoPendiente, IconEstadoVencido,
  IconEvaluar, IconHecha, IconHora, IconMarca, IconMostrar, IconNovedadComentario, IconNovedadMencion,
  IconNovedadPregunta, IconNovedadPropuesta, IconParticipantes, IconPasoBorrador, IconResponder, IconSecCoordinacion,
  IconSecDecisiones, IconSecEtapa, IconSecFunciones, IconSecIndicadores, IconSecPlan, IconSecReuniones,
  IconSecTuEspacio, IconSeleccionar,
} from '../lib/icons.js';
import { leerCierre } from '../lib/bitacora-format.js';

const POR_TIPO = {
  estado: IconSecIndicadores, decision: IconSecDecisiones, acuerdo: IconAcuerdo, pendiente: IconSeleccionar,
  enviado: IconEnviar, reunion: IconSecReuniones, coordinacion: IconSecCoordinacion, dependencia: IconDependencia,
  rol: IconSecFunciones, hito: IconSecEtapa, tema: IconNovedadComentario,
};
const POR_VERBO = {
  preparar: IconPasoBorrador, codificar: IconMarca, procesar: IconDatos, proponer: IconNovedadPropuesta,
  preguntar: IconNovedadPregunta, mencionar: IconNovedadMencion, aclarar: IconAyuda, confirmar: IconAprobado,
  aprobar: IconAprobar, responder: IconResponder,
};
// Los verbos que agrega cada quien toman el icono de su grupo.
const POR_GRUPO = {
  iniciar: IconPasoBorrador, revisar: IconMostrar, cerrar: IconHecha, coordinar: IconSecCoordinacion,
  hacer: IconSecTuEspacio, enviar: IconEnviar, evaluar: IconEvaluar, conversar: IconNovedadComentario,
  esperar: IconEstadoEspera,
};
const POR_CIERRE = {
  listo: IconHecha, verificado: IconAprobado, 'en-curso': IconEnCurso, esperando: IconEstadoEspera, bloqueado: IconEstadoVencido,
};
const POR_CLASE = {
  fecha: IconCalendario, plazo: IconHora, entregable: IconEntregable, macro: IconCartera, micro: IconSecPlan,
  'editar-verbos': IconEditar,
};

export function iconoDeReferencia({ clase, valor, grupoAccion } = {}) {
  if (clase === 'seccion' || clase === 'bloque') return POR_TIPO[valor] ?? IconSecPlan;
  if (clase === 'accion') return POR_VERBO[valor] ?? POR_GRUPO[grupoAccion] ?? IconSecTuEspacio;
  if (clase === 'estado') return POR_CIERRE[leerCierre(valor)?.valor] ?? IconHecha;
  if (clase === 'responsable') return valor === 'equipo' ? IconParticipantes : IconEstadoPendiente;
  return POR_CLASE[clase] ?? IconSecPlan;
}
