import test from 'node:test';
import assert from 'node:assert/strict';
import { SIN_ENVIO, borrarEnvio, cambiarEnvio, leerEnvio, suscribirEnvios } from './envios-en-curso.js';

test('lo que termina de subirse llega a su producto aunque se mire otro', () => {
  let avisos = 0;
  const soltar = suscribirEnvios(() => { avisos += 1; });
  cambiarEnvio('p:a', { nota: 'Base', subiendo: [{ clave: '1', nombre: 'base.xlsx' }] });
  cambiarEnvio('p:b', { nota: 'Informe' });
  cambiarEnvio('p:a', (e) => ({ subiendo: [], adjuntos: [...e.adjuntos, { id: 'ad-1' }] }));
  assert.deepEqual(leerEnvio('p:a').adjuntos, [{ id: 'ad-1' }]);
  assert.equal(leerEnvio('p:a').nota, 'Base');
  assert.deepEqual(leerEnvio('p:b').adjuntos, []);
  assert.equal(avisos, 3);
  borrarEnvio('p:a');
  assert.equal(leerEnvio('p:a'), SIN_ENVIO);
  assert.equal(leerEnvio('p:b').nota, 'Informe');
  soltar();
});

test('lo escrito y subido sigue ahí después de recargar, y no pasa a otra persona', async () => {
  const m = new Map();
  globalThis.window = { localStorage: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) } };
  try {
    cambiarEnvio('ana:p:a', { nota: 'Base limpia', adjuntos: [{ id: 'ad-1', nombre: 'base.xlsx' }], subiendo: [{ clave: '1' }], abierto: true });
    const otra = await import('./envios-en-curso.js?recargada');
    const leido = otra.leerEnvio('ana:p:a');
    assert.equal(leido.nota, 'Base limpia');
    assert.equal(leido.adjuntos[0].id, 'ad-1');
    assert.deepEqual([leido.subiendo.length, leido.abierto], [0, false]);
    assert.equal(otra.leerEnvio('luis:p:a').nota, '');
    otra.borrarEnvio('ana:p:a');
    assert.equal(m.size, 0);
  } finally { delete globalThis.window; }
});
