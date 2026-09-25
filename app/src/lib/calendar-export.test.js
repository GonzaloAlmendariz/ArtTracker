import test from 'node:test';
import assert from 'node:assert/strict';
import { fechasDeEvento } from './domain.js';
import { generarCalendarioICS, nombreArchivoCalendario } from './calendar-export.js';

test('expande series semanales, quincenales y mensuales sin deriva de fin de mes', () => {
  assert.deepEqual(fechasDeEvento({
    fecha: '2026-07-06', recurrencia: 'semanal', recurrenciaHasta: '2026-07-27',
  }), ['2026-07-06', '2026-07-13', '2026-07-20', '2026-07-27']);
  assert.deepEqual(fechasDeEvento({
    fecha: '2026-07-06', recurrencia: 'quincenal', recurrenciaHasta: '2026-08-03',
  }), ['2026-07-06', '2026-07-20', '2026-08-03']);
  assert.deepEqual(fechasDeEvento({
    fecha: '2026-01-31', recurrencia: 'mensual', recurrenciaHasta: '2026-04-30',
  }), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
});

test('genera iCalendar compatible con zona Lima, responsables y avisos', () => {
  const ics = generarCalendarioICS([{
    id: 'evento:seguimiento:2026-07-20',
    titulo: 'Seguimiento, riesgos y acuerdos',
    descripcion: 'Revisar avance; decidir próximos pasos.\nTraer tablero.',
    fechaInicio: '2026-07-20', fechaFin: '2026-07-20',
    horaInicio: '09:00', horaFin: '09:45', proyectoId: 'p-1',
    responsableIds: ['r-1'], recordatorioMinutos: 15,
  }], {
    ahora: '2026-07-18T06:00:00.000Z',
    proyectos: [{ id: 'p-1', codigo: 'PULSO-01', nombre: 'Monitoreo anual' }],
    responsables: [{ id: 'r-1', nombre: 'Gonzalo Almendáriz' }],
  });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;TZID=America\/Lima:20260720T090000/);
  assert.match(ics, /SUMMARY:Seguimiento\\, riesgos y acuerdos/);
  assert.match(ics, /DESCRIPTION:Revisar avance\\; decidir próximos pasos\.\\nTraer tablero\./);
  assert.match(ics, /X-ARTTRACKER-RESPONSABLES:Gonzalo Almendáriz/);
  assert.match(ics, /TRIGGER:-PT15M/);
  assert.match(ics, /DTSTAMP:20260718T060000Z/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.equal(nombreArchivoCalendario('semana', '2026-07-20', '2026-07-26'), 'arttracker-semana-2026-07-20_2026-07-26.ics');
});

test('exporta compromisos de día completo con fin exclusivo', () => {
  const ics = generarCalendarioICS([{
    id: 'deadline:p-1', titulo: 'Cierre', fechaInicio: '2026-08-03', fechaFin: '2026-08-03',
    responsableIds: [],
  }], { ahora: '2026-07-18T06:00:00.000Z' });
  assert.match(ics, /DTSTART;VALUE=DATE:20260803/);
  assert.match(ics, /DTEND;VALUE=DATE:20260804/);
});

test('marca como canceladas las sesiones históricas exportadas explícitamente', () => {
  const ics = generarCalendarioICS([{
    id: 'evento:cancelado', titulo: 'Comité cancelado', fechaInicio: '2026-07-20', fechaFin: '2026-07-20',
    horaInicio: '11:00', horaFin: '12:00', estado: 'cancelado', responsableIds: [],
  }], { ahora: '2026-07-18T06:00:00.000Z' });
  assert.match(ics, /STATUS:CANCELLED/);
});
