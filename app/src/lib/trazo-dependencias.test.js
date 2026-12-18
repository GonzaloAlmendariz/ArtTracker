import test from 'node:test';
import assert from 'node:assert/strict';
import { ENTRADA, puntosDependencia, trazoRedondeado } from './trazo-dependencias.js';

// Barra de 12 px de alto centrada en `y`, en una fila de 20 px.
const barra = (izq, der, y) => ({ izq, der, y, arriba: y - 6, abajo: y + 6, alto: y - 10, bajo: y + 10 });

test('hacia adelante nace bajo el final de la barra y entra por la izquierda', () => {
  const puntos = puntosDependencia(barra(40, 100, 20), barra(200, 260, 80));
  assert.deepEqual(puntos, [[92, 29], [92, 80], [197, 80]]);
});

test('subiendo, nace sobre la barra', () => {
  const puntos = puntosDependencia(barra(40, 100, 80), barra(200, 260, 20));
  assert.deepEqual(puntos[0], [92, 71]);
});

test('en una barra corta nace en su centro', () => {
  assert.equal(puntosDependencia(barra(40, 50, 20), barra(200, 260, 80))[0][0], 45);
});

test('hacia atrás rodea por el borde de la fila de la sucesora, sin cruzar barras', () => {
  const puntos = puntosDependencia(barra(100, 200, 20), barra(120, 180, 80));
  assert.deepEqual(puntos, [[192, 29], [192, 70], [117 - ENTRADA, 70], [117 - ENTRADA, 80], [117, 80]]);
});

test('en la misma fila va recto desde el final si hay espacio', () => {
  assert.deepEqual(puntosDependencia(barra(10, 30, 5), barra(60, 90, 5)), [[33, 5], [57, 5]]);
});

test('el trazo redondea esquinas sin pasarse del tramo más corto', () => {
  const d = trazoRedondeado([[0, 0], [10, 0], [10, 4], [30, 4]], 5);
  assert.equal(d, 'M 0 0 L 8 0 Q 10 0 10 2 L 10 2 Q 10 4 12 4 L 30 4');
  assert.equal(trazoRedondeado([[0, 0], [20, 0]]), 'M 0 0 L 20 0');
});

test('sucesora pegada: L limpia que nace más atrás bajo la predecesora', () => {
  // Dos cápsulas de un día contiguas (20 px cada una).
  const puntos = puntosDependencia(barra(40, 60, 20), barra(62, 82, 50));
  assert.deepEqual(puntos, [[45, 29], [45, 50], [59, 50]]);
});
