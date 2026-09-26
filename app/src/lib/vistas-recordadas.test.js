import test from 'node:test';
import assert from 'node:assert/strict';
import { busquedaConVistaRecordada, claveDeVista, parametrosDeVista } from './vistas-recordadas.js';

test('claveDeVista ignora el proyecto y exige una sección', () => {
  assert.equal(claveDeVista('/proyectos/p-1/plan-trabajo'), 'proyectos/plan-trabajo');
  assert.equal(claveDeVista('/panorama/estado-alertas'), 'panorama/estado-alertas');
  assert.equal(claveDeVista('/proyectos'), null);
  assert.equal(claveDeVista('/'), null);
});

test('parametrosDeVista guarda solo vista y filtros, nunca lo de un solo uso', () => {
  assert.equal(parametrosDeVista('?alcance=yo&aprobados=1&nuevo=1&actividad=macro:m1'), 'alcance=yo&aprobados=1');
  assert.equal(parametrosDeVista('?registrar=estatus'), '');
});

test('busquedaConVistaRecordada repone la vista solo si la URL llega sin parámetros', () => {
  assert.equal(busquedaConVistaRecordada('', 'alcance=mi-equipo'), '?alcance=mi-equipo');
  assert.equal(busquedaConVistaRecordada('?entregable=d1', 'modo=pendientes'), null, 'un enlace a un objeto no hereda filtros');
  assert.equal(busquedaConVistaRecordada('?alcance=yo', 'alcance=mi-equipo'), null, 'manda la URL');
  assert.equal(busquedaConVistaRecordada('', ''), null, '«Todo» recordado no agrega nada');
});
