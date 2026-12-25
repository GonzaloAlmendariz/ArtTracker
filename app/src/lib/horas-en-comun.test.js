import test from 'node:test';
import assert from 'node:assert/strict';
import { horasEnComun } from './horas-en-comun.js';

// Lunes 7 de diciembre de 2026: el 8 y el 9 son feriados.
const hoy = '2026-12-07';
const personas = [{ id: 'a', nombre: 'Ana' }, { id: 'b', nombre: 'Beto' }];
const evento = (id, fecha, horaInicio, horaFin, responsableIds) => ({ id, titulo: id, fecha, horaInicio, horaFin, responsableIds, estado: 'pendiente' });
const base = (eventos = []) => ({ responsables: personas, proyectos: [], eventos, feriados: [] });
const cuando = (lista) => lista.map((o) => `${o.fecha} ${o.horaInicio}`);
const pedir = (data, resto = {}) => horasEnComun(data, resto.eventos ?? [], { responsableIds: ['a', 'b'], desde: hoy, hoy, ...resto });

test('propone mañana y tarde, y salta los feriados y el fin de semana', () => {
  const horas = pedir(base(), { n: 5 });
  assert.equal(horas.length, 5);
  assert.equal(horas[0].fecha, hoy);
  assert.ok(horas.every((o) => !['2026-12-08', '2026-12-09', '2026-12-12', '2026-12-13'].includes(o.fecha)));
  assert.notEqual(horas[0].horaInicio < '12:00', horas[1].horaInicio < '12:00');
});

test('nadie está ocupado a esa hora, ni es la del almuerzo, ni ya pasó', () => {
  const data = base([evento('x', hoy, '09:00', '12:30', ['a']), evento('y', hoy, '14:00', '15:30', ['b'])]);
  const horas = pedir(data, { soloEseDia: true, ahora: '08:10' });
  assert.ok(horas.length);
  for (const o of horas) {
    assert.ok(!(o.horaInicio < '12:30' && o.horaFin > '09:00'), o.horaInicio);
    assert.ok(!(o.horaInicio < '15:30' && o.horaFin > '13:00'), o.horaInicio);
  }
  assert.deepEqual(pedir(base(), { soloEseDia: true, ahora: '23:00' }), []);
});

test('el evento cancelado no ocupa, y el de otra persona tampoco', () => {
  const data = base([{ ...evento('x', hoy, '08:00', '18:00', ['a']), estado: 'cancelado' }, evento('y', hoy, '08:00', '18:00', ['c'])]);
  assert.equal(pedir(data)[0].fecha, hoy);
});

test('dice quién entrega ese día y lo deja para después', () => {
  const eventos = [{ id: 'micro:1', sourceKind: 'micro', fechaFin: hoy, estado: 'pendiente', responsableIds: ['b'] }];
  assert.deepEqual(pedir(base(), { eventos, soloEseDia: true })[0].entregan, ['b']);
});

test('dura lo pedido y sin personas no propone nada', () => {
  const [o] = pedir(base(), { dura: 90 });
  const m = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
  assert.equal(m(o.horaFin) - m(o.horaInicio), 90);
  assert.deepEqual(horasEnComun(base(), [], { responsableIds: [], desde: hoy, hoy }), []);
});

test('si el día dicho está lleno, no inventa otro', () => {
  assert.deepEqual(cuando(pedir(base([evento('x', hoy, '07:00', '20:00', ['a'])]), { soloEseDia: true })), []);
});
