import test from 'node:test';
import assert from 'node:assert/strict';
import { piezasDeNota } from './texto-corto.js';

test('una nota en oración se dice en piezas sin punto final', () => {
  assert.deepEqual(piezasDeNota('Debía llegar el 1 oct; insiste o mueve la fecha.'), ['Debía llegar el 1 oct', 'Insiste o mueve la fecha']);
  assert.deepEqual(piezasDeNota('Semana del 12 oct: 13 días (8 de más). Un ajuste libera 5 días.'), ['Semana del 12 oct: 13 días (8 de más)', 'Un ajuste libera 5 días']);
  assert.deepEqual(piezasDeNota('Faltan 7 días.'), ['Faltan 7 días']);
  // La hora no se parte.
  assert.deepEqual(piezasDeNota('Empieza a las 09:00 a. m. en la sala.'), ['Empieza a las 09:00 a. m. en la sala']);
  assert.deepEqual(piezasDeNota(''), []);
});
