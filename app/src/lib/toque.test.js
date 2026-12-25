import test from 'node:test';
import assert from 'node:assert/strict';
import { ignorarRestoDelToque, ignorarSegundoClic, ignorarToqueRepetido } from './toque.js';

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

test('un segundo Enter tampoco, y las demás teclas sí llegan', () => {
  const ventana = ventanaFalsa();
  ignorarSegundoClic(ventana);
  const tecla = (key) => {
    const evento = Object.assign(new Event('keydown', { cancelable: true }), { key });
    ventana.dispatchEvent(evento);
    return !evento.defaultPrevented;
  };
  assert.equal(tecla('Enter'), false);
  assert.equal(tecla('Escape'), true);
});

test('al abrir una ventana, el toque repetido en el mismo lugar no marca lo de adentro', () => {
  const toca = (ventana, x, y) => {
    const evento = Object.assign(new Event('click', { cancelable: true }), { clientX: x, clientY: y });
    ventana.dispatchEvent(evento);
    return !evento.defaultPrevented;
  };
  const ventana = ventanaFalsa();
  ignorarToqueRepetido(ventana, { x: 40, y: 300, t: 1000 }, 1050);
  assert.equal(toca(ventana, 44, 305), false);
  assert.equal(toca(ventana, 200, 500), true, 'otro botón sí responde');

  const tarde = ventanaFalsa();
  ignorarToqueRepetido(tarde, { x: 40, y: 300, t: 1000 }, 2000);
  assert.equal(toca(tarde, 40, 300), true, 'la ventana no la abrió ese toque');
});
