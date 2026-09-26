import test from 'node:test';
import assert from 'node:assert/strict';
import { actualizarTitulo, estaCortado } from './texto-cortado.js';

// Elemento mínimo: atributos, dataset, medidas y estilo propio.
function nodo({ texto = '', estilo = {}, medidas = {}, atributos = {}, padre = null } = {}) {
  const attrs = { ...atributos };
  const el = {
    nodeType: 1,
    parentElement: padre,
    innerText: texto,
    dataset: {},
    estilo: { textOverflow: 'clip', webkitLineClamp: 'none', ...estilo },
    scrollWidth: 100,
    clientWidth: 100,
    scrollHeight: 20,
    clientHeight: 20,
    ...medidas,
    getAttribute: (n) => attrs[n] ?? null,
    hasAttribute: (n) => n in attrs,
    setAttribute: (n, v) => { attrs[n] = v; },
    removeAttribute: (n) => { delete attrs[n]; },
    closest(selector) {
      for (let n = el; n; n = n.parentElement) {
        if (selector === '[data-titulo-cortado]' && n.dataset.tituloCortado !== undefined) return n;
      }
      return null;
    },
  };
  return el;
}
const vista = { getComputedStyle: (el) => el.estilo };
const cortado = (props = {}) => nodo({
  texto: 'Encuesta de satisfacción ciudadana',
  estilo: { textOverflow: 'ellipsis' },
  medidas: { scrollWidth: 240, clientWidth: 120 },
  ...props,
});

test('estaCortado distingue elipsis de una línea y recorte de varias', () => {
  assert.equal(estaCortado({ textOverflow: 'ellipsis', scrollWidth: 240, clientWidth: 120 }), true);
  assert.equal(estaCortado({ textOverflow: 'ellipsis', scrollWidth: 121, clientWidth: 120 }), false);
  assert.equal(estaCortado({ textOverflow: 'clip', scrollWidth: 240, clientWidth: 120 }), false);
  assert.equal(estaCortado({ lineClamp: '2', scrollHeight: 60, clientHeight: 40 }), true);
  assert.equal(estaCortado({ lineClamp: 'none', textOverflow: 'clip', scrollHeight: 60, clientHeight: 40 }), false);
});

test('pone el texto completo solo cuando el texto se corta, también desde un hijo', () => {
  const el = cortado();
  assert.equal(actualizarTitulo(el, vista), 'Encuesta de satisfacción ciudadana');
  assert.equal(el.getAttribute('title'), 'Encuesta de satisfacción ciudadana');

  const entero = nodo({ texto: 'Corto', estilo: { textOverflow: 'ellipsis' } });
  assert.equal(actualizarTitulo(entero, vista), null);
  assert.equal(entero.getAttribute('title'), null);

  const padre = cortado();
  const hijo = nodo({ texto: 'Encuesta', padre });
  actualizarTitulo(hijo, vista);
  assert.equal(padre.getAttribute('title'), 'Encuesta de satisfacción ciudadana');
});

test('no pisa una ayuda existente y quita el suyo cuando el texto vuelve a caber', () => {
  const conTitulo = cortado({ atributos: { title: 'Encuesta de satisfacción ciudadana · SAT-2026' } });
  assert.equal(actualizarTitulo(conTitulo, vista), null);
  assert.equal(conTitulo.getAttribute('title'), 'Encuesta de satisfacción ciudadana · SAT-2026');

  const boton = nodo({ atributos: { 'aria-describedby': 'ayuda-1' } });
  assert.equal(actualizarTitulo(cortado({ padre: boton }), vista), null);

  const el = cortado();
  actualizarTitulo(el, vista);
  el.clientWidth = 400;
  assert.equal(actualizarTitulo(el, vista), null);
  assert.equal(el.getAttribute('title'), null);
  assert.equal(el.dataset.tituloCortado, undefined);
});
