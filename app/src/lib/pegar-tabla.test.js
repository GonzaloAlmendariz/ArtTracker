import test from 'node:test';
import assert from 'node:assert/strict';
import { celdasALineas, esTablaPegada } from './pegar-tabla.js';

test('las celdas de una hoja de cálculo no se pegan juntas', () => {
  assert.equal(celdasALineas('Actividad\tFin\r\nTrabajo de campo\t\t27/01/2027\r\n'), 'Actividad, Fin\nTrabajo de campo, 27/01/2027');
  assert.equal(celdasALineas('1.\tRevisar tablas'), '1. Revisar tablas');
  assert.ok(esTablaPegada('<table><tr><td>a</td></tr></table>', 'a\tb'));
  assert.ok(!esTablaPegada('<table><tr><td>correo</td></tr></table>', 'correo'));
});
