import test from 'node:test';
import assert from 'node:assert/strict';
import { agendaPorDia } from './carga-del-dia.js';
import { atajosDeFecha } from './selector-fecha.js';

const eventos = [
  { id: '1', sourceKind: 'micro', sourceId: '1', titulo: 'Base limpia', fechaInicio: '2026-12-10', fechaFin: '2026-12-10', responsableIds: ['a'], estado: 'pendiente' },
  { id: '2', sourceKind: 'evento', sourceId: '2', titulo: 'Reunión', horaInicio: '10:00', fechaInicio: '2026-12-10', fechaFin: '2026-12-10', responsableIds: ['a', 'b'], estado: 'pendiente' },
  { id: '3', sourceKind: 'macro', sourceId: '3', titulo: 'Campo', fechaInicio: '2026-12-01', fechaFin: '2026-12-11', responsableIds: ['a'], estado: 'pendiente' },
  { id: '4', sourceKind: 'micro', sourceId: '4', titulo: 'Ya hecha', fechaInicio: '2026-12-14', fechaFin: '2026-12-14', responsableIds: ['a'], estado: 'hecha' },
];

test('lo de cada día de esas personas, primero lo que tiene hora', () => {
  const agenda = agendaPorDia(eventos, ['a']);
  assert.deepEqual([...agenda.keys()], ['2026-12-10']);
  assert.deepEqual(agenda.get('2026-12-10').map((x) => x.titulo), ['Reunión', 'Base limpia']);
  assert.deepEqual(agendaPorDia(eventos, ['b']).get('2026-12-10').map((x) => x.ids), [['b']]);
});

test('el evento que se está moviendo no se cuenta', () => {
  assert.equal(agendaPorDia(eventos, ['b'], { salvo: '2' }).size, 0);
});

test('un atajo que cae en feriado ofrece el día hábil siguiente y dice por qué', () => {
  const { generales } = atajosDeFecha({ hoy: '2026-12-22', feriados: new Set(['2026-12-25']) });
  const lunes = generales.find((a) => a.inicio === '2026-12-28');
  assert.deepEqual([lunes.etiqueta, lunes.motivo], ['Lunes 28', 'el viernes es feriado']);
});
