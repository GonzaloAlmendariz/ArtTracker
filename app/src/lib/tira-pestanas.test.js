import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { corrimientoDeTira } from './tira-pestanas.js';

// Proyectos › Todos · Cronograma general · Coordinación a 358 px.
const items = [{ inicio: 0, ancho: 140 }, { inicio: 140, ancho: 170 }, { inicio: 310, ancho: 120 }];

test('si todo cabe, la tira no se corre', () => {
  assert.equal(corrimientoDeTira({ items: [{ inicio: 0, ancho: 100 }, { inicio: 100, ancho: 90 }], activa: 1, anchoVisible: 358 }), 0);
});

test('la activa a la vista no mueve la tira', () => {
  assert.equal(corrimientoDeTira({ items, activa: 1, anchoVisible: 358, actual: 0 }), 0);
});

test('la tira arranca en el borde de una pestaña entera, sin astilla', () => {
  const largos = [...items, { inicio: 430, ancho: 110 }, { inicio: 540, ancho: 100 }];
  const corrimiento = corrimientoDeTira({ items: largos, activa: 2, anchoVisible: 358 });
  assert.ok(largos.some((it) => it.inicio === corrimiento), `corrimiento ${corrimiento} parte una pestaña`);
  assert.ok(corrimiento <= 310 && 310 + 120 <= corrimiento + 358, 'la activa queda entera a la vista');
});

test('cerca del final la tira no se pasa de su último borde', () => {
  // Proyectos real a 298 px: Todos 141, Cronograma 143, Coordinación 102, Indicadores 92.
  const reales = [{ inicio: 0, ancho: 141 }, { inicio: 145, ancho: 143 }, { inicio: 292, ancho: 102 }, { inicio: 429, ancho: 92 }];
  assert.equal(corrimientoDeTira({ items: reales, activa: 2, anchoVisible: 298 }), 145);
});

test('la última pestaña queda entera, con la tira en su final', () => {
  const notas = [{ inicio: 0, ancho: 80 }, { inicio: 80, ancho: 116 }, { inicio: 196, ancho: 86 }, { inicio: 282, ancho: 150 }];
  assert.equal(corrimientoDeTira({ items: notas, activa: 3, anchoVisible: 346 }), 86);
});

test('si ningún borde sirve, la tira llega a su final', () => {
  assert.equal(corrimientoDeTira({ items: [{ inicio: 0, ancho: 200 }, { inicio: 200, ancho: 300 }], activa: 1, anchoVisible: 320 }), 180);
});

test('PestanasDestino usa el corrimiento sin astilla', () => {
  const fuente = readFileSync(new URL('../components/PestanasDestino.jsx', import.meta.url), 'utf8');
  assert.match(fuente, /corrimientoDeTira\(/);
});
