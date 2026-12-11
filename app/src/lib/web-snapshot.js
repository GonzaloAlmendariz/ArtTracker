// Redacción del snapshot para el visor web público. Lógica pura reutilizada por
// el script CLI (scripts/publicar-web.mjs) y por el botón "Actualizar
// publicación" de la app. El Gantt solo lee fases/macros/micros/entregables +
// responsables; el resto no debe salir a un sitio público.
//
// Regla: LISTA BLANCA. Solo sale lo que aparece aquí; un campo nuevo del modelo
// queda fuera hasta que alguien lo agregue a propósito. Nunca salen: `fuente`
// (rutas y nombres de archivos de origen), `cronogramaImportaciones` (con su
// `preimage`, una copia del cronograma anterior), historiales, motivos,
// comentarios de revisión, esperas (nombres de terceros), presupuesto, notas,
// enlaces a Drive ni secretos de ajustes. (Los nombres de cliente SÍ se
// conservan por decisión del usuario.)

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
];
export const CAMPOS_ASIGNACION = ['responsableId', 'responsabilidad'];
export const CAMPOS_ETAPA = ['id', 'nombre', 'inicio', 'fin'];
export const CAMPOS_ENTREGABLE = [
  'id', 'nombre', 'fecha', 'estado', 'clase', 'macroId', 'microId',
  'responsableId', 'responsableIds',
];
export const CAMPOS_TRANSICION = ['de', 'a', 'fecha'];
export const CAMPOS_RONDA = ['n', 'enviadoEn', 'revisionDesde', 'resultado', 'plazoCorreccion', 'cerradaEn'];
export const CAMPOS_MACRO = [
  'id', 'proyectoId', 'etapaId', 'nombre', 'inicio', 'fin', 'estado',
  'responsableId', 'responsableIds', 'predecesoraClave',
];
export const CAMPOS_MICRO = [
  'id', 'proyectoId', 'macroId', 'nombre', 'fecha', 'dias', 'estado',
  'responsableId', 'responsableIds', 'predecesoraClave',
];
export const CAMPOS_RESPONSABLE = ['id', 'nombre', 'iniciales', 'grupoId', 'estado'];
export const CAMPOS_GRUPO = ['id', 'nombre'];
export const CAMPOS_FERIADO = ['fecha', 'nombre'];
export const CAMPOS_CATEGORIA = ['id', 'nombre', 'color'];
export const CAMPOS_ESTADO_PROYECTO = ['id', 'nombre', 'color'];

const redactarEntregable = (e) => {
  const limpio = elegir(e, CAMPOS_ENTREGABLE);
  if (Array.isArray(e?.transiciones)) limpio.transiciones = e.transiciones.map((t) => elegir(t, CAMPOS_TRANSICION));
  if (Array.isArray(e?.rondas)) limpio.rondas = e.rondas.map((r) => elegir(r, CAMPOS_RONDA));
  return limpio;
};

const redactarProyecto = (p) => ({
  ...elegir(p, CAMPOS_PROYECTO),
  asignaciones: lista(p?.asignaciones).map((a) => elegir(a, CAMPOS_ASIGNACION)),
  etapas: lista(p?.etapas).map((e) => elegir(e, CAMPOS_ETAPA)),
  entregables: lista(p?.entregables).map(redactarEntregable),
});

export function redactarSnapshot(data = {}) {
  const catalogos = data.catalogos && typeof data.catalogos === 'object'
    ? {
      categorias: lista(data.catalogos.categorias).map((c) => elegir(c, CAMPOS_CATEGORIA)),
      estadosProyecto: lista(data.catalogos.estadosProyecto).map((c) => elegir(c, CAMPOS_ESTADO_PROYECTO)),
    }
    : undefined;
  return {
    version: data.version,
    proyectos: lista(data.proyectos).map(redactarProyecto),
    macros: lista(data.macros).map((m) => elegir(m, CAMPOS_MACRO)),
    micros: lista(data.micros).map((m) => elegir(m, CAMPOS_MICRO)),
    responsables: lista(data.responsables).map((r) => elegir(r, CAMPOS_RESPONSABLE)),
    gruposEquipo: lista(data.gruposEquipo).map((g) => elegir(g, CAMPOS_GRUPO)),
    feriados: lista(data.feriados).map((f) => elegir(f, CAMPOS_FERIADO)),
    catalogos,
    // Se descartan por completo: bitacora, eventos, oportunidades, lecciones,
    // ajustes, disponibilidades, cierresDia, reportesDia, tareasFijas.
  };
}
