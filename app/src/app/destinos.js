// Destinos del menú (núcleo simple, dic 2026). El menú ya no lista las 31
// secciones de navigation.js: muestra pocos lugares con nombre y, dentro de
// cada uno, sus secciones como pestañas (modos de la vista). Las rutas no
// cambian: cada pestaña es la ruta de siempre, así que los enlaces viejos, la
// llegada y el volver siguen funcionando. Contrato puro, sin React.
import { seccionEnMenu, moduloActivo } from '../lib/modulos.js';

function destino(id, titulo, secciones, opciones = {}) {
  return Object.freeze({
    id,
    titulo,
    // [clave «módulo:sección», etiqueta de la pestaña, { oculta }]. Una sección
    // oculta pertenece al destino (el menú la marca) pero no es pestaña: se
    // llega a ella desde un enlace de la vista.
    // `soloEquipo`: pestaña de la vista del equipo; en la de coordinación queda
    // oculta (su ruta sigue abierta para «Ver su espacio» desde Personas).
    secciones: Object.freeze(secciones.map(([clave, etiqueta, extra = {}]) => Object.freeze({
      clave, etiqueta, oculta: Boolean(extra.oculta), soloEquipo: Boolean(extra.soloEquipo),
    }))),
    deProyecto: Boolean(opciones.deProyecto),
    modulo: opciones.modulo ?? null,
  });
}

export const DESTINOS = Object.freeze([
  destino('hoy', 'Hoy', [
    // «Hoy › Hoy» confundía (dueño, 12 dic): la pestaña dice qué muestra.
    ['panorama:hoy', 'Prioridades'],
    // Tanda 6: el espacio de cada persona. Vistas por rol (16 dic, A1): solo
    // en la vista del equipo; coordinación lo abre desde Equipo › Personas.
    ['equipo:tu-espacio', 'Tu espacio', { soloEquipo: true }],
    // Versión 2, tanda 10: la bandeja de novedades de cada persona.
    ['equipo:novedades', 'Novedades'],
    ['panorama:revisiones', 'Por revisar'],
    // Esperas y Alertas se leen en Hoy (dueño, 12 dic): sin pestaña propia.
    ['panorama:esperas', 'Esperas', { oculta: true }],
    ['panorama:cierre-dia', 'Cierre del día'],
    ['panorama:estado-alertas', 'Alertas', { oculta: true }],
  ]),
  destino('proyectos', 'Proyectos', [
    ['panorama:vista-general', 'Todos los proyectos'],
    // Cómo van se fundió en Todos los proyectos (ola 2); su vista detallada
    // sigue en su ruta, enlazada desde ahí.
    ['panorama:resumen-operativo', 'Cómo van', { oculta: true }],
    ['panorama:estado-semanal', 'Estado semanal'],
    // El cronograma de todos los proyectos vive en Fechas (dueño, 18 dic: en
    // Proyectos se perdía).
    // Vistas por rol (16 dic, A2): Coordinación repetía Carga y Fechas
    // clave; sus medidas viven al pie de Todos los proyectos. La ruta queda.
    ['panorama:coordinacion', 'Coordinación', { oculta: true }],
    ['panorama:indicadores', 'Indicadores'],
  ]),
  destino('resumen', 'Resumen', [
    ['proyectos:ficha', 'Resumen'],
    // La etapa se cambia desde la tarjeta del Resumen; su historial sigue en
    // su ruta, enlazado desde ahí.
    ['proyectos:fase-estudio', 'Etapa del estudio', { oculta: true }],
    ['proyectos:roles', 'Funciones'],
  ], { deProyecto: true }),
  destino('plan', 'Plan', [
    ['proyectos:plan-trabajo', 'Lista'],
    ['proyectos:cronograma', 'Gantt'],
  ], { deProyecto: true }),
  destino('entregables', 'Entregables', [
    ['proyectos:insumos-entregables', 'Entregables'],
  ], { deProyecto: true }),
  destino('presupuesto', 'Presupuesto', [
    ['proyectos:presupuesto', 'Presupuesto'],
  ], { deProyecto: true, modulo: 'presupuesto' }),
  destino('riesgos', 'Riesgos', [
    ['proyectos:control-riesgos', 'Controles y riesgos'],
  ], { deProyecto: true, modulo: 'riesgos' }),
  destino('cierre', 'Cierre', [
    ['proyectos:cierre', 'Cierre'],
  ], { deProyecto: true, modulo: 'cierre' }),
  destino('notas', 'Notas', [
    ['gestion-area:bitacora', 'Bitácora'],
    ['gestion-area:reporte', 'Reporte del día'],
    ['gestion-area:reuniones', 'Reuniones'],
    // Decisiones es un modo de la Bitácora (dueño, 12 dic): sin pestaña propia.
    ['gestion-area:decisiones', 'Decisiones', { oculta: true }],
    ['gestion-area:cierres-anio', 'Actas del año'],
    ['gestion-area:cobertura-datos', 'Datos de indicadores'],
  ]),
  // Versión 2: el chat del equipo, un lugar propio del menú.
  destino('chat', 'Chat', [
    ['equipo:chat', 'Chat'],
  ]),
  // Fechas (dueño, 18 dic): todo lo que se lee por fecha en un lugar. Los
  // cruces de agenda son circunstanciales: sin pestaña, se abren desde el
  // aviso «N cruces» del Calendario. El id y las rutas no cambian.
  destino('calendario', 'Fechas', [
    ['calendario:calendario', 'Calendario'],
    ['panorama:linea-tiempo', 'Cronograma'],
    // Ramas (dueño, 18 dic): fases como tronco, macros como ramas y micros
    // como hojas; el tiempo baja.
    ['calendario:ramas', 'Vista de árbol'],
    ['calendario:cruces-agenda', 'Cruces', { oculta: true }],
  ]),
  destino('equipo', 'Equipo', [
    ['equipo:integrantes', 'Personas'],
    // Vistas por rol (16 dic, A3): Proyección y Disponibilidad son modos de
    // Carga; Trabajo del equipo vive al pie de Mis proyectos (vista del
    // equipo) y la prueba se abre desde Ajustes del espacio. Las rutas quedan.
    ['equipo:carga-actual', 'Carga'],
    ['equipo:proyeccion-carga', 'Proyección', { oculta: true }],
    ['equipo:disponibilidad', 'Disponibilidad', { oculta: true }],
    ['equipo:cobertura', 'Funciones'],
    ['equipo:trabajo', 'Trabajo del equipo', { oculta: true }],
    ['equipo:prueba', 'Prueba con el equipo', { oculta: true }],
  ], { modulo: 'equipo' }),
]);

const DESTINO_DE_SECCION = new Map(DESTINOS.flatMap((d) => d.secciones.map((s) => [s.clave, d])));

export function destinoDeSeccion(moduleId, sectionId) {
  return DESTINO_DE_SECCION.get(`${moduleId}:${sectionId}`) ?? null;
}

const separar = (clave) => {
  const [moduleId, sectionId] = clave.split(':');
  return { moduleId, sectionId };
};

// Lo que ve el equipo (tanda 6, «Lo que ve quien no edita»): la vista del
// equipo trae `ajustes.publico === 'equipo'` y el menú muestra solo su
// trabajo; las vistas de gestión de coordinación no salen.
export const SECCIONES_DEL_EQUIPO = Object.freeze(new Set([
  'equipo:tu-espacio', 'equipo:trabajo', 'equipo:chat', 'equipo:novedades',
  'panorama:vista-general', 'panorama:linea-tiempo',
  // Sin «Lista» (Plan de trabajo, tanda 7): es la mesa de edición; el equipo lee el plan en el cronograma.
  'proyectos:ficha', 'proyectos:cronograma', 'proyectos:insumos-entregables',
]));
export const esPublicoEquipo = (ajustes) => ajustes?.publico === 'equipo';
// Cómo se nombran esos lugares hacia el equipo (tanda 7): lenguaje llano.
export const NOMBRE_PARA_EL_EQUIPO = Object.freeze({
  'equipo:tu-espacio': 'Mi día',
  'panorama:vista-general': 'Mis proyectos',
  'proyectos:cronograma': 'Cronograma',
  'proyectos:insumos-entregables': 'Productos',
});

// Pestañas visibles de un destino con los módulos de `ajustes`.
export function pestanasDeDestino(destinoActual, ajustes) {
  if (!destinoActual) return [];
  return destinoActual.secciones
    .filter((s) => !s.oculta)
    .filter((s) => (esPublicoEquipo(ajustes) ? SECCIONES_DEL_EQUIPO.has(s.clave) : !s.soloEquipo))
    .map((s) => ({ ...s, ...separar(s.clave), ...(esPublicoEquipo(ajustes) && NOMBRE_PARA_EL_EQUIPO[s.clave] ? { etiqueta: NOMBRE_PARA_EL_EQUIPO[s.clave] } : {}) }))
    .filter((s) => seccionEnMenu(ajustes, s.moduleId, s.sectionId));
}

// Destinos que entran al menú: los de un módulo apagado y los que quedan sin
// pestañas no salen.
export function destinosVisibles(ajustes) {
  return DESTINOS.filter((d) => (!d.modulo || moduloActivo(ajustes, d.modulo))
    && pestanasDeDestino(d, ajustes).length > 0);
}

// Riel en C (D23, conservado por decisión del dueño el 12 dic): el riel
// muestra pocos grupos con icono y la C anidada, las secciones del grupo
// activo. Cada grupo reúne uno o más destinos; el del proyecto reúne todos
// los destinos del proyecto elegido, con el selector de proyecto en la C.
export const GRUPOS_RIEL = Object.freeze([
  // `corto`: la etiqueta bajo el icono del riel (cabe en su ancho).
  Object.freeze({ id: 'hoy', titulo: 'Hoy', corto: 'Hoy', destinos: ['hoy'] }),
  // Variante B (elegida por el dueño el 12 dic 2026): Cartera y Proyecto se
  // funden en «Proyectos». La C lista los proyectos fijados y activos; el
  // abierto despliega sus secciones dentro, y al pie quedan las vistas de
  // todos los proyectos.
  Object.freeze({
    id: 'proyectos', titulo: 'Proyectos', corto: 'Proyectos',
    destinos: ['resumen', 'plan', 'entregables', 'presupuesto', 'riesgos', 'cierre', 'proyectos'],
    conProyectos: true,
  }),
  Object.freeze({ id: 'notas', titulo: 'Notas', corto: 'Notas', destinos: ['notas'] }),
  Object.freeze({ id: 'chat', titulo: 'Chat', corto: 'Chat', destinos: ['chat'] }),
  Object.freeze({ id: 'calendario', titulo: 'Fechas', corto: 'Fechas', destinos: ['calendario'] }),
  Object.freeze({ id: 'equipo', titulo: 'Equipo', corto: 'Equipo', destinos: ['equipo'] }),
]);

// Secciones que son un modo de otra y no un lugar: viven como pestaña en el
// título de su página (Plan: Lista | Gantt), no como fila de la C.
const SOLO_PESTANA = new Set(['proyectos:cronograma']);

// En la C del proyecto, cada sección se nombra como su lugar.
const NOMBRE_EN_RIEL = Object.freeze({
  'proyectos:plan-trabajo': 'Plan',
  'proyectos:cronograma': 'Gantt',
  'proyectos:insumos-entregables': 'Entregables',
});

// Un nombre por lugar: el antetítulo de una página es el nombre de su grupo
// del riel (Hoy, Proyectos, Notas, Fechas…), igual en la paleta.
export function antetituloDe(moduleId, sectionId) {
  const destino = destinoDeSeccion(moduleId, sectionId);
  return destino ? grupoDeDestino(destino.id)?.titulo ?? null : null;
}

export function grupoDeDestino(destinoId) {
  return GRUPOS_RIEL.find((g) => g.destinos.includes(destinoId)) ?? null;
}

// Secciones de la C de un grupo con los módulos de `ajustes`, en orden.
export function seccionesDeGrupo(grupo, ajustes) {
  const visibles = new Set(destinosVisibles(ajustes).map((d) => d.id));
  return grupo.destinos
    .filter((id) => visibles.has(id))
    .flatMap((id) => {
      const destino = DESTINOS.find((d) => d.id === id);
      return pestanasDeDestino(destino, ajustes).map((s) => ({ ...s, deProyecto: destino.deProyecto }));
    })
    // El equipo no tiene «Lista»: su cronograma es un lugar propio en la C.
    .map((s) => (esPublicoEquipo(ajustes)
      ? { ...s, titulo: NOMBRE_PARA_EL_EQUIPO[s.clave] ?? NOMBRE_EN_RIEL[s.clave] ?? s.etiqueta, soloPestana: false }
      : { ...s, titulo: NOMBRE_EN_RIEL[s.clave] ?? s.etiqueta, soloPestana: SOLO_PESTANA.has(s.clave) }));
}

// Vistas por rol (16 dic, E4): hacia el equipo, los lugares en primera persona.
export const GRUPO_PARA_EL_EQUIPO = Object.freeze({
  hoy: Object.freeze({ titulo: 'Mi día', corto: 'Mi día' }),
  proyectos: Object.freeze({ titulo: 'Mis proyectos', corto: 'Proyectos' }),
});

export function gruposVisibles(ajustes) {
  return GRUPOS_RIEL
    .filter((g) => seccionesDeGrupo(g, ajustes).length > 0)
    .map((g) => (esPublicoEquipo(ajustes) && GRUPO_PARA_EL_EQUIPO[g.id] ? { ...g, ...GRUPO_PARA_EL_EQUIPO[g.id] } : g));
}

// Vistas que viven dentro de otra sección: su pestaña y su lugar en el menú
// quedan marcados aunque la ruta sea otra (Carga: Próximas semanas y Horarios).
const DENTRO_DE = {
  'plan-trabajo': ['/cronograma'], bitacora: ['/gestion-area/decisiones'],
  hoy: ['/panorama/esperas', '/panorama/estado-alertas'], calendario: ['/calendario/cruces-agenda'],
  'carga-actual': ['/equipo/proyeccion-carga', '/equipo/disponibilidad'],
};
export const estaDentroDe = (seccion, pathname) => (DENTRO_DE[seccion] ?? []).some((ruta) => pathname.endsWith(ruta));
