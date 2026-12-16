import test from 'node:test';
import assert from 'node:assert/strict';
import { MARCAS, esMarca, marcaDe, marcaDeMensaje } from './chat-marcas.js';

test('marcas del chat: cinco tonos y los mensajes urgentes de antes', () => {
  assert.equal(MARCAS.length, 5);
  assert.ok(esMarca('nota'));
  assert.ok(!esMarca('peligro'));
  assert.ok(!esMarca(null));
  assert.equal(marcaDe('consejo').nombre, 'Consejo');
  assert.equal(marcaDeMensaje({ marca: 'advertencia' }), 'advertencia');
  assert.equal(marcaDeMensaje({ urgente: true }), 'urgente');
  assert.equal(marcaDeMensaje({ texto: 'hola' }), null);
});
