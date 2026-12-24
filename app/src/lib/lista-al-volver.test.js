import test from 'node:test';
import assert from 'node:assert/strict';
import { guardarLista, leerLista } from './lista-al-volver.js';

const almacen = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

test('al volver, la lista recupera lo abierto; al entrar por el menú empieza de cero', () => {
  const a = almacen();
  guardarLista('hoy', { verTodo: ['atrasado'], dia: '2026-12-28', visitada: 'x' }, a);
  assert.deepEqual(leerLista('hoy', { volviendo: true }, a), { verTodo: ['atrasado'], dia: '2026-12-28', visitada: 'x' });
  assert.deepEqual(leerLista('hoy', { volviendo: false }, a), {});
  assert.deepEqual(leerLista('otra', { volviendo: true }, a), {});
});

test('un recuerdo dañado no impide abrir la lista', () => {
  assert.deepEqual(leerLista('hoy', { volviendo: true }, { getItem: () => '{' }), {});
  assert.deepEqual(leerLista('hoy', { volviendo: true }, { getItem: () => { throw new Error('bloqueado'); } }), {});
});
