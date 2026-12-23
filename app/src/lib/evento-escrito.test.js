import test from 'node:test';
import assert from 'node:assert/strict';
import { leerTituloDeEvento } from './evento-escrito.js';

// Martes 22 de diciembre de 2026.
const contexto = {
  hoy: '2026-12-22',
  responsables: [{ id: 'r1', nombre: 'Marta Ruiz' }, { id: 'r2', nombre: 'Daniel Soto' }, { id: 'r3', nombre: 'Daniela Paz' }],
  proyectos: [{ id: 'p1', nombre: 'ORBE Medios', codigo: 'ORB-26' }, { id: 'p2', nombre: 'Encuesta de clima', codigo: 'CLI' }],
};
const leer = (texto) => leerTituloDeEvento(texto, contexto);

test('lee día, hora y persona, y deja limpio el título', () => {
  assert.deepEqual(leer('Reunión con Marta el jueves 10am'), {
    titulo: 'Reunión con Marta', fecha: '2026-12-24', horaInicio: '10:00', horaFin: '11:00', responsableIds: ['r1'], proyectoId: null,
  });
});

test('las maneras de decir la hora', () => {
  const horas = (t) => { const l = leer(t); return l && [l.horaInicio, l.horaFin]; };
  assert.deepEqual(horas('Comité de 10 a 11:30'), ['10:00', '11:30']);
  assert.deepEqual(horas('Comité 3 a 4pm'), ['15:00', '16:00']);
  assert.deepEqual(horas('Comité a las 3'), ['15:00', '16:00']);
  assert.deepEqual(horas('Comité 9:30'), ['09:30', '10:30']);
  assert.deepEqual(horas('Comité 11-12:30'), ['11:00', '12:30']);
  assert.equal(horas('Revisar 300 casos'), null);
  assert.equal(horas('Revisar de nuevo 10 encuestas'), null);
});

test('las maneras de decir el día', () => {
  const dia = (t) => leer(t)?.fecha ?? null;
  assert.equal(dia('Revisión mañana'), '2026-12-23');
  assert.equal(dia('Revisión pasado mañana'), '2026-12-24');
  assert.equal(dia('Revisión el 8 de enero'), '2027-01-08');
  assert.equal(dia('Revisión lunes 28'), '2026-12-28');
  assert.equal(dia('Revisión el 28/12'), '2026-12-28');
  // «martes» dicho un martes es el de la semana que viene.
  assert.equal(dia('Revisión el martes'), '2026-12-29');
  assert.equal(dia('Revisión por la mañana'), null);
  assert.equal(leer('Avance el lunes 4 de enero a las 11').titulo, 'Avance');
});

test('no confunde a Daniel con Daniela y reconoce el proyecto por su sigla', () => {
  assert.deepEqual(leer('Ver ORBE con Daniela').responsableIds, ['r3']);
  assert.equal(leer('Ver ORBE con Daniela').proyectoId, 'p1');
  assert.equal(leer('Encuesta nueva'), null);
  assert.equal(leer('Reunión de seguimiento'), null);
});
