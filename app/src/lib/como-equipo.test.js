import test from 'node:test';
import assert from 'node:assert/strict';
import { direccionComoEquipo, esComoEquipo } from './como-equipo.js';

test('«Ver como equipo» se lee de la dirección', () => {
  assert.equal(esComoEquipo('?como=equipo'), true);
  assert.equal(esComoEquipo('?demo&como=equipo'), true);
  assert.equal(esComoEquipo('?como=otro'), false);
  assert.equal(esComoEquipo(''), false);
});

test('entrar y salir conserva el resto de la dirección', () => {
  const dentro = direccionComoEquipo('https://app.ejemplo.org/proyectos?x=1#p1', true);
  assert.equal(dentro, 'https://app.ejemplo.org/proyectos?x=1&como=equipo#p1');
  assert.equal(direccionComoEquipo(dentro, false), 'https://app.ejemplo.org/proyectos?x=1#p1');
});
