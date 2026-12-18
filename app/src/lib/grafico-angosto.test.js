import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lienzoApiladas, ANCHO_ANGOSTO } from './grafico-angosto.js';

test('entre 600 px y el ancho base (iPad) el lienzo usa el ancho real con alto mínimo', () => {
  assert.deepEqual(lienzoApiladas({ ancho: 520, anchoBase: 960, altoBase: 140 }).angosto, true);
  assert.deepEqual(lienzoApiladas({ ancho: 700, anchoBase: 960, altoBase: 140 }), { W: 700, alto: 180, angosto: false });
  assert.deepEqual(lienzoApiladas({ ancho: 900, anchoBase: 960, altoBase: 240 }), { W: 900, alto: 240, angosto: false });
  assert.equal(lienzoApiladas({ ancho: ANCHO_ANGOSTO, anchoBase: 960, altoBase: 140 }).angosto, false);
});

test('en pantallas anchas el lienzo usa el ancho real (texto sin agrandar)', () => {
  assert.deepEqual(lienzoApiladas({ ancho: 1370.4, anchoBase: 960, altoBase: 140 }), { W: 1370, alto: 140, angosto: false });
});

test('sin medida todavía, el lienzo base', () => {
  assert.equal(lienzoApiladas({ ancho: 0, anchoBase: 960, altoBase: 140 }).W, 960);
  assert.equal(lienzoApiladas({ ancho: undefined, anchoBase: 960, altoBase: 140 }).W, 960);
});

test('en el teléfono el lienzo mide lo mismo que la pantalla y gana alto', () => {
  assert.deepEqual(lienzoApiladas({ ancho: 332.4, anchoBase: 960, altoBase: 140 }), { W: 332, alto: 208, angosto: true });
  assert.equal(lienzoApiladas({ ancho: 332, anchoBase: 960, altoBase: 240 }).alto, 240);
});

test('BarrasApiladas mide su ancho y usa la cifra corta en el teléfono', () => {
  const fuente = readFileSync(new URL('../components/graficos.jsx', import.meta.url), 'utf8');
  assert.match(fuente, /lienzoApiladas\(/);
  assert.match(fuente, /ResizeObserver/);
  assert.match(fuente, /formatoCorto/);
});
