import test from 'node:test';
import assert from 'node:assert/strict';
import { activityFieldLabel, activityFieldValidity } from './schedule-import-accessibility.js';

test('nombra cada control por campo y procedencia estable de la fila', () => {
  const activity = { key: 'Cronograma:14', row: 14 };
  assert.equal(activityFieldLabel('Nombre', activity), 'Nombre de la actividad, fila 14');
  assert.equal(activityFieldLabel('Crear entregable', activity), 'Crear entregable de la actividad, fila 14');
  assert.equal(activityFieldLabel('Fin', { key: 'sin-fila' }), 'Fin de la actividad, registro sin-fila');
});

test('marca vacíos e intervalos invertidos sin ocultar campos válidos', () => {
  assert.deepEqual(activityFieldValidity({ name: ' Campo ', phase: 'Recojo', start: '2026-07-20', end: '2026-07-22' }), {
    name: true, phase: true, start: true, end: true,
  });
  assert.deepEqual(activityFieldValidity({ name: ' ', phase: '', start: '2026-07-23', end: '2026-07-22' }), {
    name: false, phase: false, start: false, end: false,
  });
});
