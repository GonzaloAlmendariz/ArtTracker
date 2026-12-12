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

test('con todo lo opcional apagado el menú tiene siete destinos', () => {
  const visibles = destinosVisibles({}).map((d) => d.id);
  assert.deepEqual(visibles, ['hoy', 'proyectos', 'resumen', 'plan', 'entregables', 'notas', 'calendario']);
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
  assert.deepEqual(gruposVisibles({}).map((g) => g.id), ['hoy', 'proyectos', 'notas', 'calendario']);
  const proyectos = gruposVisibles({}).find((g) => g.id === 'proyectos');
  const secciones = seccionesDeGrupo(proyectos, {});
  assert.deepEqual(secciones.filter((s) => s.deProyecto && !s.soloPestana).map((s) => s.titulo), ['Resumen', 'Plan', 'Entregables']);
  assert.deepEqual(secciones.filter((s) => s.soloPestana).map((s) => s.titulo), ['Gantt']);
  assert.deepEqual(secciones.filter((s) => !s.deProyecto).map((s) => s.titulo), ['Todos los proyectos', 'Cómo van', 'Cronograma general']);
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
