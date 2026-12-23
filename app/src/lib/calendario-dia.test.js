import test from 'node:test';
import assert from 'node:assert/strict';
import { diasDeAgenda, separarDia } from './calendario-dia.js';

const e = (id, fechaInicio, fechaFin = fechaInicio, extra = {}) => ({ id, fechaInicio, fechaFin, sourceKind: 'macro', ...extra });
const ids = (lista) => lista.map((x) => x.id);

test('separarDia aparta lo que solo sigue en curso y deja como del día lo que termina', () => {
  const { delDia, enCurso } = separarDia([
    e('larga', '2026-12-18', '2027-01-08'), e('media', '2026-12-22', '2026-12-30'), e('termina', '2026-12-18', '2026-12-22'),
    e('micro', '2026-12-22', '2026-12-22', { sourceKind: 'micro' }),
    e('cita', '2026-12-22', '2026-12-22', { sourceKind: 'evento', horaInicio: '12:00' }), e('otro', '2026-12-23'),
  ], '2026-12-22');
  assert.deepEqual(ids(delDia), ['cita', 'termina', 'micro']);
  assert.deepEqual(ids(enCurso), ['media', 'larga']);
});

test('diasDeAgenda pone cada actividad larga el día que empieza y el que termina', () => {
  const { enCurso, dias } = diasDeAgenda([
    e('previa', '2026-12-18', '2026-12-28'), e('nueva', '2026-12-24', '2026-12-28'),
    e('hoy', '2026-12-18', '2026-12-22'), e('lejos', '2026-12-26', '2027-03-01'),
  ], '2026-12-22', '2027-01-20');
  assert.deepEqual(ids(enCurso), ['previa']);
  assert.deepEqual(dias.map((d) => [d.fecha, d.items.map((i) => `${i.evento.id}:${i.momento}`)]), [
    ['2026-12-22', ['hoy:termina']], ['2026-12-24', ['nueva:empieza']], ['2026-12-26', ['lejos:empieza']],
    ['2026-12-28', ['previa:termina', 'nueva:termina']],
  ]);
});
