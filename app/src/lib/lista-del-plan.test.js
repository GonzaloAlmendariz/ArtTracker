import test from 'node:test';
import assert from 'node:assert/strict';
import { avanceDeMacro, cifrasDelPlan, fechasDeMicro, ordenPorFecha, partesDelNombre, viernesDe } from './lista-del-plan.js';

test('hasta el viernes: el de la semana, y en fin de semana el que viene', () => {
  assert.equal(viernesDe('2027-02-01'), '2027-02-05'); // lunes
  assert.equal(viernesDe('2027-02-05'), '2027-02-05');
  assert.equal(viernesDe('2027-02-06'), '2027-02-12');
  assert.equal(viernesDe('2027-02-07'), '2027-02-12');
});

test('las cifras cuentan micros y macros sin micros, y lo vencido entra hasta el viernes', () => {
  const macros = [{ id: 'm1', fin: '2027-02-20' }, { id: 'm2', fin: '2027-02-04' }];
  const micros = [
    { id: 'a', macroId: 'm1', fecha: '2027-01-28', dias: 1, estado: 'pendiente' },
    { id: 'b', macroId: 'm1', fecha: '2027-01-27', dias: 1, estado: 'hecha' },
    { id: 'c', macroId: 'm1', fecha: '2027-02-05', dias: 2, estado: 'pendiente' },
  ];
  const r = cifrasDelPlan({ entregables: [{ id: 'e', fecha: '2027-02-09', estado: 'pendiente' }, { id: 'f', fecha: '2027-02-02', estado: 'entregado' }] }, macros, micros, '2027-02-01');
  assert.deepEqual([r.hechas, r.total, [...r.ids], r.entrega.id], [1, 4, ['m2', 'a'], 'e']);
  assert.deepEqual(avanceDeMacro(micros), { hechas: 1, total: 3 });
});

test('la duración sale solo si pasa de un día', () => {
  assert.equal(fechasDeMicro({ fecha: '2026-12-22', dias: 1 }), '22 dic');
  assert.equal(fechasDeMicro({ fecha: '2026-12-22', dias: 2 }), '22 y 23 dic');
  assert.equal(fechasDeMicro({ fecha: '2026-12-24', dias: 3 }), '24 a 28 dic');
  assert.equal(fechasDeMicro({ fecha: '2026-12-31', dias: 2 }), '31 dic y 1 ene');
});

test('solo el final que repite a la macro queda aparte', () => {
  assert.deepEqual(partesDelNombre('Reporte de avance del campo', 'Trabajo de campo'), ['Reporte de avance ', 'del campo']);
  assert.deepEqual(partesDelNombre('Trabajo de campo', 'Trabajo de campo'), ['Trabajo de campo', '']);
  assert.deepEqual(partesDelNombre('Piloto en Lima', 'Trabajo de campo'), ['Piloto en Lima', '']);
  assert.deepEqual(partesDelNombre('Campo de Lima', 'Trabajo de campo'), ['Campo de Lima', '']);
});

test('ofrece ordenar solo si algo quedó fuera de lugar', () => {
  assert.equal(ordenPorFecha([{ id: 'a', inicio: '2027-01-01' }, { id: 'b', inicio: '2027-01-01' }]), null);
  assert.deepEqual(ordenPorFecha([{ id: 'a', inicio: '2027-01-05' }, { id: 'b', inicio: '2027-01-01' }]), ['b', 'a']);
});
