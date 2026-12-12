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
    secciones: Object.freeze(secciones.map(([clave, etiqueta, extra = {}]) => Object.freeze({ clave, etiqueta, oculta: Boolean(extra.oculta) }))),
    deProyecto: Boolean(opciones.deProyecto),
    modulo: opciones.modulo ?? null,
  });
}

export const DESTINOS = Object.freeze([
  destino('hoy', 'Hoy', [
    ['panorama:hoy', 'Hoy'],
    ['panorama:revisiones', 'Por revisar'],
    ['panorama:esperas', 'Esperas'],
    ['panorama:cierre-dia', 'Cierre del día'],
    ['panorama:estado-alertas', 'Alertas'],
  ]),
  destino('proyectos', 'Proyectos', [
    ['panorama:vista-general', 'Cartera'],
    ['panorama:resumen-operativo', 'Cómo van'],
    ['panorama:linea-tiempo', 'Cronograma'],
    ['panorama:coordinacion', 'Coordinación'],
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
    ['proyectos:insumos-entregables', 'Insumos y entregables'],
  ], { deProyecto: true }),
  destino('presupuesto', 'Presupuesto', [
    ['proyectos:presupuesto', 'Presupuesto'],
  ], { deProyecto: true, modulo: 'presupuesto' }),
  destino('riesgos', 'Riesgos', [
    ['proyectos:control-riesgos', 'Controles y riesgos'],
  ], { deProyecto: true, modulo: 'riesgos' }),
  destino('cierre', 'Cierre', [
    ['proyectos:cierre', 'Acta de cierre'],
  ], { deProyecto: true, modulo: 'cierre' }),
  destino('notas', 'Notas', [
    ['gestion-area:bitacora', 'Bitácora'],
    ['gestion-area:reporte', 'Reporte del día'],
    ['gestion-area:reuniones', 'Reuniones'],
    ['gestion-area:decisiones', 'Decisiones'],
    ['gestion-area:cierres-anio', 'Actas del año'],
    ['gestion-area:cobertura-datos', 'Datos de indicadores'],
  ]),
  destino('calendario', 'Calendario', [
    ['calendario:calendario', 'Calendario'],
    ['calendario:cruces-agenda', 'Cruces'],
  ]),
  destino('equipo', 'Equipo', [
    ['equipo:integrantes', 'Personas'],
    ['equipo:carga-actual', 'Carga'],
    ['equipo:proyeccion-carga', 'Proyección'],
    ['equipo:disponibilidad', 'Disponibilidad'],
    ['equipo:cobertura', 'Funciones por proyecto'],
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

// Pestañas visibles de un destino con los módulos de `ajustes`.
export function pestanasDeDestino(destinoActual, ajustes) {
  if (!destinoActual) return [];
  return destinoActual.secciones
    .filter((s) => !s.oculta)
    .map((s) => ({ ...s, ...separar(s.clave) }))
    .filter((s) => seccionEnMenu(ajustes, s.moduleId, s.sectionId));
}

// Destinos que entran al menú: los de un módulo apagado y los que quedan sin
// pestañas no salen.
export function destinosVisibles(ajustes) {
  return DESTINOS.filter((d) => (!d.modulo || moduloActivo(ajustes, d.modulo))
    && pestanasDeDestino(d, ajustes).length > 0);
}
