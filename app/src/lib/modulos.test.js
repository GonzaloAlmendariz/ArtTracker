import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODULOS_OPCIONALES, cambiarModulo, filtrarAlertasPorModulos, moduloActivo,
  moduloDeSeccion, modulosActivos, seccionDisponible, seccionEnMenu,
} from './modulos.js';
import { NAVIGATION_SECTIONS } from '../app/navigation.js';
import { calcularAtenciones } from './attention.js';
import { demoDataset } from './demo-dataset.js';

test('una instalación nueva nace con todos los módulos opcionales apagados', () => {
  assert.equal(modulosActivos({}).size, 0);
  assert.equal(modulosActivos(undefined).size, 0);
  for (const modulo of MODULOS_OPCIONALES) assert.equal(moduloActivo({}, modulo.id), false);
});

test('lo que no es un módulo opcional siempre está disponible', () => {
  assert.equal(moduloActivo({}, 'plan'), true);
  assert.equal(seccionDisponible({}, 'proyectos', 'plan-trabajo'), true);
  assert.equal(seccionDisponible({}, 'proyectos', 'presupuesto'), false);
  assert.equal(seccionDisponible({ modulos: { presupuesto: true } }, 'proyectos', 'presupuesto'), true);
});

test('cada sección opcional existe en la navegación', () => {
  const claves = new Set(NAVIGATION_SECTIONS.map((s) => `${s.moduleId}:${s.id}`));
  for (const modulo of MODULOS_OPCIONALES) {
    for (const clave of [...modulo.secciones, ...(modulo.soloMenu ?? [])]) assert.ok(claves.has(clave), clave);
  }
  assert.equal(moduloDeSeccion('equipo', 'carga-actual'), 'equipo');
  assert.equal(moduloDeSeccion('equipo', 'integrantes'), null);
});

test('encender y apagar un módulo no toca nada más de los datos', () => {
  const data = { proyectos: [{ id: 'p' }], ajustes: { miResponsableId: 'r-1' } };
  const encendido = cambiarModulo('riesgos', true)(data);
  assert.deepEqual(encendido.ajustes, { miResponsableId: 'r-1', modulos: { riesgos: true } });
  assert.equal(encendido.proyectos, data.proyectos);
  const apagado = cambiarModulo('riesgos', false)(encendido);
  assert.deepEqual(apagado.ajustes, { miResponsableId: 'r-1', modulos: {} });
  assert.equal(cambiarModulo('inventado', true)(data), data);
});

test('las alertas de un módulo apagado no aparecen; las del núcleo sí', () => {
  const items = [{ tipo: 'carga' }, { tipo: 'riesgo' }, { tipo: 'entregable' }, { tipo: 'espera' }];
  assert.deepEqual(filtrarAlertasPorModulos(items, {}).map((i) => i.tipo), ['entregable', 'espera']);
  assert.equal(filtrarAlertasPorModulos(items, { modulos: { equipo: true, riesgos: true } }).length, 4);
});

test('con la demo y todo apagado no hay alertas de carga, riesgo ni funciones', () => {
  const hoy = '2026-09-28';
  const demo = demoDataset({ hoy });
  const apagado = calcularAtenciones({ ...demo, ajustes: { ...demo.ajustes, modulos: {} } }, hoy);
  const opcionales = new Set(MODULOS_OPCIONALES.flatMap((m) => m.alertas));
  assert.equal(apagado.some((item) => opcionales.has(item.tipo)), false);
});

test('el acta de cierre sale del menú con el módulo apagado, pero se puede abrir para finalizar', () => {
  assert.equal(seccionEnMenu({}, 'proyectos', 'cierre'), false);
  assert.equal(seccionDisponible({}, 'proyectos', 'cierre'), true);
  assert.equal(seccionEnMenu({ modulos: { cierre: true } }, 'proyectos', 'cierre'), true);
  assert.equal(seccionEnMenu({}, 'proyectos', 'presupuesto'), false);
  assert.equal(seccionEnMenu({}, 'proyectos', 'ficha'), true);
});
