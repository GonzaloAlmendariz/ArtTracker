import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenarFilas, siguienteOrden } from './orden-tabla.js';

const filas = [
  { n: 'Ñandú', v: 10, f: '2026-09-01' },
  { n: 'árbol', v: 2, f: null },
  { n: 'Casa', v: null, f: '2026-01-15' },
  { n: 'barco', v: 2, f: '2026-05-01' },
];
const acc = { n: (x) => x.n, v: (x) => x.v, f: (x) => x.f };

test('ordena texto en español sin tildes ni mayúsculas, estable y con vacíos al final', () => {
  assert.deepEqual(ordenarFilas(filas, { clave: 'n', sentido: 'asc' }, acc).map((x) => x.n), ['árbol', 'barco', 'Casa', 'Ñandú']);
  assert.deepEqual(ordenarFilas(filas, { clave: 'v', sentido: 'asc' }, acc).map((x) => x.n), ['árbol', 'barco', 'Ñandú', 'Casa']);
  assert.deepEqual(ordenarFilas(filas, { clave: 'v', sentido: 'desc' }, acc).map((x) => x.n), ['Ñandú', 'árbol', 'barco', 'Casa']);
  assert.deepEqual(ordenarFilas(filas, { clave: 'f', sentido: 'desc' }, acc).map((x) => x.n), ['Ñandú', 'barco', 'Casa', 'árbol']);
  assert.deepEqual(ordenarFilas(filas, null, acc), filas, 'sin orden conserva el original');
});

test('siguienteOrden alterna el sentido en la misma columna', () => {
  assert.deepEqual(siguienteOrden(null, 'n'), { clave: 'n', sentido: 'asc' });
  assert.deepEqual(siguienteOrden({ clave: 'n', sentido: 'asc' }, 'n'), { clave: 'n', sentido: 'desc' });
  assert.deepEqual(siguienteOrden({ clave: 'n', sentido: 'desc' }, 'v'), { clave: 'v', sentido: 'asc' });
});
