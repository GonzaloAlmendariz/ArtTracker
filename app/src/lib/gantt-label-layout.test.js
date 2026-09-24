import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUT_ETIQUETA, resolverLayoutEtiqueta } from './gantt-label-layout.js';

const medidas = {
  clientWidth: 120,
  scrollWidth: 120,
  clientHeight: 28,
  scrollHeight: 28,
};

test('mantiene dentro una etiqueta que cabe en una línea', () => {
  assert.equal(resolverLayoutEtiqueta({
    ...medidas,
    kind: 'macro',
    layout: LAYOUT_ETIQUETA.UNA_LINEA,
  }), LAYOUT_ETIQUETA.UNA_LINEA);
});

test('prueba dos líneas cuando una macro desborda en una', () => {
  assert.equal(resolverLayoutEtiqueta({
    ...medidas,
    kind: 'macro',
    layout: LAYOUT_ETIQUETA.UNA_LINEA,
    scrollWidth: 240,
  }), LAYOUT_ETIQUETA.DOS_LINEAS);
});

test('mantiene dentro una macro que cabe en dos líneas', () => {
  assert.equal(resolverLayoutEtiqueta({
    ...medidas,
    kind: 'macro',
    layout: LAYOUT_ETIQUETA.DOS_LINEAS,
  }), LAYOUT_ETIQUETA.DOS_LINEAS);
});

test('mueve fuera una macro que excede dos líneas', () => {
  assert.equal(resolverLayoutEtiqueta({
    ...medidas,
    kind: 'macro',
    layout: LAYOUT_ETIQUETA.DOS_LINEAS,
    scrollHeight: 55,
  }), LAYOUT_ETIQUETA.FUERA);
});

test('mueve fuera una palabra que desborda horizontalmente aun en dos líneas', () => {
  assert.equal(resolverLayoutEtiqueta({
    ...medidas,
    kind: 'macro',
    layout: LAYOUT_ETIQUETA.DOS_LINEAS,
    scrollWidth: 180,
  }), LAYOUT_ETIQUETA.FUERA);
});

test('las micros no aumentan la altura de su fila', () => {
  assert.equal(resolverLayoutEtiqueta({
    ...medidas,
    kind: 'micro',
    layout: LAYOUT_ETIQUETA.UNA_LINEA,
    scrollWidth: 180,
  }), LAYOUT_ETIQUETA.FUERA);
});
