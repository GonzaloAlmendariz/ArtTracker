import test from 'node:test';
import assert from 'node:assert/strict';
import { desplazamiento } from './deslizar-mensajes.js';

test('lo anterior sube lo que ocupa lo nuevo, nunca más que la ventana', () => {
  assert.equal(desplazamiento(12, 68, 600), 56);
  assert.equal(desplazamiento(12, 12, 600), 0);
  assert.equal(desplazamiento(12, 4, 600), 0);
  assert.equal(desplazamiento(12, 900, 600), 0);
  assert.equal(desplazamiento(12, 68, 0), 0);
});
