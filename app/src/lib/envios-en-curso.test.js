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
