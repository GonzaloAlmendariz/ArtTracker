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
  assert.match(avisos[0].body, /09:00–09:45, PULSO-01, Revisar riesgos/);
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

test('avisa el reporte del día en días hábiles a la hora elegida y calla si ya está escrito', () => {
  const data = {
    proyectos: [{ id: 'p-1', nombre: 'Alfa', estado: 'ejecucion' }], macros: [], micros: [], bitacora: [], eventos: [],
    feriados: [{ fecha: '2026-10-08', nombre: 'Combate de Angamos' }], ajustes: { cierreDia: { hora: '18:00', aviso: true, recordar: true } },
  };
  const ahora = new Date('2026-09-29T15:00:00.000Z'); // martes 10:00 en Lima
  const dias = (d) => construirRecordatorios(d, { ahora }).filter((a) => a.id.startsWith('cierre-dia:')).map((a) => a.eventDate);
  // Mar 29, mié 30, jue 1, vie 2, lun 5: sin fin de semana; el 8 queda fuera de la semana.
  assert.deepEqual(dias(data), ['2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-05']);
  assert.equal(construirRecordatorios(data, { ahora })[0].when, '2026-09-29T23:00:00.000Z');
  assert.equal(dias({ ...data, bitacora: [{ id: 'n-1', tipo: 'reporte', fecha: '2026-09-29', proyectoId: 'p-1', texto: 'Todo en orden.' }] })[0], '2026-09-30');
  const con = (cierreDia, modulos) => dias({ ...data, ajustes: { cierreDia: { hora: '18:00', ...cierreDia }, modulos } }).length;
  assert.equal(con({ aviso: false, recordar: true }), 0);
  assert.equal(con({ aviso: true }), 0, 'nadie recibe un aviso que no pidió');
  assert.equal(con({ aviso: true }, { 'cierre-dia': true }), 5, 'quien usaba Cierre del día lo conserva');
});
