// Redacción del snapshot de solo lectura. Lógica pura que usa el Worker de
// servicios/web/ para la versión recortada que ve el equipo. El Gantt solo lee fases/macros/micros/entregables +
// responsables; el resto no debe salir a un sitio público.
//
// Regla: LISTA BLANCA. Solo sale lo que aparece aquí; un campo nuevo del modelo
// queda fuera hasta que alguien lo agregue a propósito. Nunca salen: `fuente`
// (rutas y nombres de archivos de origen), `cronogramaImportaciones` (con su
// `preimage`, una copia del cronograma anterior), historiales, motivos,
// comentarios de revisión, esperas (nombres de terceros), presupuesto, notas,
// enlaces a Drive ni secretos de ajustes. (Los nombres de cliente SÍ se
// conservan por decisión del usuario.)

import { esOficial } from './cronograma-oficial.js';

const elegir = (obj, campos) => {
  const fuente = obj && typeof obj === 'object' ? obj : {};
  const limpio = {};
  for (const campo of campos) {
    if (fuente[campo] !== undefined) limpio[campo] = fuente[campo];
  }
  return limpio;
};

const lista = (valor) => (Array.isArray(valor) ? valor : []);

export const CAMPOS_PROYECTO = [
  'id', 'nombre', 'codigo', 'cliente', 'estado', 'condicionOperativa',
  'etapaEstudio', 'etapaPipeline', 'categoriaId', 'color', 'icono',
  'confianzaFin', 'deadline', 'tipoCronograma', 'tipoProyecto', 'responsableIds',
  // Frente interno (16 dic 2026): el equipo lo ve aparte, como trabajo del área.
  'naturaleza',
];
export const CAMPOS_ASIGNACION = ['responsableId', 'responsabilidad'];
export const CAMPOS_ETAPA = ['id', 'nombre', 'inicio', 'fin'];
export const CAMPOS_ENTREGABLE = [
  'id', 'nombre', 'fecha', 'estado', 'clase', 'macroId', 'microId',
  'responsableId', 'responsableIds', 'anticipacionDias', 'momento',
  // Lo que entregamos: la lista es trabajo, la ve el equipo; «por definir» no es una fecha real.
  'porDefinir', 'tipo', 'referencia',
];
export const CAMPOS_TRANSICION = ['de', 'a', 'fecha'];
export const CAMPOS_RONDA = ['n', 'enviadoEn', 'revisionDesde', 'resultado', 'plazoCorreccion', 'cerradaEn'];
export const CAMPOS_MACRO = [
  'id', 'proyectoId', 'etapaId', 'nombre', 'inicio', 'fin', 'estado',
  'responsableId', 'responsableIds', 'predecesoraClave', 'momento',
  // Producto de una iniciativa de un frente interno: es trabajo del área.
  'producto',
];
export const CAMPOS_MICRO = [
  'id', 'proyectoId', 'macroId', 'nombre', 'fecha', 'dias', 'estado',
  'responsableId', 'responsableIds', 'predecesoraClave', 'momento',
];
// La línea base (plan aprobado) es cronograma: fechas y nombres, como el Gantt.
export const CAMPOS_LINEA_BASE = ['version', 'capturadaEn', 'inicio', 'fin', 'fechaFinal'];
export const CAMPOS_ITEM_LINEA_BASE = ['kind', 'id', 'nombre', 'inicio', 'fin', 'oficial'];
export const CAMPOS_RESPONSABLE = ['id', 'nombre', 'iniciales', 'grupoId', 'estado'];
export const CAMPOS_GRUPO = ['id', 'nombre'];
export const CAMPOS_FERIADO = ['fecha', 'nombre'];
export const CAMPOS_CATEGORIA = ['id', 'nombre', 'color'];
export const CAMPOS_ESTADO_PROYECTO = ['id', 'nombre', 'color'];

// Oficial o interno se decide con campos que no se publican (importSource,
// importaciones, línea base): se publica ya resuelto, como booleano.
const conOficial = (limpio, item, contexto) => ({ ...limpio, oficial: esOficial(item, contexto) });

const redactarLineaBase = (base) => {
  if (!base || typeof base !== 'object' || !Array.isArray(base.items)) return undefined;
  return { ...elegir(base, CAMPOS_LINEA_BASE), items: base.items.map((i) => elegir(i, CAMPOS_ITEM_LINEA_BASE)) };
};

const redactarEntregable = (proyecto) => (e) => {
  const limpio = conOficial(elegir(e, CAMPOS_ENTREGABLE), e, { proyecto, kind: 'entregable' });
  if (Array.isArray(e?.transiciones)) limpio.transiciones = e.transiciones.map((t) => elegir(t, CAMPOS_TRANSICION));
  if (Array.isArray(e?.rondas)) limpio.rondas = e.rondas.map((r) => elegir(r, CAMPOS_RONDA));
  return limpio;
};

const redactarProyecto = (p) => {
  const limpio = {
    ...elegir(p, CAMPOS_PROYECTO),
    asignaciones: lista(p?.asignaciones).map((a) => elegir(a, CAMPOS_ASIGNACION)),
    etapas: lista(p?.etapas).map((e) => elegir(e, CAMPOS_ETAPA)),
    entregables: lista(p?.entregables).map(redactarEntregable(p)),
  };
  const lineaBase = redactarLineaBase(p?.cronogramaBaseline);
  if (lineaBase) limpio.cronogramaBaseline = lineaBase;
  return limpio;
};

export function redactarSnapshot(data = {}) {
  const catalogos = data.catalogos && typeof data.catalogos === 'object'
    ? {
      categorias: lista(data.catalogos.categorias).map((c) => elegir(c, CAMPOS_CATEGORIA)),
      estadosProyecto: lista(data.catalogos.estadosProyecto).map((c) => elegir(c, CAMPOS_ESTADO_PROYECTO)),
    }
    : undefined;
  const proyectosPorId = new Map(lista(data.proyectos).map((p) => [p.id, p]));
  const actividad = (campos, kind) => (item) => conOficial(
    elegir(item, campos), item, { proyecto: proyectosPorId.get(item?.proyectoId) ?? null, kind },
  );
  return {
    version: data.version,
    proyectos: lista(data.proyectos).map(redactarProyecto),
    macros: lista(data.macros).map(actividad(CAMPOS_MACRO, 'macro')),
    micros: lista(data.micros).map(actividad(CAMPOS_MICRO, 'micro')),
    responsables: lista(data.responsables).map((r) => elegir(r, CAMPOS_RESPONSABLE)),
    gruposEquipo: lista(data.gruposEquipo).map((g) => elegir(g, CAMPOS_GRUPO)),
    feriados: lista(data.feriados).map((f) => elegir(f, CAMPOS_FERIADO)),
    catalogos,
    // Se descartan por completo: bitacora, eventos, oportunidades, lecciones,
    // ajustes, disponibilidades, cierresDia, reportesDia, tareasFijas.
  };
}
