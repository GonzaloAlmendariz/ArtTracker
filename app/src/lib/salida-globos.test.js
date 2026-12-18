import test from 'node:test';
import assert from 'node:assert/strict';
import { destinoDeCopia, esGloboAnimable, necesitaCopia } from './salida-globos.js';

test('la copia de salida solo se usa donde no hay `overlay` (WebKit)', () => {
  assert.equal(necesitaCopia((p) => p === 'overlay'), false);
  assert.equal(necesitaCopia(() => false), true);
  assert.equal(necesitaCopia(undefined), true);
});

test('no se copian avisos, globos marcados ni globos sin tamaño', () => {
  const globo = (attrs = {}) => ({
    getAttribute: (n) => attrs[n] ?? null,
    hasAttribute: (n) => n in attrs,
  });
  const rect = { width: 200, height: 120 };
  assert.equal(esGloboAnimable(globo(), rect), true);
  assert.equal(esGloboAnimable(globo({ role: 'region' }), rect), false);
  assert.equal(esGloboAnimable(globo({ 'data-sin-salida': '' }), rect), false);
  assert.equal(esGloboAnimable(globo(), { width: 0, height: 0 }), false);
});

test('la copia sale del ancestro que desvía `position: fixed` (Safari en iPad)', () => {
  const tema = { nombre: 'tema' };
  const nodo = (nombre, padre) => ({ nombre, parentElement: padre });
  const raiz = nodo('raiz', null);
  const consulta = nodo('consulta', raiz);
  const barra = nodo('barra', consulta);
  const globo = { parentElement: barra, closest: () => tema };
  assert.equal(destinoDeCopia(globo, () => false), null);
  assert.equal(destinoDeCopia(globo, (a) => a.nombre === 'consulta'), tema);
});
