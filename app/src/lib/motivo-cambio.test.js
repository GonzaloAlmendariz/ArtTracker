import test from 'node:test';
import assert from 'node:assert/strict';
import { componerMotivo, leerMotivo, motivoValido, pideMotivoCambio, pideMotivoFechaEntregable } from './motivo-cambio.js';

test('el motivo de un cambio oficial se elige entre dos tipos y admite un detalle (dueño, 1 oct)', () => {
  assert.equal(componerMotivo('Acuerdo con el cliente', ' reunión del 29 set '), 'Acuerdo con el cliente: reunión del 29 set');
  assert.equal(componerMotivo('Actualización de fechas pactadas', ''), 'Actualización de fechas pactadas');
  assert.deepEqual(leerMotivo('Acuerdo con el cliente: reunión del 29 set'), { tipo: 'Acuerdo con el cliente', detalle: 'reunión del 29 set', enlace: '' });
  assert.deepEqual(leerMotivo('el cliente pidió más tiempo'), { tipo: null, detalle: 'el cliente pidió más tiempo', enlace: '' });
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
  // Una micro interna que lleva una entrega al cliente mueve esa fecha.
  const conEntrega = { ...proyecto, entregables: [{ id: 'e1', microId: 'mi-1', clase: 'cliente' }, { id: 'e2', macroId: 'm-2' }] };
  assert.equal(pideMotivoCambio(conEntrega, { id: 'mi-1' }, 'micro'), true);
  assert.equal(pideMotivoCambio(conEntrega, { id: 'm-2' }, 'macro'), false);
});

test('la fecha de un entregable pide motivo si él es oficial o si mueve una actividad oficial', () => {
  const proyecto = { id: 'p1', cronogramaBaseline: { items: [{ kind: 'macro', id: 'm-base' }] } };
  const data = { macros: [{ id: 'm-base' }, { id: 'm-interna' }], micros: [{ id: 'mi-imp', importSource: { importId: 'i' } }] };
  assert.equal(pideMotivoFechaEntregable(data, proyecto, { id: 'e1', clase: 'cliente' }), true);
  assert.equal(pideMotivoFechaEntregable(data, proyecto, { id: 'e2', macroId: 'm-base' }), true);
  assert.equal(pideMotivoFechaEntregable(data, proyecto, { id: 'e3', microId: 'mi-imp' }), true);
  assert.equal(pideMotivoFechaEntregable(data, proyecto, { id: 'e4', macroId: 'm-interna' }), false);
  assert.equal(pideMotivoFechaEntregable(data, proyecto, { id: 'e5' }), false);
  assert.equal(pideMotivoFechaEntregable(data, proyecto, null), false);
});
