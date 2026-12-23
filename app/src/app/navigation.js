// Contrato puro de arquitectura de información. Este archivo no depende de
// React ni de iconos para que rutas, labels y aliases puedan validarse con Node.

function freezeList(values = []) {
  return Object.freeze([...values]);
}

function section(id, label, pathTemplate, options = {}) {
  return Object.freeze({
    kind: 'section',
    id,
    label,
    pathTemplate,
    requiresProjectId: pathTemplate.includes(':projectId'),
    aliases: freezeList(options.aliases),
    legacyPaths: freezeList(options.legacyPaths),
    legacySectionIds: freezeList(options.legacySectionIds),
  });
}

function group(id, label, items) {
  return Object.freeze({
    kind: 'group',
    id,
    label,
    items: freezeList(items),
  });
}

function module(id, label, basePath, defaultSectionId, items, aliases = []) {
  return Object.freeze({
    kind: 'module',
    id,
    label,
    basePath,
    defaultSectionId,
    aliases: freezeList(aliases),
    items: freezeList(items),
  });
}

// Inicio (núcleo simple, dic 2026): la app abre en Hoy, lo que hay que
// atender en el día. Antes (U18) abría en Vista general.
const panorama = module('panorama', 'Hoy', '/panorama', 'hoy', [
  // «Hoy › Hoy» confundía (dueño, 12 dic): el lugar es Hoy y su primera
  // pestaña dice qué muestra.
  section('hoy', 'Prioridades', '/panorama/hoy', {
    aliases: ['Hoy', 'Inicio', 'Mi día', 'Qué atiendo hoy', 'Bandeja', 'Pendientes de hoy'],
    legacyPaths: ['/', '/hoy', '/inicio'],
  }),
  section('vista-general', 'Todos los proyectos', '/panorama/vista-general', {
    aliases: ['Vista general', 'Resumen', 'Resumen ejecutivo', 'Salud de cartera', 'Proyectos por etapa', 'Cartera'],
    legacyPaths: [
      '/panorama/resumen', '/puerto/resumen', '/cartera/resumen',
      '/puerto/pipeline', '/cartera/pipeline', '/cartera/etapas',
      '/cartera/proyectos-por-etapa',
    ],
  }),
  section('linea-tiempo', 'Cronograma', '/panorama/linea-tiempo', {
    aliases: ['Cronograma general', 'Fechas', 'Línea de tiempo', 'Cronograma maestro', 'Cartera en el tiempo', 'Todos los proyectos', 'Cartera', 'Puerto'],
    legacyPaths: [
      '/puerto', '/cartera', '/cartera/cronograma-maestro',
    ],
  }),
  section('resumen-operativo', 'Cómo van', '/panorama/resumen-operativo', {
    aliases: ['Resumen operativo', 'Cómo van mis proyectos', 'Resumen de proyectos', 'Resumen para reuniones', 'Brief', 'Estado de mis proyectos'],
    legacyPaths: ['/panorama/resumen-reuniones'],
  }),
  section('estado-semanal', 'Estado semanal', '/panorama/estado-semanal', {
    aliases: ['Estado de la semana', 'Reunión de estatus', 'Estatus semanal', 'Cómo va cada estudio'],
  }),
  section('coordinacion', 'Coordinación', '/panorama/coordinacion', {
    aliases: ['Tablero de coordinación', 'Quién hace qué', 'Dashboard'],
  }),
  section('cierre-dia', 'Cierre del día', '/panorama/cierre-dia', {
    aliases: ['Cómo va cada uno', 'Seguimiento diario', 'Checklist del día', 'Chequeo del día'],
  }),
  section('revisiones', 'Por revisar', '/panorama/revisiones', {
    aliases: ['Revisión de productos', 'Por revisar', 'Revisiones', 'Productos por revisar', 'Bandeja de revisión', 'Entregables en revisión'],
  }),
  section('esperas', 'Esperas', '/panorama/esperas', {
    aliases: ['Lo que espero de otros', 'Esperando respuesta', 'Respuestas pendientes', 'Pendientes del cliente'],
  }),
  section('estado-alertas', 'Alertas', '/panorama/estado-alertas', {
    aliases: ['Estado y alertas', 'Alertas', 'Atención', 'Centro de atención', 'Salud de cartera', 'Vencimientos', 'Bloqueos'],
    legacyPaths: ['/puerto/atencion', '/cartera/atencion', '/cartera/alertas', '/cartera/salud'],
  }),
  section('indicadores', 'Indicadores', '/panorama/indicadores', {
    aliases: ['Observatorio', 'KPI', 'Métricas', 'Oportunidades'],
    legacyPaths: [
      '/puerto/indicadores', '/cartera/indicadores',
      '/puerto/oportunidades', '/cartera/oportunidades',
    ],
  }),
], ['Panorama', 'Cartera', 'Puerto']);

const proyectos = module('proyectos', 'Proyectos', '/proyectos', 'ficha', [
  section('ficha', 'Resumen', '/proyectos/:projectId/ficha', {
    aliases: ['Ficha del proyecto', 'Ficha', 'Datos y alcance'],
    legacySectionIds: ['datos-alcance'],
  }),
  section('fase-estudio', 'Etapa del estudio', '/proyectos/:projectId/fase-estudio', {
    aliases: ['Fase del estudio', 'Etapas', 'Pipeline del proyecto'],
  }),
  section('roles', 'Funciones', '/proyectos/:projectId/roles', {
    aliases: ['Funciones del proyecto', 'Roles del proyecto', 'Equipo y funciones', 'Equipo y roles', 'Equipo del proyecto', 'Responsabilidades del proyecto'],
    legacySectionIds: ['equipo-roles'],
  }),
  section('plan-trabajo', 'Plan', '/proyectos/:projectId/plan-trabajo', {
    aliases: ['Plan de trabajo', 'Macros y micros', 'Actividades'],
    legacySectionIds: ['actividades'],
  }),
  section('cronograma', 'Gantt', '/proyectos/:projectId/cronograma', { aliases: ['Cronograma del proyecto'] }),
  section('insumos-entregables', 'Entregables', '/proyectos/:projectId/insumos-entregables', {
    aliases: ['Insumos y entregables', 'Insumos', 'Entregables'],
    legacySectionIds: ['insumos'],
  }),
  section('presupuesto', 'Presupuesto', '/proyectos/:projectId/presupuesto', {
    aliases: ['Costos', 'Ejecución presupuestaria', 'Horas planificadas y reales'],
  }),
  section('control-riesgos', 'Controles y riesgos', '/proyectos/:projectId/control-riesgos', {
    aliases: ['Control y riesgos', 'Control', 'Controles', 'Riesgos'],
    legacySectionIds: ['control'],
  }),
  section('cierre', 'Cierre', '/proyectos/:projectId/cierre', {
    aliases: ['Finalizar proyecto', 'Acta de cierre', 'Aprendizajes'],
    legacySectionIds: ['cierre-aprendizaje'],
  }),
]);

const equipo = module('equipo', 'Equipo', '/equipo', 'integrantes', [
  section('integrantes', 'Personas', '/equipo/integrantes', {
    aliases: ['Integrantes', 'Directorio', 'Grupos', 'Gestión del equipo'],
    legacyPaths: ['/equipo', '/equipo/directorio-grupos', '/equipo/gestion'],
  }),
  section('carga-actual', 'Carga', '/equipo/carga-actual', {
    aliases: ['Carga actual', 'Personas y tareas', 'Carga'],
    legacyPaths: ['/equipo/personas'],
  }),
  section('cobertura', 'Funciones', '/equipo/cobertura', {
    aliases: ['Cobertura', 'Funciones', 'Responsabilidades'],
    legacyPaths: ['/equipo/cobertura-roles', '/equipo/responsabilidades'],
  }),
  section('disponibilidad', 'Horarios', '/equipo/disponibilidad', {
    aliases: ['Disponibilidad', 'Horas disponibles', 'Ausencias', 'Capacidad semanal'],
  }),
  // Tanda 6 del plan del equipo: el espacio de cada persona y el trabajo de
  // todos. «Tu espacio» se muestra en Hoy (destinos.js); la ruta es del equipo.
  section('tu-espacio', 'Tu espacio', '/equipo/tu-espacio', {
    aliases: ['Mi espacio', 'Qué me toca', 'Qué te toca hoy', 'Lo mío', 'Mis pendientes'],
  }),
  section('trabajo', 'Trabajo del equipo', '/equipo/trabajo', {
    aliases: ['Trabajo de todos', 'En qué va cada uno', 'Productos del equipo'],
  }),
  // Tanda 7: las medidas de la prueba con el equipo (solo coordinación).
  section('prueba', 'Prueba con el equipo', '/equipo/prueba', {
    aliases: ['Medidas de la prueba', 'Cómo va la prueba', 'Prueba piloto'],
  }),
  // Versión 2: el chat del equipo (canal general, por proyecto y directos).
  section('chat', 'Chat', '/equipo/chat', {
    aliases: ['Mensajes', 'Conversaciones', 'Canal del equipo', 'Mensajes directos'],
  }),
  // Versión 2, tanda 10: lo que cambió y te importa, en un solo lugar.
  section('novedades', 'Novedades', '/equipo/novedades', {
    aliases: ['Bandeja de novedades', 'Avisos', 'Notificaciones', 'Qué hay de nuevo', 'Resumen por correo'],
  }),
  section('proyeccion-carga', 'Proyección', '/equipo/proyeccion-carga', {
    aliases: ['Proyección de carga', 'Capacidad', 'Diagnóstico', 'Ajustes propuestos', 'Cómo aliviar'],
    legacyPaths: [
      '/capacidad', '/capacidad/diagnostico', '/capacidad/ajustes',
      '/carga', '/carga/diagnostico', '/carga/ajustes',
    ],
  }),
]);

const calendario = module('calendario', 'Calendario', '/calendario', 'calendario', [
  section('calendario', 'Calendario', '/calendario/calendario', {
    aliases: ['Mes', 'Semana', 'Día', 'Agenda', 'Compromisos'],
    legacyPaths: ['/calendario', '/calendario/principal'],
  }),
  section('ramas', 'Vista de árbol', '/calendario/ramas', {
    aliases: ['Ramas', 'Árbol del plan', 'Vista ramificada', 'Fases, macros y micros', 'Árbol'],
  }),
  section('cruces-agenda', 'Cruces', '/calendario/cruces-agenda', {
    aliases: ['Cruces de agenda', 'Conflictos', 'Solapamientos'],
    legacyPaths: ['/calendario/conflictos'],
  }),
]);

const gestionArea = module('gestion-area', 'Notas', '/gestion-area', 'bitacora', [
  section('bitacora', 'Bitácora', '/gestion-area/bitacora', {
    aliases: ['Diario', 'Pendientes', 'Registro', 'Seguimiento', 'Historial', 'Lecciones aprendidas'],
    legacyPaths: ['/bitacora', '/bitacora/registro', '/bitacora/seguimiento'],
  }),
  // Reporte del día (loop de ingreso, U19): la organización propia del dueño,
  // no una reunión; pegar el reporte y repartirlo por proyecto.
  section('reporte', 'Reporte del día', '/gestion-area/reporte', {
    aliases: ['Ingresar reporte', 'Pegar reporte', 'Reporte diario', 'Mi día', 'Organizar el día'],
  }),
  section('reuniones', 'Reuniones', '/gestion-area/reuniones', {
    aliases: ['Reunión semanal', 'Reunión de estatus', 'Reunión particular', 'Reunión interna', 'Sesiones del área', 'Actas internas'],
  }),
  section('decisiones', 'Decisiones', '/gestion-area/decisiones', {
    aliases: ['Registro de decisiones', 'Decisiones', 'Reunión de estatus de proyectos', 'Reunión de estatus', 'Estatus de proyectos', 'Comité de cartera', 'Comité', 'Puntos de decisión'],
    legacyPaths: ['/cartera/comite'],
  }),
  section('cierres-anio', 'Actas del año', '/gestion-area/cierres-anio', {
    aliases: ['Actas de cierre del año', 'Cierres del año', 'Libro de cierres', 'Actas del año'],
  }),
  section('cobertura-datos', 'Datos de indicadores', '/gestion-area/cobertura-datos', {
    aliases: ['Cobertura de datos', 'Cobertura', 'Madurez de datos', 'Calidad de datos', 'Completitud'],
  }),
], ['Gestión del área']);

export const NAVIGATION_MODULES = Object.freeze([
  panorama,
  proyectos,
  equipo,
  calendario,
  gestionArea,
]);

function sectionsFrom(items) {
  return items.flatMap((item) => (item.kind === 'group' ? item.items : [item]));
}

export const NAVIGATION_SECTIONS = Object.freeze(NAVIGATION_MODULES.flatMap((entry) => (
  sectionsFrom(entry.items).map((item) => Object.freeze({ moduleId: entry.id, ...item }))
)));

export const NAVIGATION_GROUPS = Object.freeze(NAVIGATION_MODULES.flatMap((entry) => (
  entry.items
    .filter((item) => item.kind === 'group')
    .map((item) => Object.freeze({ moduleId: entry.id, ...item }))
)));

export function findNavigationModule(moduleId) {
  return NAVIGATION_MODULES.find((entry) => entry.id === moduleId) ?? null;
}

export function findNavigationSection(moduleId, sectionId) {
  const entry = findNavigationModule(moduleId);
  if (!entry) return null;
  return sectionsFrom(entry.items).find((item) => item.id === sectionId) ?? null;
}

export function navigationPath(moduleId, sectionId, { projectId } = {}) {
  const entry = findNavigationModule(moduleId);
  if (!entry) return null;
  const target = findNavigationSection(moduleId, sectionId ?? entry.defaultSectionId);
  if (!target) return null;
  if (target.requiresProjectId && !projectId) return null;
  return target.requiresProjectId
    ? target.pathTemplate.replace(':projectId', encodeURIComponent(projectId))
    : target.pathTemplate;
}

export function navigationSearchTerms(item) {
  if (!item) return [];
  return [item.label, ...(item.aliases ?? [])];
}

function normalizePathname(pathname) {
  if (!pathname || pathname === '/') return '/';
  const withLeadingSlash = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, '') : withLeadingSlash;
}

const STATIC_LEGACY_PATHS = new Map(
  NAVIGATION_SECTIONS.flatMap((entry) => entry.legacyPaths.map((legacyPath) => (
    [normalizePathname(legacyPath), entry.pathTemplate]
  )))
);

const LEGACY_QUERY_DEFAULTS = new Map([
  ['/puerto/atencion', { modo: 'urgencia' }],
  ['/cartera/atencion', { modo: 'urgencia' }],
  ['/cartera/alertas', { modo: 'urgencia' }],
  ['/cartera/salud', { modo: 'proyecto' }],
  ['/puerto/pipeline', { enfoque: 'etapas' }],
  ['/cartera/pipeline', { enfoque: 'etapas' }],
  ['/cartera/etapas', { enfoque: 'etapas' }],
  ['/cartera/proyectos-por-etapa', { enfoque: 'etapas' }],
  ['/puerto/oportunidades', { panel: 'oportunidades' }],
  ['/cartera/oportunidades', { panel: 'oportunidades' }],
  ['/capacidad', { modo: 'carga' }],
  ['/capacidad/diagnostico', { modo: 'carga' }],
  ['/carga', { modo: 'carga' }],
  ['/carga/diagnostico', { modo: 'carga' }],
  ['/capacidad/ajustes', { modo: 'aliviar' }],
  ['/carga/ajustes', { modo: 'aliviar' }],
  ['/bitacora', { modo: 'diario' }],
  ['/bitacora/registro', { modo: 'diario' }],
  ['/bitacora/seguimiento', { modo: 'pendientes' }],
]);

function withLegacyQueryDefaults(pathname, search = '') {
  const defaults = LEGACY_QUERY_DEFAULTS.get(normalizePathname(pathname));
  if (!defaults) return search;
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  for (const [key, value] of Object.entries(defaults)) {
    if (!params.has(key)) params.set(key, value);
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

const PROJECT_SECTION_ALIASES = new Map(
  sectionsFrom(proyectos.items).flatMap((entry) => [
    [entry.id, entry.id],
    ...entry.legacySectionIds.map((legacyId) => [legacyId, entry.id]),
  ])
);

const STATIC_CANONICAL_MODULES = new Map(
  NAVIGATION_MODULES
    .filter((entry) => entry.id !== 'proyectos')
    .map((entry) => [entry.basePath.slice(1), entry])
);

export function canonicalizeNavigationPathname(pathname) {
  const normalized = normalizePathname(pathname);
  const staticTarget = STATIC_LEGACY_PATHS.get(normalized);
  if (staticTarget) return staticTarget;

  const projectMatch = normalized.match(/^\/proyectos\/([^/]+)(?:\/([^/]+))?$/);
  if (projectMatch) {
    const [, projectId, requestedSectionId] = projectMatch;
    const sectionId = requestedSectionId
      ? PROJECT_SECTION_ALIASES.get(requestedSectionId) ?? proyectos.defaultSectionId
      : proyectos.defaultSectionId;
    return navigationPath('proyectos', sectionId, { projectId: decodeURIComponent(projectId) });
  }

  const staticMatch = normalized.match(/^\/([^/]+)(?:\/([^/]+))?$/);
  if (!staticMatch) return normalized;

  const [, moduleId, requestedSectionId] = staticMatch;
  const entry = STATIC_CANONICAL_MODULES.get(moduleId);
  if (!entry) return normalized;
  return navigationPath(
    entry.id,
    findNavigationSection(entry.id, requestedSectionId)?.id ?? entry.defaultSectionId
  );
}

function canonicalizeStringLocation(location) {
  const match = location.match(/^([^?#]*)(\?[^#]*)?(#.*)?$/);
  if (!match) return location;
  const [, pathname, search = '', hash = ''] = match;
  return `${canonicalizeNavigationPathname(pathname)}${withLegacyQueryDefaults(pathname, search)}${hash}`;
}

export function canonicalizeNavigationLocation(location) {
  if (typeof location === 'string') return canonicalizeStringLocation(location);
  if (!location || typeof location !== 'object') return location;
  return {
    ...location,
    pathname: canonicalizeNavigationPathname(location.pathname),
    search: withLegacyQueryDefaults(location.pathname, location.search ?? ''),
  };
}
