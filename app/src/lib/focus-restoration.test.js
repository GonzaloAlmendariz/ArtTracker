import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveConnectedFocusTarget } from './focus-restoration.js';

test('prioriza el disparador conectado y conserva un fallback determinista', () => {
  const trigger = { isConnected: true, focus() {} };
  const fallback = { isConnected: true, focus() {} };

  assert.equal(resolveConnectedFocusTarget(trigger, fallback), trigger);
});

test('omite el disparador eliminado y devuelve el fallback conectado', () => {
  const removedTrigger = { isConnected: false, focus() {} };
  const fallback = { isConnected: true, focus() {} };

  assert.equal(resolveConnectedFocusTarget(removedTrigger, fallback), fallback);
  assert.equal(resolveConnectedFocusTarget(removedTrigger, null), null);
});
