import test from 'node:test';
import assert from 'node:assert/strict';
import { idsRecienAgregados } from './recien-agregados.js';

test('la primera vez que se arma la lista no marca nada', () => {
  assert.deepEqual(idsRecienAgregados(null, ['a', 'b']), []);
});

test('marca el id que no estaba en la lista anterior', () => {
  assert.deepEqual(idsRecienAgregados(new Set(['a', 'b']), ['a', 'b', 'c']), ['c']);
});

test('el primer elemento de una lista vacía también llega con marca', () => {
  assert.deepEqual(idsRecienAgregados(new Set(), ['a']), ['a']);
});

test('un cambio de contexto (ningún id en común) no es «agregado»', () => {
  assert.deepEqual(idsRecienAgregados(new Set(['a', 'b']), ['x']), []);
});

test('una carga en lote no marca fila por fila', () => {
  assert.deepEqual(idsRecienAgregados(new Set(['a']), ['a', 'b', 'c', 'd', 'e']), []);
  assert.deepEqual(idsRecienAgregados(new Set(['a']), ['a', 'b', 'c', 'd', 'e'], { tope: 5 }), ['b', 'c', 'd', 'e']);
});

test('quitar o reordenar no marca nada', () => {
  assert.deepEqual(idsRecienAgregados(new Set(['a', 'b', 'c']), ['c', 'a']), []);
});
