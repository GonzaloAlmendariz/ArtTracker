import test from 'node:test';
import assert from 'node:assert/strict';
import { enMilesimas } from './duracion-css.js';

test('la misma duración vale en milésimas o en segundos', () => {
  assert.equal(enMilesimas('300ms'), 300);
  assert.equal(enMilesimas('.3s'), 300);
  assert.equal(enMilesimas(' 0.18s '), 180);
  assert.equal(enMilesimas(''), 0);
});
