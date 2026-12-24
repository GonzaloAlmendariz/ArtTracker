import test from 'node:test';
import assert from 'node:assert/strict';
import { cuantoFalta, reunionesPorAvisar, reunionPorEmpezar } from './aviso-reunion.js';

const evento = { id: 'e1', titulo: 'Seguimiento', fecha: '2026-12-22', horaInicio: '10:00', horaFin: '11:00', recordatorioMinutos: 15, recurrencia: 'semanal', recurrenciaHasta: '2027-01-12', responsableIds: ['r1'], estado: 'pendiente' };
const data = (extra = {}, ajustes = { miResponsableId: 'r1' }) => ({ ajustes, proyectos: [], eventos: [{ ...evento, ...extra }] });
const lima = (fecha, hora) => Date.parse(`${fecha}T${hora}:00-05:00`);

test('avisa quince minutos antes de cada fecha, una sola vez', () => {
  const a = (hora, vistos) => reunionesPorAvisar(data(), { ahora: lima('2026-12-29', hora), vistos }).map((x) => [x.clave, x.faltan]);
  assert.deepEqual(a('09:44'), []);
  assert.deepEqual(a('09:45'), [['e1:2026-12-29:10:00', 15]]);
  assert.deepEqual(a('09:52'), [['e1:2026-12-29:10:00', 8]]);
  assert.deepEqual(a('10:00'), []);
  assert.deepEqual(a('09:50', ['e1:2026-12-29:10:00']), []);
});

test('de noche en Lima ya es otro día en UTC: igual avisa', () => {
  const d = data({ fecha: '2026-12-29', recurrencia: 'ninguna', horaInicio: '20:00', horaFin: '21:00' });
  assert.equal(reunionesPorAvisar(d, { ahora: lima('2026-12-29', '19:50') }).length, 1);
});

test('solo a quien participa, y no si se canceló o no tiene aviso', () => {
  const ahora = lima('2026-12-22', '09:50');
  assert.equal(reunionesPorAvisar(data(), { ahora }).length, 1);
  assert.equal(reunionesPorAvisar(data({}, { miResponsableId: 'r2' }), { ahora }).length, 0);
  assert.equal(reunionesPorAvisar(data({}, {}), { ahora }).length, 0);
  assert.equal(reunionesPorAvisar(data({ estado: 'cancelado' }), { ahora }).length, 0);
  assert.equal(reunionesPorAvisar(data({ recordatorioMinutos: 0 }), { ahora }).length, 0);
  assert.equal(cuantoFalta(1), 'En 1 minuto');
});

test('el aviso en pantalla deja de valer al empezar, moverse o cancelarse', () => {
  const clave = 'e1:2026-12-29:10:00';
  const sigue = (hora, cambio = {}) => reunionPorEmpezar(data(cambio), clave, { ahora: lima('2026-12-29', hora) });
  assert.equal(sigue('09:50'), true);
  assert.equal(sigue('10:00'), false);
  assert.equal(sigue('09:50', { horaInicio: '10:05' }), false);
  assert.equal(sigue('09:50', { estado: 'cancelado' }), false);
});
