import test from 'node:test';
import assert from 'node:assert/strict';
import { periodosDe, periodosDelDia, periodosEnRango, mapaDePeriodos, esFechaMarcada, normalizarPeriodo } from './periodos.js';
import * as mut from './mutators.js';

const data = { periodos: [
  { id: 'p1', nombre: 'Baja carga', inicio: '2026-12-21', fin: '2027-01-10' },
  { id: 'p2', nombre: 'Volvemos', inicio: '2027-01-11', fin: '2027-01-11' },
  { id: 'p3', nombre: '', inicio: '2027-01-01' },
] };

test('periodos: sin nombre no cuentan; un día es una fecha marcada', () => {
  assert.deepEqual(periodosDe(data).map((p) => p.id), ['p1', 'p2']);
  assert.equal(esFechaMarcada(periodosDe(data)[1]), true);
  assert.equal(normalizarPeriodo({ nombre: 'X', inicio: '2027-01-05', fin: '2027-01-01' }).fin, '2027-01-05');
});

test('periodos: por día y por rango', () => {
  assert.deepEqual(periodosDelDia(data, '2026-12-31').map((p) => p.id), ['p1']);
  assert.deepEqual(periodosDelDia(data, '2027-01-11').map((p) => p.id), ['p2']);
  assert.deepEqual(periodosEnRango(data, '2027-01-05', '2027-01-20').map((p) => p.id), ['p1', 'p2']);
  assert.equal(mapaDePeriodos(data, ['2026-12-20', '2026-12-21']).has('2026-12-20'), false);
});

test('periodos: marcar, cambiar y quitar', () => {
  let d = mut.marcarPeriodo({ nombre: ' Baja carga ', inicio: '2026-12-21', fin: '2027-01-10' })({});
  assert.equal(d.periodos.length, 1);
  assert.equal(d.periodos[0].nombre, 'Baja carga');
  const id = d.periodos[0].id;
  d = mut.marcarPeriodo({ id, nombre: 'Vacaciones', inicio: '2026-12-21', fin: '2027-01-08' })(d);
  assert.deepEqual([d.periodos.length, d.periodos[0].nombre, d.periodos[0].fin], [1, 'Vacaciones', '2027-01-08']);
  assert.equal(mut.marcarPeriodo({ nombre: '', inicio: '2026-12-21' })(d), d);
  d = mut.quitarPeriodo(id)(d);
  assert.equal(d.periodos.length, 0);
});
