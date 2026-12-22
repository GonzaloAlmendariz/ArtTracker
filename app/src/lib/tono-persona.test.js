import test from 'node:test';
import assert from 'node:assert/strict';
import { tonoDePersona } from './tono-persona.js';

test('ocho personas seguidas tienen tonos distintos', () => {
  const tonos = Array.from({ length: 8 }, (_, i) => tonoDePersona(i));
  assert.equal(new Set(tonos).size, 8);
});

test('sin lugar en el equipo o con más de ocho personas siempre hay un tono', () => {
  assert.equal(tonoDePersona(-1), tonoDePersona(0));
  assert.equal(tonoDePersona(8), tonoDePersona(0));
});
