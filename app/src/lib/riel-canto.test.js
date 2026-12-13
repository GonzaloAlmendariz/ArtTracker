import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { trazoRielC } from './riel-c.js';

// Con las secciones cerradas el canto es una recta vertical: su caja no tiene
// ancho, así que el degradado del canto tiene que ir en coordenadas de la
// superficie (userSpaceOnUse) para que se pinte.
test('el canto cerrado es una recta y su degradado no depende de la caja', () => {
  const { borde } = trazoRielC({ riel: 68, ancho: 0, arriba: 0, alto: 0, total: 900, concava: 8, convexa: 12 });
  assert.match(borde, /^M67\.5 0V900$/);
  const jsx = readFileSync(new URL('../components/RielC.jsx', import.meta.url), 'utf8');
  const canto = jsx.match(/<linearGradient id="riel-canto"[^>]*>/)?.[0] ?? '';
  assert.match(canto, /gradientUnits="userSpaceOnUse"/);
  assert.match(canto, /y2="100%"/);
});
