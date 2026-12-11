// Cartera de prueba 100 % ficticia: proyectos, clientes, personas y textos
// inventados. Sustituye al antiguo dataset de referencia, que contenía datos
// reales y no debe volver al repositorio ni al bundle. Solo la usan las
// pruebas (`*.test.js`); el código de la aplicación nunca la importa.
//
// Forma: la de un dataset version 3 recién importado de cronogramas
// (responsables con rol sin definir, sin micros, eventos ni oportunidades).

const PERSONAS = [
  ['r-fic-ana', 'Ana Ficticia', 'AF'],
  ['r-fic-bruno', 'Bruno Ejemplo', 'BE'],
  ['r-fic-carla', 'Carla Muestra', 'CM'],
  ['r-fic-dario', 'Darío Prueba', 'DP'],
  ['r-fic-elena', 'Elena Modelo', 'EM'],
  ['r-fic-fabio', 'Fabio Demo', 'FD'],
  ['r-fic-gina', 'Gina Supuesta', 'GS'],
  ['r-fic-hugo', 'Hugo Inventado', 'HI'],
];

const ETAPAS = [
  ['planificacion', 'Planificación'],
  ['diseno', 'Diseño de instrumentos'],
  ['campo', 'Trabajo de campo'],
  ['procesamiento', 'Procesamiento y análisis'],
  ['informe', 'Elaboración de informes'],
];

// [codigo, nombre, cliente, estado, etapaPipeline, categoriaId, color, icono,
//  asignaciones [[persona, responsabilidad]], etapas [[clave, inicio, fin]],
//  macros [[etapa, nombre, inicio, fin]], entregables [[nombre, índiceMacro]]]
const PROYECTOS = [
  ['02_2026', 'Estudio Alfa — Línea de base', 'Cliente Alfa', 'planificado', 'diseno', 'c-linea-base', '#0E7490', 'ChartSpline',
    [['r-fic-ana', 'coordina'], ['r-fic-bruno', 'ejecuta']],
    [['planificacion', '2025-10-20', '2025-11-14'], ['diseno', '2025-11-17', '2026-01-30'], ['campo', '2026-02-02', '2026-03-20'],
      ['procesamiento', '2026-03-23', '2026-04-10'], ['informe', '2026-04-13', '2026-05-18']],
    [['planificacion', '1.1 Revisión técnica del contrato', '2025-10-20', '2025-10-24'],
      ['planificacion', '1.2 Plan de trabajo', '2025-10-27', '2025-11-14'],
      ['diseno', '2.1 Diseño de cuestionario', '2025-11-17', '2026-01-30'],
      ['campo', '3.1 Levantamiento de encuestas', '2026-02-02', '2026-03-20'],
      ['procesamiento', '4.1 Consistencia de base', '2026-03-23', '2026-04-10'],
      ['informe', '5.1 Informe final', '2026-04-13', '2026-05-18']],
    [['Plan de trabajo validado', 1], ['Informe final', 5]]],
  ['03_2026', 'Estudio Beta — Acreditación', 'Cliente Beta', 'activo', 'campo', 'c-acreditacion', '#4D7C0F', 'GraduationCap',
    [['r-fic-carla', 'coordina'], ['r-fic-dario', 'ejecuta']],
    [['planificacion', '2026-04-06', '2026-04-24'], ['campo', '2026-04-27', '2026-06-26'], ['procesamiento', '2026-06-29', '2026-07-24'],
      ['informe', '2026-07-06', '2026-07-31']],
    [['planificacion', 'Reunión de arranque', '2026-04-06', '2026-04-10'],
      ['campo', 'Aplicación de encuestas', '2026-04-27', '2026-06-26'],
      ['procesamiento', 'Análisis de la información', '2026-06-30', '2026-07-24'],
      ['informe', 'Elaboración de informe', '2026-07-06', '2026-07-31'],
      ['informe', 'Envío de informes en versión PPT', '2026-07-31', '2026-07-31']],
    [['Informe en versión PPT', 4]]],
  ['04_2026', 'Estudio Gamma — Acreditación', 'Cliente Gamma', 'activo', 'procesamiento', 'c-acreditacion', '#B45309', 'Building2',
    [['r-fic-carla', 'coordina'], ['r-fic-elena', 'ejecuta']],
    [['planificacion', '2026-03-02', '2026-04-17'], ['campo', '2026-04-20', '2026-07-19'], ['procesamiento', '2026-07-20', '2026-08-30']],
    [['planificacion', 'Plan de trabajo', '2026-03-02', '2026-04-17'],
      ['campo', 'Docentes - convocatoria', '2026-06-29', '2026-07-12'],
      ['campo', 'Docentes - taller', '2026-07-13', '2026-07-19'],
      ['procesamiento', 'Docentes - informe', '2026-07-20', '2026-08-09'],
      ['procesamiento', 'Informe consolidado', '2026-08-10', '2026-08-30']],
    [['Informe consolidado', 4]]],
  ['05_2026', 'Estudio Delta — Grupos focales', 'Cliente Delta', 'planificado', 'diseno', 'c-cualitativo', '#7C3AED', 'MessagesSquare',
    [['r-fic-fabio', 'coordina']],
    [['diseno', '2026-05-04', '2026-05-22'], ['campo', '2026-05-25', '2026-06-05'], ['informe', '2026-06-08', '2026-06-23']],
    [['diseno', 'Guía de indagación', '2026-05-04', '2026-05-22'],
      ['campo', 'Grupos focales', '2026-05-25', '2026-06-05'],
      ['informe', 'Informe de hallazgos', '2026-06-08', '2026-06-23']],
    [['Informe de hallazgos', 2]]],
  ['06_2026', 'Estudio Épsilon — Encuesta de opinión', 'Cliente Épsilon', 'planificado', 'diseno', 'c-encuesta', '#BE123C', 'Vote',
    [],
    [['diseno', '2026-03-02', '2026-03-27'], ['campo', '2026-03-30', '2026-04-24'], ['informe', '2026-04-27', '2026-05-18']],
    [['diseno', 'Cuestionario', '2026-03-02', '2026-03-27'],
      ['campo', 'Encuestas telefónicas', '2026-03-30', '2026-04-24'],
      ['informe', 'Reporte de resultados', '2026-04-27', '2026-05-18']],
    []],
  ['07_2026', 'Estudio Zeta — Evaluación', 'Cliente Zeta', 'activo', 'campo', 'c-encuesta', '#0F766E', 'ClipboardList',
    [['r-fic-ana', 'coordina'], ['r-fic-gina', 'ejecuta']],
    [['diseno', '2026-04-13', '2026-05-15'], ['campo', '2026-05-18', '2026-06-26'], ['procesamiento', '2026-06-29', '2026-07-20']],
    [['diseno', '2.1 Diseño muestral', '2026-04-13', '2026-05-15'],
      ['campo', '3.1 Recolección en campo', '2026-05-18', '2026-06-26'],
      ['procesamiento', '4.1 Mapeo y diccionario de variables', '2026-06-29', '2026-07-10'],
      ['procesamiento', '4.2 Limpieza y validación de la base de datos', '2026-06-29', '2026-07-10'],
      ['procesamiento', '4.3 Codificación de respuestas abiertas', '2026-07-13', '2026-07-17'],
      ['procesamiento', '4.4 Reportes de consistencia y libro de códigos', '2026-07-13', '2026-07-20']],
    [['Libro de códigos', 5]]],
  ['09_2026', 'Estudio Eta — Encuesta en aulas', 'Cliente Eta', 'planificado', 'diseno', 'c-encuesta', '#86198F', 'ShieldCheck',
    [],
    [['diseno', '2026-07-06', '2026-08-31'], ['campo', '2026-09-01', '2026-10-30'], ['informe', '2026-11-02', '2026-12-20']],
    [['diseno', 'Revisión del instrumento', '2026-07-06', '2026-07-10'],
      ['diseno', 'Aprobación de instrumento', '2026-07-20', '2026-07-24'],
      ['diseno', 'Diseño en plataforma de encuestas', '2026-08-03', '2026-08-21'],
      ['campo', 'Aplicación en aulas', '2026-09-01', '2026-10-30'],
      ['informe', 'Informe final', '2026-11-02', '2026-12-20']],
    [['Informe final', 4]]],
  ['10_2026', 'Estudio Theta — Diagnóstico mixto', 'Cliente Theta', 'planificado', 'diseno', 'c-cualitativo', '#9333EA', 'Palette',
    [['r-fic-hugo', 'coordina']],
    [['diseno', '2026-07-13', '2026-08-07'], ['campo', '2026-08-10', '2026-09-11'], ['informe', '2026-09-14', '2026-10-09']],
    [['diseno', 'Entrega de matriz de preguntas', '2026-07-13', '2026-07-13'],
      ['diseno', 'Diseño de instrumentos cuantitativos', '2026-07-13', '2026-07-16'],
      ['diseno', 'Levantamiento de observaciones de instrumentos', '2026-07-20', '2026-08-04'],
      ['campo', 'Control de calidad de datos', '2026-08-10', '2026-09-11'],
      ['informe', 'Informe de diagnóstico', '2026-09-14', '2026-10-09']],
    [['Informe de diagnóstico', 4]]],
  ['11_2026', 'Estudio Iota — Monitoreo', 'Cliente Iota', 'activo', 'diseno', 'c-encuesta', '#1D4ED8', 'Activity',
    [['r-fic-bruno', 'coordina'], ['r-fic-dario', 'ejecuta']],
    [['campo', '2026-06-01', '2026-07-03'], ['procesamiento', '2026-07-06', '2026-07-24']],
    [['campo', 'Encuestas presenciales', '2026-06-01', '2026-07-03'],
      ['procesamiento', 'Base limpia (consistencia y validez)', '2026-07-15', '2026-07-15'],
      ['procesamiento', 'Datos recodificados + Reporte descriptivo + script R', '2026-07-24', '2026-07-24']],
    [['Reporte descriptivo', 2]]],
];

const slug = (codigo) => `p-fic-${codigo.replace('_', '-')}`;

function construir() {
  const proyectos = [];
  const macros = [];
  for (const [codigo, nombre, cliente, estado, etapaPipeline, categoriaId, color, icono,
    asignaciones, etapas, actividades, entregables] of PROYECTOS) {
    const id = slug(codigo);
    const etapaId = (clave) => `${id}-e-${clave}`;
    const macrosProyecto = actividades.map(([etapa, nombreMacro, inicio, fin], i) => ({
      id: `${id}-m-${String(i + 1).padStart(2, '0')}`,
      proyectoId: id,
      etapaId: etapaId(etapa),
      nombre: nombreMacro,
      inicio,
      fin,
      responsableId: null,
      estado: 'pendiente',
    }));
    macros.push(...macrosProyecto);
    const deadline = etapas.at(-1)[2];
    proyectos.push({
      id, nombre, codigo, cliente, estado, etapaPipeline, categoriaId, color, icono,
      confianzaFin: 'confirmada',
      driveUrl: '',
      cronogramaUrl: '',
      deadline,
      propuestaTipo: 'otro',
      propuesta: '',
      responsableIds: asignaciones.map(([persona]) => persona),
      asignaciones: asignaciones.map(([responsableId, responsabilidad]) => ({ responsableId, responsabilidad })),
      etapas: etapas.map(([clave, inicio, fin]) => ({
        id: etapaId(clave),
        nombre: ETAPAS.find(([k]) => k === clave)[1],
        inicio,
        fin,
        fuenteInferida: false,
      })),
      insumos: [],
      entregables: entregables.map(([nombreEntregable, indice], i) => ({
        id: `${id}-d-${i + 1}`,
        nombre: nombreEntregable,
        fecha: macrosProyecto[indice].fin,
        estado: 'pendiente',
        macroId: macrosProyecto[indice].id,
      })),
      riesgos: [],
      controles: [],
      controlHistorial: [],
      desempeno: {},
      estadoFuente: null,
      etapaFuente: null,
    });
  }
  return {
    version: 3,
    responsables: PERSONAS.map(([id, nombre, iniciales]) => ({ id, nombre, rol: 'sin_definir', iniciales })),
    proyectos,
    macros,
    micros: [],
    bitacora: [{
      id: 'b-fic-2026-06-26',
      proyectoId: slug('11_2026'),
      tipo: 'decision',
      fecha: '2026-06-26',
      autorId: 'r-fic-bruno',
      texto: 'Se amplió la muestra con nuevas cuotas por zona: Zona Norte 100 encuestas; Zona Sur 80 encuestas.',
    }, {
      id: 'b-fic-2026-07-03',
      proyectoId: slug('11_2026'),
      tipo: 'avance',
      fecha: '2026-07-03',
      autorId: 'r-fic-dario',
      texto: 'Cierre de campo con la cuota completa.',
    }],
    eventos: [],
    oportunidades: [],
  };
}

const CARTERA = Object.freeze(construir());

// Copia nueva en cada llamada: las pruebas pueden mutarla sin afectarse entre sí.
export function carteraFicticia() {
  return structuredClone(CARTERA);
}
