import test from 'node:test';
import assert from 'node:assert/strict';
import { ignorarRestoDelToque, ignorarSegundoClic } from './toque.js';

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

test('el segundo clic de un doble clic no cae en lo que quedó detrás', () => {
  const ventana = ventanaFalsa();
  let pasar;
  ventana.setTimeout = (f) => { pasar = f; };
  ignorarSegundoClic(ventana);
  for (const tipo of ['pointerdown', 'mousedown', 'click', 'dblclick']) assert.equal(llega(ventana, tipo), false, tipo);
  pasar();
  assert.equal(llega(ventana, 'click'), true);
});
