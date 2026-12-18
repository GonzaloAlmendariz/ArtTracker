import { test } from 'node:test';
import assert from 'node:assert/strict';
import { macrosLargasSinEsfuerzo } from './macros-largas.js';

const base = (macros, micros = []) => ({ proyectos: [], macros, micros, feriados: [] });
const macro = (extra) => ({ id: 'm1', nombre: 'Campo', proyectoId: 'p1', responsableIds: ['r1'], inicio: '2026-11-30', fin: '2026-12-18', estado: 'pendiente', ...extra });
const SEMANA = '2026-12-14';

test('una macro larga sin esfuerzo declarado se señala', () => {
  assert.deepEqual(macrosLargasSinEsfuerzo(base([macro()]), 'r1', SEMANA).map((m) => m.id), ['m1']);
});

test('no se señala si es corta, tiene esfuerzo, tiene micros, está hecha o no cruza la semana', () => {
  assert.equal(macrosLargasSinEsfuerzo(base([macro({ inicio: '2026-12-14' })]), 'r1', SEMANA).length, 0);
  assert.equal(macrosLargasSinEsfuerzo(base([macro({ esfuerzoPorResponsable: { r1: 2 } })]), 'r1', SEMANA).length, 0);
  assert.equal(macrosLargasSinEsfuerzo(base([macro({ esfuerzo: 5 })]), 'r1', SEMANA).length, 0);
  assert.equal(macrosLargasSinEsfuerzo(base([macro()], [{ id: 'x', macroId: 'm1' }]), 'r1', SEMANA).length, 0);
  assert.equal(macrosLargasSinEsfuerzo(base([macro({ estado: 'hecha' })]), 'r1', SEMANA).length, 0);
  assert.equal(macrosLargasSinEsfuerzo(base([macro()]), 'r1', '2027-01-04').length, 0);
  assert.equal(macrosLargasSinEsfuerzo(base([macro()]), 'otra', SEMANA).length, 0);
});
