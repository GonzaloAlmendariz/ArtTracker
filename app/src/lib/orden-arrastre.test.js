import test from 'node:test';
import assert from 'node:assert/strict';
import { antesDeCual, mitadDeFila, reordenar } from './orden-arrastre.js';

test('reordenar: hacia abajo cae donde marca la línea (antes del destino)', () => {
  // Antes caía una posición más abajo: A soltada «antes de C» terminaba después de C.
  assert.deepEqual(reordenar(['A', 'B', 'C', 'D'], 'A', 'C', 'antes'), ['B', 'A', 'C', 'D']);
  assert.deepEqual(reordenar(['A', 'B', 'C', 'D'], 'D', 'B', 'antes'), ['A', 'D', 'B', 'C']);
});

test('reordenar: la mitad de abajo deja la fila después, incluso al final', () => {
  assert.deepEqual(reordenar(['A', 'B', 'C'], 'A', 'C', 'despues'), ['B', 'C', 'A']);
  assert.deepEqual(reordenar(['A', 'B', 'C'], 'C', 'A', 'despues'), ['A', 'C', 'B']);
  assert.deepEqual(reordenar(['A', 'B'], 'A', 'A', 'despues'), ['A', 'B']);
});

test('antesDeCual y mitadDeFila', () => {
  assert.equal(antesDeCual(['X', 'Y'], 'X', 'despues'), 'Y');
  assert.equal(antesDeCual(['X', 'Y'], 'Y', 'despues'), null);
  assert.equal(antesDeCual(['X', 'Y'], 'Y', 'antes'), 'Y');
  assert.equal(mitadDeFila(14, { top: 0, height: 40 }), 'antes');
  assert.equal(mitadDeFila(30, { top: 0, height: 40 }), 'despues');
});
