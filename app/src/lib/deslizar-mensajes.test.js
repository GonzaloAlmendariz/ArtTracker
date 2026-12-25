import test from 'node:test';
import assert from 'node:assert/strict';
import { desplazamiento, faltaParaElFinal } from './deslizar-mensajes.js';

test('lo anterior sube lo que ocupa lo nuevo, nunca más que la ventana', () => {
  assert.equal(desplazamiento(12, 68, 600), 56);
  assert.equal(desplazamiento(12, 12, 600), 0);
  assert.equal(desplazamiento(12, 4, 600), 0);
  assert.equal(desplazamiento(12, 900, 600), 0);
  assert.equal(desplazamiento(12, 68, 0), 0);
});

test('mientras las filas se deslizan, quien miraba el final sigue en el final', () => {
  // 82 px de más en scrollHeight, por las filas corridas hacia abajo.
  const lista = { scrollHeight: 1082, scrollTop: 600, clientHeight: 400, offsetTop: 50, clientTop: 0 };
  assert.equal(faltaParaElFinal(lista, { offsetParent: {}, offsetTop: 1050, offsetHeight: 0 }), 0);
  assert.equal(faltaParaElFinal({ ...lista, scrollTop: 300 }, { offsetParent: {}, offsetTop: 1050, offsetHeight: 0 }), 300);
  assert.equal(faltaParaElFinal(lista, { offsetParent: lista, offsetTop: 1000, offsetHeight: 0 }), 0);
});
