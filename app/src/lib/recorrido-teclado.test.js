import test from 'node:test';
import assert from 'node:assert/strict';
import { filaSiguiente, pideAlternar, teclaSuelta } from './recorrido-teclado.js';

test('las flechas pasan de una fila a otra y se detienen en los extremos', () => {
  assert.equal(filaSiguiente('ArrowDown', 1, 4), 2);
  assert.equal(filaSiguiente('ArrowDown', 3, 4), 3);
  assert.equal(filaSiguiente('ArrowUp', 0, 4), 0);
  assert.equal(filaSiguiente('ArrowDown', -1, 4), 0);
  assert.equal(filaSiguiente('End', 0, 4), 3);
  assert.equal(filaSiguiente('x', 0, 4), -1);
  assert.equal(filaSiguiente('ArrowDown', 0, 0), -1);
});

test('derecha abre lo cerrado e izquierda cierra lo abierto', () => {
  assert.equal(pideAlternar('ArrowRight', false), true);
  assert.equal(pideAlternar('ArrowRight', true), false);
  assert.equal(pideAlternar('ArrowLeft', true), true);
  assert.equal(pideAlternar('ArrowLeft', null), false);
});

const tecla = (key, extra = {}) => ({ key, target: { closest: () => null }, ...extra });
const vacio = { querySelectorAll: () => [] };

test('una tecla suelta no actúa al escribir, con otra tecla ni con un diálogo abierto', () => {
  assert.equal(teclaSuelta(tecla('H'), vacio), 'h');
  assert.equal(teclaSuelta(tecla('ArrowLeft'), vacio), 'ArrowLeft');
  assert.equal(teclaSuelta(tecla('h', { metaKey: true }), vacio), null);
  assert.equal(teclaSuelta(tecla('h', { target: { closest: (s) => s.startsWith('input') } }), vacio), null);
  assert.equal(teclaSuelta(tecla('h'), { querySelectorAll: () => [{ getClientRects: () => [1] }] }), null);
  assert.equal(teclaSuelta(tecla('h'), { querySelectorAll: () => [{ getClientRects: () => [] }] }), 'h');
});
