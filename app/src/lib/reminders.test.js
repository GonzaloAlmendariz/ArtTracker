import test from 'node:test';
import assert from 'node:assert/strict';
import { construirRecordatorios } from './reminders.js';

const base = {
  proyectos: [{ id: 'p-1', codigo: 'PULSO-01' }],
  eventos: [{
    id: 'ev-1', titulo: 'Comité de seguimiento', fecha: '2026-07-20',
    horaInicio: '09:00', horaFin: '09:45', proyectoId: 'p-1',
    descripcion: 'Revisar riesgos', recurrencia: 'semanal', recurrenciaHasta: '2026-08-10',
    recordatorioMinutos: 15,
  }],
};

test('proyecta avisos recurrentes en hora Lima dentro de una ventana segura', () => {
  const avisos = construirRecordatorios(base, {
    ahora: new Date('2026-07-18T12:00:00.000Z'),
  });
  assert.equal(avisos.length, 3);
  assert.deepEqual(avisos.map((aviso) => aviso.when), [
    '2026-07-20T13:45:00.000Z',
    '2026-07-27T13:45:00.000Z',
    '2026-08-03T13:45:00.000Z',
  ]);
  assert.match(avisos[0].body, /09:00–09:45 · PULSO-01 · Revisar riesgos/);
});

test('ignora eventos cancelados o sin aviso y programa todo el día a las nueve', () => {
  const data = {
    proyectos: [],
    eventos: [
      { id: 'sin', titulo: 'Sin aviso', fecha: '2026-07-20', recordatorioMinutos: 0 },
      { id: 'cancelado', titulo: 'Cancelado', fecha: '2026-07-20', horaInicio: '10:00', recordatorioMinutos: 15, estado: 'cancelado' },
      { id: 'completado', titulo: 'Completado', fecha: '2026-07-20', horaInicio: '11:00', recordatorioMinutos: 15, estado: 'completado' },
      { id: 'hito', titulo: 'Entrega total', fecha: '2026-07-21', recordatorioMinutos: 1440 },
    ],
  };
  const avisos = construirRecordatorios(data, { ahora: new Date('2026-07-18T12:00:00.000Z') });
  assert.equal(avisos.length, 1);
  assert.equal(avisos[0].when, '2026-07-20T14:00:00.000Z');
  assert.match(avisos[0].body, /Todo el día/);
});

test('no programa recordatorios de proyectos finalizados', () => {
  const avisos = construirRecordatorios({
    proyectos: [{ id: 'p-final', codigo: 'FIN-01', estado: 'finalizado' }],
    eventos: [{
      id: 'ev-final', titulo: 'Reunión archivada', fecha: '2026-07-20', horaInicio: '09:00',
      proyectoId: 'p-final', recordatorioMinutos: 15,
    }],
  }, { ahora: new Date('2026-07-18T12:00:00.000Z') });
  assert.deepEqual(avisos, []);
});
