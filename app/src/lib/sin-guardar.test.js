import test from 'node:test';
import assert from 'node:assert/strict';
import { sinGuardar } from './sin-guardar.js';

test('lo que se dejó a medias espera una respuesta y no se repite', () => {
  let avisos = 0;
  const soltar = sinGuardar.escuchar(() => { avisos += 1; });
  sinGuardar.dejar({ clave: 'micro:1', nombre: 'Piloto', borrador: { nombre: 'Piloto 2' } });
  sinGuardar.dejar({ clave: 'micro:2', nombre: 'Base', borrador: { nombre: 'Base 2' } });
  sinGuardar.dejar({ clave: 'micro:1', nombre: 'Piloto', borrador: { nombre: 'Piloto 3' } });
  assert.deepEqual(sinGuardar.leer().map((p) => p.borrador.nombre), ['Base 2', 'Piloto 3']);
  assert.deepEqual(sinGuardar.borradorDe('micro:1'), { nombre: 'Piloto 3' });
  sinGuardar.quitar('micro:1');
  sinGuardar.quitar('micro:1');
  assert.equal(sinGuardar.borradorDe('micro:1'), null);
  assert.equal(avisos, 4);
  soltar();
  sinGuardar.quitar('micro:2');
  assert.equal(avisos, 4);
});
