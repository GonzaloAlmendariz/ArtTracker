import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NAVIGATION_GROUPS,
  NAVIGATION_MODULES,
  NAVIGATION_SECTIONS,
  canonicalizeNavigationLocation,
  findNavigationModule,
  findNavigationSection,
  navigationPath,
  navigationSearchTerms,
} from './navigation.js';

const EXPECTED_SECTION_IDS = {
  panorama: ['hoy', 'vista-general', 'linea-tiempo', 'estado-semanal', 'coordinacion', 'cierre-dia', 'revisiones', 'esperas', 'estado-alertas', 'indicadores'],
  proyectos: ['ficha', 'fase-estudio', 'roles', 'plan-trabajo', 'cronograma', 'insumos-entregables', 'presupuesto', 'control-riesgos', 'cierre'],
  equipo: ['integrantes', 'carga-actual', 'cobertura', 'disponibilidad', 'tu-espacio', 'trabajo', 'prueba', 'chat', 'novedades', 'proyeccion-carga'],
  calendario: ['calendario', 'ramas', 'cruces-agenda'],
  'gestion-area': ['bitacora', 'reporte', 'reuniones', 'decisiones', 'cierres-anio', 'cobertura-datos'],
};

test('el manifiesto congela los módulos y todos los IDs públicos acordados', () => {
  assert.deepEqual(NAVIGATION_MODULES.map((entry) => entry.id), Object.keys(EXPECTED_SECTION_IDS));
  for (const [moduleId, sectionIds] of Object.entries(EXPECTED_SECTION_IDS)) {
    assert.deepEqual(
      NAVIGATION_SECTIONS.filter((entry) => entry.moduleId === moduleId).map((entry) => entry.id),
      sectionIds
    );
  }
  assert.equal(Object.isFrozen(NAVIGATION_MODULES), true);
});

test('cada sección tiene un path canónico único y los grupos visuales no son rutas', () => {
  const paths = NAVIGATION_SECTIONS.map((entry) => entry.pathTemplate);
  assert.equal(new Set(paths).size, paths.length);
  assert.deepEqual(NAVIGATION_GROUPS.map((entry) => entry.id), []);
  for (const entry of NAVIGATION_GROUPS) {
    assert.equal('path' in entry, false);
    assert.equal('pathTemplate' in entry, false);
  }
});

test('los aliases nominales preservan vocabulario aprendido sin cambiar IDs canónicos', () => {
  assert.deepEqual(navigationSearchTerms(findNavigationModule('panorama')), ['Hoy', 'Panorama', 'Cartera', 'Puerto']);
  assert.ok(navigationSearchTerms(findNavigationSection('panorama', 'estado-alertas')).includes('Atención'));
  assert.ok(navigationSearchTerms(findNavigationSection('proyectos', 'ficha')).includes('Datos y alcance'));
  assert.ok(navigationSearchTerms(findNavigationSection('proyectos', 'plan-trabajo')).includes('Actividades'));
  assert.ok(navigationSearchTerms(findNavigationSection('proyectos', 'insumos-entregables')).includes('Insumos'));
  assert.ok(navigationSearchTerms(findNavigationSection('proyectos', 'control-riesgos')).includes('Control'));
  assert.ok(navigationSearchTerms(findNavigationSection('equipo', 'cobertura')).includes('Responsabilidades'));
  assert.ok(navigationSearchTerms(findNavigationSection('equipo', 'disponibilidad')).includes('Ausencias'));
  assert.ok(navigationSearchTerms(findNavigationSection('equipo', 'integrantes')).includes('Gestión del equipo'));
  assert.ok(navigationSearchTerms(findNavigationSection('equipo', 'proyeccion-carga')).includes('Capacidad'));
});

test('las secciones de proyecto exigen ID y lo codifican como un segmento', () => {
  for (const entry of NAVIGATION_SECTIONS.filter((sectionEntry) => sectionEntry.moduleId === 'proyectos')) {
    assert.equal(entry.requiresProjectId, true);
    assert.equal(navigationPath('proyectos', entry.id), null);
  }
  assert.equal(navigationPath('proyectos', 'ficha', { projectId: 'p 01' }), '/proyectos/p%2001/ficha');
  assert.equal(navigationPath('panorama', 'linea-tiempo'), '/panorama/linea-tiempo');
});

test('las rutas antiguas se canonicalizan sin perder parámetros de búsqueda', () => {
  const cases = [
    ['/puerto/resumen?periodo=30', '/panorama/vista-general?periodo=30'],
    ['/puerto/atencion?vista=salud', '/panorama/estado-alertas?vista=salud&modo=urgencia'],
    ['/panorama/resumen-operativo', '/panorama/vista-general'],
    ['/puerto/pipeline', '/panorama/vista-general?enfoque=etapas'],
    ['/puerto/indicadores?proyecto=p-1', '/panorama/indicadores?proyecto=p-1'],
    ['/proyectos/p-1/datos-alcance?origen=alerta', '/proyectos/p-1/ficha?origen=alerta'],
    ['/proyectos/p-1/actividades', '/proyectos/p-1/plan-trabajo'],
    ['/proyectos/p-1/insumos', '/proyectos/p-1/insumos-entregables'],
    ['/proyectos/p-1/control', '/proyectos/p-1/control-riesgos'],
    ['/proyectos/p-1/cierre-aprendizaje', '/proyectos/p-1/cierre'],
    ['/equipo/responsabilidades?proyecto=p-1', '/equipo/cobertura?proyecto=p-1'],
    ['/equipo/gestion', '/equipo/integrantes'],
    ['/carga?horizonte=8', '/equipo/proyeccion-carga?horizonte=8&modo=carga'],
    ['/bitacora?proyecto=p-1', '/gestion-area/bitacora?proyecto=p-1&modo=diario'],
    ['/cartera/comite', '/gestion-area/decisiones'],
  ];
  for (const [legacyLocation, canonicalLocation] of cases) {
    assert.equal(canonicalizeNavigationLocation(legacyLocation), canonicalLocation);
  }
});

test('la canonicalización acepta location objects y deja intactas rutas desconocidas', () => {
  assert.deepEqual(
    canonicalizeNavigationLocation({ pathname: '/carga', search: '?horizonte=12', state: { from: 'palette' } }),
    { pathname: '/equipo/proyeccion-carga', search: '?horizonte=12&modo=carga', state: { from: 'palette' } }
  );
  assert.equal(canonicalizeNavigationLocation('/ruta-futura?x=1'), '/ruta-futura?x=1');
});

test('las secciones inválidas vuelven al destino seguro de su módulo', () => {
  assert.equal(canonicalizeNavigationLocation('/panorama/no-existe?periodo=30'), '/panorama/hoy?periodo=30');
  assert.equal(canonicalizeNavigationLocation('/calendario/no-existe'), '/calendario/calendario');
  assert.equal(canonicalizeNavigationLocation('/proyectos/p-1/no-existe#panel'), '/proyectos/p-1/ficha#panel');
});

test('la arquitectura definitiva tiene exactamente cinco tabs y treinta y ocho secciones (el menú las agrupa en destinos.js)', () => {
  assert.equal(NAVIGATION_MODULES.length, 5);
  assert.equal(NAVIGATION_SECTIONS.length, 38);
  assert.equal(NAVIGATION_SECTIONS.filter((entry) => entry.requiresProjectId).length, 9);
});
