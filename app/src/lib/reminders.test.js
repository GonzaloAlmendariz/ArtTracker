import test from 'node:test';
import assert from 'node:assert/strict';
import { construirRecordatorios, recordatoriosCierreDia } from './reminders.js';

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

test('avisa el cierre del día en días hábiles a la hora elegida y calla si ya se revisó todo', async () => {
  const { GRUPO_EQUIPO_CUANTITATIVO_ID } = await import('./domain.js');
  const data = {
    responsables: [{ id: 'r-1', nombre: 'Ulises', estado: 'activo', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID }],
    proyectos: [{ id: 'p-1', nombre: 'Alfa', estado: 'ejecucion', condicionOperativa: 'operativo' }],
    macros: [{ id: 'm-1', proyectoId: 'p-1', nombre: 'Pasar fichas', inicio: '2026-09-28', fin: '2026-10-09', estado: 'en_curso', responsableIds: ['r-1'] }],
    micros: [], bitacora: [], eventos: [], feriados: [{ fecha: '2026-10-08', nombre: 'Combate de Angamos' }],
    ajustes: { modulos: { 'cierre-dia': true }, cierreDia: { hora: '18:00', aviso: true } },
    cierresDia: [],
  };
  const ahora = new Date('2026-09-29T15:00:00.000Z'); // martes 10:00 en Lima
  const avisos = construirRecordatorios(data, { ahora }).filter((a) => a.id.startsWith('cierre-dia:'));
  // Mar 29, mié 30, jue 1, vie 2, lun 5: sin fin de semana; el 8 queda fuera de la semana.
  assert.deepEqual(avisos.map((a) => a.eventDate), ['2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-05']);
  assert.equal(avisos[0].when, '2026-09-29T23:00:00.000Z');
  assert.match(avisos[0].body, /Faltan 1 de 1/);

  const revisado = { ...data, cierresDia: [{ fecha: '2026-09-29', responsableId: 'r-1', clave: 'macro:m-1', estado: 'bien' }] };
  const sinHoy = construirRecordatorios(revisado, { ahora }).filter((a) => a.id.startsWith('cierre-dia:'));
  assert.equal(sinHoy[0].eventDate, '2026-09-30');

  const apagado = { ...data, ajustes: { cierreDia: { hora: '18:00', aviso: false } } };
  assert.equal(construirRecordatorios(apagado, { ahora }).length, 0);
});

test('sin el módulo «Cierre del día» encendido no avisa', () => {
  const data = { proyectos: [], macros: [], micros: [], eventos: [], ajustes: { cierreDia: { hora: '18:00', aviso: true } } };
  const ahoraMs = Date.parse('2026-12-10T12:00:00-05:00');
  assert.deepEqual(recordatoriosCierreDia(data, { ahoraMs, limiteMs: ahoraMs + 7 * 86400000 }), []);
});
