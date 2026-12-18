import test from 'node:test';
import assert from 'node:assert/strict';
import { debeAnimarse } from './salida-dialogos.js';

test('solo sale animado un diálogo que se llegó a medir con tamaño', () => {
  assert.equal(debeAnimarse(undefined), false);
  assert.equal(debeAnimarse({ rect: { width: 0, height: 300 } }), false);
  assert.equal(debeAnimarse({ rect: { width: 560, height: 420 } }), true);
});
