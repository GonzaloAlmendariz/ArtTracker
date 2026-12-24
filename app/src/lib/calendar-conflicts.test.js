import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularConflictosCalendario, calcularConflictosParaEvento, primeraHoraLibre } from './calendar-conflicts.js';

test('detecta solapes por responsable en cada ocurrencia recurrente', () => {
  const data = { eventos: [
    { id: 'a', titulo: 'Comité semanal', fecha: '2026-07-20', horaInicio: '09:00', horaFin: '10:00', responsableIds: ['r-1'], recurrencia: 'semanal', recurrenciaHasta: '2026-07-27' },
    { id: 'b', titulo: 'Seguimiento cliente', fecha: '2026-07-20', horaInicio: '09:30', horaFin: '10:15', responsableIds: ['r-1', 'r-2'], recurrencia: 'semanal', recurrenciaHasta: '2026-07-27' },
  ] };
  const conflictos = calcularConflictosCalendario(data);
  assert.equal(conflictos.length, 2);
  assert.deepEqual(conflictos.map((item) => item.fecha), ['2026-07-20', '2026-07-27']);
  assert.deepEqual(conflictos[0].occurrenceIds, ['evento:a', 'evento:b']);
  assert.equal(conflictos[0].responsableId, 'r-1');
});

test('ignora adyacencias, eventos cancelados, hitos sin hora y personas diferentes', () => {
  const data = { eventos: [
    { id: 'a', titulo: 'Primero', fecha: '2026-07-20', horaInicio: '09:00', horaFin: '10:00', responsableIds: ['r-1'] },
    { id: 'b', titulo: 'Después', fecha: '2026-07-20', horaInicio: '10:00', horaFin: '11:00', responsableIds: ['r-1'] },
    { id: 'c', titulo: 'Otra persona', fecha: '2026-07-20', horaInicio: '09:30', horaFin: '10:30', responsableIds: ['r-2'] },
    { id: 'd', titulo: 'Cancelado', fecha: '2026-07-20', horaInicio: '09:30', horaFin: '10:30', responsableIds: ['r-1'], estado: 'cancelado' },
    { id: 'e', titulo: 'Hito', fecha: '2026-07-20', responsableIds: ['r-1'] },
  ] };
  assert.deepEqual(calcularConflictosCalendario(data), []);
});

test('anticipa conflictos de un borrador y excluye su versión persistida al editar', () => {
  const data = { eventos: [
    { id: 'a', titulo: 'Comité', fecha: '2026-07-20', horaInicio: '09:00', horaFin: '10:00', responsableIds: ['r-1'] },
    { id: 'b', titulo: 'Cliente', fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00', responsableIds: ['r-1'] },
  ] };
  const nuevo = calcularConflictosParaEvento(data, {
    titulo: 'Borrador', fecha: '2026-07-20', horaInicio: '09:30', horaFin: '10:30', responsableIds: ['r-1'],
  });
  assert.equal(nuevo.length, 1);
  assert.equal(nuevo[0].eventos.find((item) => item.eventId !== '__arttracker_draft__').title, 'Comité');

  const editado = calcularConflictosParaEvento(data, {
    ...data.eventos[1], horaInicio: '09:30', horaFin: '10:30',
  });
  assert.equal(editado.length, 1);
  assert.ok(editado[0].occurrenceIds.includes('evento:b'));
});

test('excluye de los cruces los eventos de un proyecto finalizado', () => {
  const data = {
    proyectos: [{ id: 'p-final', estado: 'finalizado' }, { id: 'p-live', estado: 'ejecucion' }],
    eventos: [
      { id: 'a', proyectoId: 'p-final', titulo: 'Archivado', fecha: '2026-07-20', horaInicio: '09:00', horaFin: '10:00', responsableIds: ['r-1'] },
      { id: 'b', proyectoId: 'p-live', titulo: 'Operativo', fecha: '2026-07-20', horaInicio: '09:30', horaFin: '10:30', responsableIds: ['r-1'] },
    ],
  };
  assert.deepEqual(calcularConflictosCalendario(data), []);
});

test('propone la primera hora libre del mismo día, con la misma duración', () => {
  const evento = (id, horaInicio, horaFin) => ({ id, titulo: id, fecha: '2026-12-24', horaInicio, horaFin, responsableIds: ['r1'], estado: 'pendiente' });
  const data = { proyectos: [], eventos: [evento('a', '10:00', '11:00'), evento('b', '11:00', '12:00')] };
  const nuevo = { titulo: 'Nuevo', fecha: '2026-12-24', horaInicio: '10:00', horaFin: '11:00', responsableIds: ['r1'] };
  assert.deepEqual(primeraHoraLibre(data, nuevo), { horaInicio: '12:00', horaFin: '13:00' });
  // A las 11:30 de ese día, las horas de la mañana ya pasaron.
  const tarde = { ...data, eventos: [evento('a', '12:00', '18:00')] };
  assert.deepEqual(primeraHoraLibre(tarde, { ...nuevo, horaInicio: '15:00', horaFin: '16:00' }), { horaInicio: '11:00', horaFin: '12:00' });
  assert.equal(primeraHoraLibre(tarde, { ...nuevo, horaInicio: '15:00', horaFin: '16:00' }, { ahora: '11:30' }), null);
  const lleno = { proyectos: [], eventos: [evento('a', '08:00', '18:00')] };
  assert.equal(primeraHoraLibre(lleno, nuevo), null);
});
