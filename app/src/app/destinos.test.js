import test from 'node:test';
import assert from 'node:assert/strict';
import { DESTINOS, destinoDeSeccion, destinosVisibles, grupoDeDestino, gruposVisibles, pestanasDeDestino, seccionesDeGrupo } from './destinos.js';
import { NAVIGATION_SECTIONS } from './navigation.js';
import { MODULOS_OPCIONALES } from '../lib/modulos.js';

test('cada sección de la navegación vive en exactamente un destino', () => {
  const claves = DESTINOS.flatMap((d) => d.secciones.map((s) => s.clave));
  assert.equal(new Set(claves).size, claves.length, 'una sección repetida en dos destinos');
  for (const seccion of NAVIGATION_SECTIONS) {
    assert.ok(destinoDeSeccion(seccion.moduleId, seccion.id), `${seccion.moduleId}:${seccion.id} sin destino`);
  }
  assert.equal(claves.length, NAVIGATION_SECTIONS.length);
});

test('con todo lo opcional apagado el menú tiene ocho destinos (el chat de la versión 2 incluido)', () => {
  const visibles = destinosVisibles({ modulos: { equipo: false } }).map((d) => d.id);
  assert.deepEqual(visibles, ['hoy', 'proyectos', 'resumen', 'plan', 'entregables', 'notas', 'chat', 'calendario']);
});

test('una instalación nueva trae Equipo encendido (dueño, 12 dic)', () => {
  assert.ok(destinosVisibles({}).some((d) => d.id === 'equipo'));
  assert.deepEqual(gruposVisibles({}).map((g) => g.id), ['hoy', 'proyectos', 'notas', 'chat', 'calendario', 'equipo']);
});

test('con todo encendido aparecen los destinos opcionales y sus pestañas', () => {
  const todos = { modulos: Object.fromEntries(MODULOS_OPCIONALES.map((m) => [m.id, true])) };
  const visibles = destinosVisibles(todos).map((d) => d.id);
  for (const id of ['presupuesto', 'riesgos', 'cierre', 'equipo']) assert.ok(visibles.includes(id), id);
  const proyectos = DESTINOS.find((d) => d.id === 'proyectos');
  assert.equal(pestanasDeDestino(proyectos, {}).some((p) => p.sectionId === 'indicadores'), false);
  assert.equal(pestanasDeDestino(proyectos, todos).some((p) => p.sectionId === 'indicadores'), true);
});

test('el plan del proyecto es un solo destino con Lista y Gantt', () => {
  const plan = DESTINOS.find((d) => d.id === 'plan');
  assert.deepEqual(pestanasDeDestino(plan, {}).map((p) => p.etiqueta), ['Lista', 'Gantt']);
});

test('el riel en C (variante B): cuatro grupos; Proyectos reúne las secciones del proyecto y las de todos', () => {
  const nucleo = { modulos: { equipo: false } };
  assert.deepEqual(gruposVisibles(nucleo).map((g) => g.id), ['hoy', 'proyectos', 'notas', 'chat', 'calendario']);
  const proyectos = gruposVisibles(nucleo).find((g) => g.id === 'proyectos');
  const secciones = seccionesDeGrupo(proyectos, nucleo);
  assert.deepEqual(secciones.filter((s) => s.deProyecto && !s.soloPestana).map((s) => s.titulo), ['Resumen', 'Plan', 'Entregables']);
  assert.deepEqual(secciones.filter((s) => s.soloPestana).map((s) => s.titulo), ['Gantt']);
  assert.deepEqual(secciones.filter((s) => !s.deProyecto).map((s) => s.titulo), ['Todos los proyectos', 'Estado semanal']);
  assert.equal(grupoDeDestino('plan').id, 'proyectos');
  assert.equal(grupoDeDestino('proyectos').id, 'proyectos');
  const todo = { modulos: { presupuesto: true, riesgos: true, indicadores: true, equipo: true, cierre: true } };
  assert.ok(gruposVisibles(todo).some((g) => g.id === 'equipo'));
});

test('un nombre por lugar: la C, el título y la paleta dicen lo mismo', async () => {
  const { findNavigationSection } = await import('./navigation.js');
  const todo = { modulos: Object.fromEntries(MODULOS_OPCIONALES.map((m) => [m.id, true])) };
  for (const grupo of gruposVisibles(todo)) {
    for (const s of seccionesDeGrupo(grupo, todo)) {
      assert.equal(findNavigationSection(s.moduleId, s.sectionId).label, s.titulo, `${s.clave}: la C dice «${s.titulo}»`);
    }
  }
});

test('tanda 6: Tu espacio va en Hoy y Trabajo del equipo en Equipo', () => {
  assert.equal(destinoDeSeccion('equipo', 'tu-espacio').id, 'hoy');
  assert.equal(destinoDeSeccion('equipo', 'trabajo').id, 'equipo');
});

test('la vista del equipo muestra solo el trabajo, sin las vistas de gestión', () => {
  const equipo = { publico: 'equipo' };
  const claves = gruposVisibles(equipo).flatMap((g) => seccionesDeGrupo(g, equipo).map((s) => s.clave));
  // Vistas por rol (16 dic, E4): tres lugares, en primera persona.
  // Fechas (18 dic): el cronograma de todos los proyectos se mudó ahí.
  assert.deepEqual(gruposVisibles(equipo).map((g) => g.id), ['hoy', 'proyectos', 'chat', 'calendario']);
  assert.deepEqual(gruposVisibles(equipo).map((g) => g.titulo), ['Mi día', 'Mis proyectos', 'Chat', 'Fechas']);
  for (const clave of ['panorama:hoy', 'panorama:revisiones', 'equipo:integrantes', 'equipo:carga-actual', 'gestion-area:bitacora', 'calendario:calendario']) {
    assert.equal(claves.includes(clave), false, clave);
  }
  for (const clave of ['equipo:tu-espacio', 'equipo:chat', 'proyectos:insumos-entregables']) assert.ok(claves.includes(clave), clave);
  // Trabajo del equipo vive al pie de Mis proyectos: sin pestaña, con ruta.
  assert.equal(claves.includes('equipo:trabajo'), false);
});

test('vistas por rol: la vista de coordinación tiene tres pestañas en Hoy, Proyectos y Equipo', () => {
  const coord = {};
  const pestanas = (id) => seccionesDeGrupo(gruposVisibles(coord).find((g) => g.id === id), coord)
    .filter((s) => !s.deProyecto).map((s) => s.titulo);
  assert.deepEqual(pestanas('hoy'), ['Prioridades', 'Novedades', 'Por revisar']);
  assert.deepEqual(pestanas('proyectos'), ['Todos los proyectos', 'Estado semanal']);
  // Fechas (dueño, 18 dic): Calendario y Cronograma; los cruces sin pestaña.
  assert.deepEqual(pestanas('calendario'), ['Calendario', 'Cronograma', 'Vista de árbol']);
  assert.equal(gruposVisibles(coord).find((g) => g.id === 'calendario').titulo, 'Fechas');
  assert.equal(destinoDeSeccion('calendario', 'cruces-agenda').id, 'calendario');
  assert.deepEqual(pestanas('equipo'), ['Personas', 'Carga', 'Funciones']);
  // Las rutas de lo que salió del menú siguen con su lugar.
  for (const [m, s] of [['equipo', 'tu-espacio'], ['panorama', 'coordinacion'], ['equipo', 'proyeccion-carga'], ['equipo', 'disponibilidad'], ['equipo', 'prueba']]) {
    assert.ok(destinoDeSeccion(m, s), `${m}:${s}`);
  }
});

test('el equipo no ve la Lista del plan y lee «Cronograma» y «Productos» (tanda 7)', () => {
  const equipo = { publico: 'equipo' };
  const grupo = gruposVisibles(equipo).find((g) => g.id === 'proyecto') ?? gruposVisibles(equipo).find((g) => seccionesDeGrupo(g, equipo).some((s) => s.deProyecto));
  const secciones = seccionesDeGrupo(grupo, equipo);
  const claves = secciones.map((s) => s.clave);
  assert.ok(!claves.includes('proyectos:plan-trabajo'));
  const cronograma = secciones.find((s) => s.clave === 'proyectos:cronograma');
  assert.deepEqual([cronograma.titulo, cronograma.soloPestana], ['Cronograma', false]);
  assert.equal(secciones.find((s) => s.clave === 'proyectos:insumos-entregables').titulo, 'Productos');
  // Coordinación queda igual.
  const coord = seccionesDeGrupo(grupo, {});
  assert.equal(coord.find((s) => s.clave === 'proyectos:insumos-entregables').titulo, 'Entregables');
  assert.equal(coord.find((s) => s.clave === 'proyectos:cronograma').soloPestana, true);
});
