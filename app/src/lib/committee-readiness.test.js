import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluarPreparacionComite } from './committee-readiness.js';

const base = () => ({
  proyectos: [{ id: 'p-1' }],
  responsables: [{ id: 'r-1', nombre: 'Ana' }],
  eventos: [{
    id: 'ev-1', fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00', estado: 'pendiente',
    responsableIds: ['r-1'], recordatorioMinutos: 30, enlace: 'https://meet.example.com/comite',
    origenComite: {
      tipo: 'cartera', confirmaciones: [{ responsableId: 'r-1', estado: 'confirmada' }],
      agenda: [{ itemId: 'a', proyectoId: 'p-1', responsableId: 'r-1' }],
    },
  }],
});

test('declara listo un comité con conducción, logística y bloque libre', () => {
  const lectura = evaluarPreparacionComite(base(), 'ev-1');
  assert.equal(lectura.puntaje, 100);
  assert.equal(lectura.estado, 'listo');
  assert.equal(lectura.faltantes.length, 0);
});

test('explica las brechas y pondera más conducción y disponibilidad', () => {
  const data = base();
  data.eventos[0].origenComite.agenda[0].responsableId = null;
  data.eventos[0].recordatorioMinutos = 0;
  data.eventos[0].enlace = '';
  data.eventos.push({
    id: 'ev-cruce', titulo: 'Otra reunión', fecha: '2026-07-20', horaInicio: '11:30', horaFin: '12:30',
    estado: 'pendiente', responsableIds: ['r-1'], recurrencia: 'ninguna',
  });
  const lectura = evaluarPreparacionComite(data, 'ev-1');
  assert.equal(lectura.puntaje, 40);
  assert.equal(lectura.estado, 'incompleto');
  assert.deepEqual(lectura.faltantes.map((item) => item.id), ['conductores', 'disponibilidad', 'recordatorio', 'logistica']);
});

test('no declara lista una sesión mientras quede una brecha logística', () => {
  const data = base();
  data.eventos[0].enlace = '';
  const lectura = evaluarPreparacionComite(data, 'ev-1');
  assert.equal(lectura.puntaje, 90);
  assert.equal(lectura.estado, 'por_completar');
  assert.deepEqual(lectura.faltantes.map((item) => item.id), ['logistica']);
});

test('mantiene pendiente el alistamiento hasta confirmar la convocatoria', () => {
  const data = base();
  data.eventos[0].origenComite.confirmaciones[0].estado = 'pendiente';
  const lectura = evaluarPreparacionComite(data, 'ev-1');
  assert.equal(lectura.puntaje, 90);
  assert.equal(lectura.estado, 'por_completar');
  assert.deepEqual(lectura.faltantes.map((item) => item.id), ['participantes']);
  assert.equal(lectura.faltantes[0].detalle, '0/1 confirmaciones');
});

test('escala una declinación cuando deja decisiones sin conductor', () => {
  const data = base();
  data.eventos[0].origenComite.confirmaciones[0].estado = 'declinada';
  const lectura = evaluarPreparacionComite(data, 'ev-1');
  assert.equal(lectura.puntaje, 70);
  assert.equal(lectura.estado, 'incompleto');
  assert.equal(lectura.declinadas, 1);
  assert.equal(lectura.decisionesSinConductor, 1);
  assert.deepEqual(lectura.faltantes.map((item) => item.id), ['conductores', 'participantes']);
});

test('ignora eventos que no son comités de cartera', () => {
  assert.equal(evaluarPreparacionComite({ eventos: [{ id: 'x' }] }, 'x'), null);
});
