import test from 'node:test';
import assert from 'node:assert/strict';
import { diaSinTrabajo, plazoEnDiasDeTrabajo, turnoDeEntrega } from './turno-de-entrega.js';

const data = {
  ajustes: { miResponsableId: 'r0' }, feriados: [{ fecha: '2026-12-24', nombre: 'Víspera' }],
  responsables: [{ id: 'r0', nombre: 'Coordinación' }, { id: 'r1', nombre: 'Persona Uno' }],
  proyectos: [{ id: 'p', entregables: [] }],
  macros: [{ id: 'm', proyectoId: 'p' }],
  micros: [
    { id: 'a', proyectoId: 'p', macroId: 'm', nombre: 'Borrador', fecha: '2026-12-10', estado: 'hecha', responsableIds: ['r1'] },
    { id: 'b', proyectoId: 'p', macroId: 'm', nombre: 'Revisión', fecha: '2026-12-22', estado: 'pendiente', responsableIds: ['r0'] },
    { id: 'c', proyectoId: 'p', macroId: 'm', nombre: 'Envío', fecha: '2026-12-23', estado: 'pendiente', responsableIds: ['r1'] },
  ],
};

test('el paso de ahora y el que sigue; sin pasos, quien la lleva', () => {
  const conPasos = turnoDeEntrega(data, data.proyectos[0], { id: 'e', microId: 'c', estado: 'pendiente' });
  assert.deepEqual(conPasos.map((t) => [t.que, t.persona.id, t.fecha]), [['Revisión', 'r0', '2026-12-22'], ['Envío', 'r1', '2026-12-23']]);
  assert.deepEqual(turnoDeEntrega(data, data.proyectos[0], { id: 'e', estado: 'pendiente', responsableIds: ['r1'] }).map((t) => t.que), ['Persona Uno']);
  assert.deepEqual(turnoDeEntrega(data, data.proyectos[0], { id: 'e', estado: 'pendiente' }), []);
});

test('un feriado propone el día de trabajo anterior y, si ya pasó, el siguiente', () => {
  assert.deepEqual(diaSinTrabajo(data, '2026-12-25', '2026-12-20'), { nombre: 'Navidad', pasarA: '2026-12-23' });
  assert.equal(diaSinTrabajo(data, '2026-12-25', '2026-12-24').pasarA, '2026-12-28');
  assert.equal(diaSinTrabajo(data, '2026-12-23', '2026-12-20'), null);
});

test('los plazos cuentan días de trabajo', () => {
  assert.equal(plazoEnDiasDeTrabajo(data, '2026-12-22', '2026-12-28'), 'en 2 días de trabajo');
  assert.equal(plazoEnDiasDeTrabajo(data, '2026-12-22', '2026-12-22'), 'hoy');
  assert.equal(plazoEnDiasDeTrabajo(data, '2026-12-25', '2026-12-27'), 'en 2 días');
  assert.equal(plazoEnDiasDeTrabajo(data, '2026-12-22', '2026-12-18'), 'venció hace 2 días de trabajo');
});
