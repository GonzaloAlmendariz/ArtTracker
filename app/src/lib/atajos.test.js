import test from 'node:test';
import assert from 'node:assert/strict';
import { GRUPOS_ATAJOS, pideAyudaDeAtajos, textoTecla } from './atajos.js';

const evento = (key, target = null, extra = {}) => ({ key, target: target ?? { closest: () => null }, ...extra });
const doc = (abierto) => ({ querySelector: () => (abierto ? {} : null) });

test('«?» pide la ayuda fuera de campos y sin otro diálogo abierto', () => {
  assert.equal(pideAyudaDeAtajos(evento('?'), doc(false)), true);
  assert.equal(pideAyudaDeAtajos(evento('?', { closest: () => ({}) }), doc(false)), false, 'mientras se escribe');
  assert.equal(pideAyudaDeAtajos(evento('?'), doc(true)), false, 'con un diálogo abierto');
  assert.equal(pideAyudaDeAtajos(evento('?', null, { metaKey: true }), doc(false)), false);
  assert.equal(pideAyudaDeAtajos(evento('k'), doc(false)), false);
});

test('la lista de atajos tiene grupos con teclas y descripción, y mod según el sistema', () => {
  assert.ok(GRUPOS_ATAJOS.length >= 4);
  for (const grupo of GRUPOS_ATAJOS) for (const a of grupo.atajos) assert.ok(a.teclas.length && a.que);
  assert.equal(textoTecla('mod', true), '⌘');
  assert.equal(textoTecla('mod', false), 'Ctrl');
});
