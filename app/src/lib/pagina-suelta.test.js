import test from 'node:test';
import assert from 'node:assert/strict';
import { soltarPaginaFija } from './pagina-suelta.js';

test('la página se suelta solo cuando no queda ninguna ventana abierta', () => {
  let abierta = true;
  const style = { overflow: 'hidden', position: 'fixed', top: '-240px', left: '0px', right: '0px' };
  const doc = { body: { style }, querySelector: () => (abierta ? {} : null) };
  assert.equal(soltarPaginaFija(doc), false);
  assert.equal(style.top, '-240px');
  abierta = false;
  assert.equal(soltarPaginaFija(doc), true);
  assert.deepEqual(style, { overflow: '', position: '', top: '', left: '', right: '' });
});
