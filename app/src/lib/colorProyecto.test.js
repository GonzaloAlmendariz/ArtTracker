import test from 'node:test';
import assert from 'node:assert/strict';
import { colorPintado, TONOS_PINTADOS } from './colorProyecto.js';
import { PALETA_ASIGNABLE } from './domain.js';

test('cada tono de la paleta asignable tiene su tono pintado', () => {
  for (const { hex } of PALETA_ASIGNABLE) assert.ok(TONOS_PINTADOS[hex], hex);
});

test('el color guardado se pinta en su tono sin importar mayúsculas', () => {
  assert.equal(colorPintado('#2563EB'), '#3A5E9E');
  assert.equal(colorPintado('#2563eb'), '#3A5E9E');
});

test('lo que no es un hex pasa tal cual', () => {
  assert.equal(colorPintado(undefined), undefined);
  assert.equal(colorPintado(null), null);
  assert.equal(colorPintado('var(--primary)'), 'var(--primary)');
});

test('un hex fuera de la paleta se apaga dentro de la misma familia', () => {
  const pintado = colorPintado('#FF0000');
  assert.match(pintado, /^#[0-9A-F]{6}$/);
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(pintado.slice(i, i + 2), 16));
  assert.ok(r > g && r > b, 'sigue siendo rojo');
  assert.ok(r - Math.min(g, b) < 160, 'con menos croma que el original');
});
