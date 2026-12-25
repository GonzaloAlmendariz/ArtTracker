import test from 'node:test';
import assert from 'node:assert/strict';
import { anotarCambioPropio, fueCambioPropio } from './cambio-propio.js';

test('lo que llega de otra persona no cuenta como propio', () => {
  assert.equal(fueCambioPropio(), false);
  anotarCambioPropio(1000);
  assert.deepEqual([fueCambioPropio(1050), fueCambioPropio(9000)], [true, false]);
});
