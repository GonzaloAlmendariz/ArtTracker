import test from 'node:test';
import assert from 'node:assert/strict';
import { destinoDeRescate, recordar } from './rescate-foco.js';

const cuerpo = { nombre: 'body' };
const contenido = { nombre: 'main' };
function nodo({ conectado = true, enfocable = null, esEnfocable = false, enCapa = false, fila = null } = {}) {
  return {
    isConnected: conectado,
    matches: () => esEnfocable,
    querySelector: () => enfocable,
    closest: (sel) => (sel.includes('dialog') ? (enCapa ? {} : null) : fila),
  };
}

test('dentro de un diálogo o menú no se recuerda nada', () => {
  assert.equal(recordar(nodo({ enCapa: true })), null);
});

test('si el control desapareció y el foco cayó al body, va a la fila siguiente', () => {
  const boton = { nombre: 'siguiente' };
  const siguiente = nodo({ enfocable: boton });
  const control = nodo({ conectado: false });
  assert.equal(destinoDeRescate({ control, siguiente, anterior: null }, cuerpo, cuerpo, contenido), boton);
});

test('sin vecinas, al contenido', () => {
  const control = nodo({ conectado: false });
  assert.equal(destinoDeRescate({ control, siguiente: null, anterior: null }, null, cuerpo, contenido), contenido);
});

test('no toca nada si el control sigue o si el foco ya está en otro lado', () => {
  assert.equal(destinoDeRescate({ control: nodo() }, cuerpo, cuerpo, contenido), null);
  assert.equal(destinoDeRescate({ control: nodo({ conectado: false }) }, { otro: true }, cuerpo, contenido), null);
});
