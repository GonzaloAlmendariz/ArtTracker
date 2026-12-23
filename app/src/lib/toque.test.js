import test from 'node:test';
import assert from 'node:assert/strict';
import { ignorarRestoDelToque } from './toque.js';

const ventanaFalsa = () => Object.assign(new EventTarget(), { setTimeout: () => 1, clearTimeout: () => {} });
const llega = (ventana, tipo) => {
  const evento = new Event(tipo, { cancelable: true });
  ventana.dispatchEvent(evento);
  return !evento.defaultPrevented;
};

test('el toque que abre algo no pulsa lo que aparece debajo', () => {
  const ventana = ventanaFalsa();
  ignorarRestoDelToque(ventana);
  for (const tipo of ['touchend', 'mousedown', 'mouseup', 'click']) assert.equal(llega(ventana, tipo), false, tipo);
  assert.equal(llega(ventana, 'click'), true);
});

test('el toque siguiente cuenta, aunque sea enseguida', () => {
  const ventana = ventanaFalsa();
  ignorarRestoDelToque(ventana);
  llega(ventana, 'pointerdown');
  assert.equal(llega(ventana, 'click'), true);
});
