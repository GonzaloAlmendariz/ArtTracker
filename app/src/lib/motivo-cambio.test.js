import test from 'node:test';
import assert from 'node:assert/strict';
import { componerMotivo, leerMotivo, motivoValido, pideMotivoCambio } from './motivo-cambio.js';

test('el motivo de un cambio oficial se elige entre dos tipos y admite un detalle (dueño, 1 oct)', () => {
  assert.equal(componerMotivo('Acuerdo con el cliente', ' reunión del 29 set '), 'Acuerdo con el cliente: reunión del 29 set');
  assert.equal(componerMotivo('Actualización de fechas pactadas', ''), 'Actualización de fechas pactadas');
  assert.deepEqual(leerMotivo('Acuerdo con el cliente: reunión del 29 set'), { tipo: 'Acuerdo con el cliente', detalle: 'reunión del 29 set' });
  assert.deepEqual(leerMotivo('el cliente pidió más tiempo'), { tipo: null, detalle: 'el cliente pidió más tiempo' });
  assert.equal(motivoValido('Actualización de fechas pactadas'), true);
  assert.equal(motivoValido('texto libre'), false);
  assert.equal(motivoValido(''), false);
});

test('solo lo oficial pide motivo', () => {
  const proyecto = { id: 'p1', cronogramaBaseline: { items: [{ kind: 'macro', id: 'm-base' }] } };
  assert.equal(pideMotivoCambio(proyecto, { id: 'm-base' }, 'macro'), true);
  assert.equal(pideMotivoCambio(proyecto, { id: 'm-nueva' }, 'macro'), false);
  assert.equal(pideMotivoCambio(proyecto, { id: 'm-imp', importSource: { importId: 'i' } }, 'macro'), true);
  assert.equal(pideMotivoCambio(proyecto, null, 'macro'), false);
});
