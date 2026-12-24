import test from 'node:test';
import assert from 'node:assert/strict';
import { loQueFalta, loQueSobra } from './destapar.js';

const caja = (bottom, parentElement, extra = {}) => ({ parentElement, overflowY: 'visible', getBoundingClientRect: () => ({ bottom }), ...extra });

test('el hueco de la página cuenta aunque la lista se desplace dentro de otra', (t) => {
  globalThis.getComputedStyle = (el) => ({ overflowY: el.overflowY });
  t.after(() => { delete globalThis.getComputedStyle; });
  const pagina = caja(844, null, { overflowY: 'auto', scrollHeight: 844, clientHeight: 844, scrollTop: 0 });
  // La lista mide lo mismo que su contenido: ahí no sobra nada.
  const lista = caja(674, pagina, { overflowY: 'auto', scrollHeight: 400, clientHeight: 400, scrollTop: 0 });
  const aire = caja(674, lista);
  assert.equal(loQueSobra(aire), 170);
  assert.equal(loQueFalta(caja(280, lista), 287), 5);
  assert.equal(loQueSobra(null), 0);
});
