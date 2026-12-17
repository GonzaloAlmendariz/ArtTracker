import test from 'node:test';
import assert from 'node:assert/strict';
import { salirYAplicar, vecinaEnfocable } from './salida.js';

function fila({ controles = {}, siguiente = null, anterior = null } = {}) {
  const atributos = new Map();
  return {
    nextElementSibling: siguiente, previousElementSibling: anterior,
    querySelector: (sel) => controles[sel] ?? null,
    contains: () => false,
    hasAttribute: (k) => atributos.has(k),
    setAttribute: (k, v) => atributos.set(k, v),
  };
}

test('el foco pasa al mismo control de la fila siguiente, o al primero que tenga', () => {
  const hecho = { nombre: 'hecho' }; const abrir = { nombre: 'abrir' };
  const siguiente = fila({ controles: { '.hecho': hecho, 'button:not(:disabled), a[href], [tabindex="0"]': abrir } });
  assert.equal(vecinaEnfocable(fila({ siguiente }), '.hecho'), hecho);
  assert.equal(vecinaEnfocable(fila({ siguiente }), '.otro'), abrir);
});

test('si era la última fila, el foco sube a la anterior', () => {
  const abrir = { nombre: 'abrir' };
  const anterior = fila({ controles: { 'button:not(:disabled), a[href], [tabindex="0"]': abrir } });
  assert.equal(vecinaEnfocable(fila({ anterior })), abrir);
});

test('sin fila aplica al momento', () => {
  let aplicado = 0;
  salirYAplicar(null, () => { aplicado += 1; });
  assert.equal(aplicado, 1);
});

test('un doble toque sobre una fila que ya sale no aplica dos veces', () => {
  let aplicado = 0;
  const f = fila(); f.setAttribute('data-saliendo', '');
  salirYAplicar(f, () => { aplicado += 1; });
  assert.equal(aplicado, 0);
});
