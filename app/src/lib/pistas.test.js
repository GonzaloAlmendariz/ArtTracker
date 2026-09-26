import test from 'node:test';
import assert from 'node:assert/strict';
import { PISTAS_KEY, marcarPistaVista, pistasVistas } from './pistas.js';

const memoria = (inicial = {}) => {
  const datos = { ...inicial };
  return { getItem: (k) => datos[k] ?? null, setItem: (k, v) => { datos[k] = String(v); }, datos };
};

test('pistasVistas tolera vacío, JSON roto y valores ajenos', () => {
  assert.deepStrictEqual([...pistasVistas(memoria())], []);
  assert.deepStrictEqual([...pistasVistas(memoria({ [PISTAS_KEY]: '{roto' }))], []);
  assert.deepStrictEqual([...pistasVistas(memoria({ [PISTAS_KEY]: '["plan", 3, null]' }))], ['plan']);
  assert.deepStrictEqual([...pistasVistas(null)], []);
});

test('marcarPistaVista la recuerda sin duplicar', () => {
  const storage = memoria();
  marcarPistaVista(storage, 'plan');
  marcarPistaVista(storage, 'plan');
  marcarPistaVista(storage, 'cronograma');
  assert.deepStrictEqual(JSON.parse(storage.datos[PISTAS_KEY]), ['plan', 'cronograma']);
  const rota = { getItem: () => null, setItem: () => { throw new Error('lleno'); } };
  assert.deepStrictEqual([...marcarPistaVista(rota, 'plan')], ['plan']);
});
