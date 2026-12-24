import test from 'node:test';
import assert from 'node:assert/strict';
import { alcanceAlDia, alcanceContraPlan } from './alcance-y-plan.js';

const data = { macros: [
  { id: 'm1', proyectoId: 'p', nombre: 'Trabajo de campo', inicio: '2026-12-01', fin: '2026-12-18' },
  { id: 'm2', proyectoId: 'p', nombre: 'Informe preliminar', inicio: '2027-01-11', fin: '2027-01-15' },
] };
const con = (propuesta) => ({ id: 'p', propuesta, entregables: [
  { id: 'e1', nombre: 'Informe final', fecha: '2027-02-12' }, { id: 'e2', nombre: 'Base limpia', fecha: '2026-12-22' },
] });

test('alcance: avisa la fecha que ya no coincide y la pone al día en el texto', () => {
  const p = con('Trabajo de campo hasta el 22 ene. Informe final el 9 de febrero de 2027.\nBase limpia (22 dic).');
  const avisos = alcanceContraPlan(data, p);
  assert.deepEqual(avisos.map((a) => [a.id, a.escrita, a.plan]), [['m1', '2027-01-22', '2026-12-18'], ['e1', '2027-02-09', '2027-02-12']]);
  assert.equal(alcanceAlDia(p.propuesta, avisos[1]), 'Trabajo de campo hasta el 22 ene. Informe final el 12 feb 2027.\nBase limpia (22 dic).');
});

test('alcance: en la duda no dice nada', () => {
  assert.deepEqual(alcanceContraPlan(data, con('Informe el 3 mar.')), []);
  assert.deepEqual(alcanceContraPlan(data, con('Trabajo de campo del 2 dic al 10 dic.')), []);
  assert.deepEqual(alcanceContraPlan(data, con('Reunión con la gerencia el 5 ene.')), []);
  assert.deepEqual(alcanceContraPlan(data, con('')), []);
});
