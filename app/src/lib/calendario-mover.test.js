import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { addDays, derivarEventosCalendario, diffDays } from './domain.js';
import { franjaEstirada, franjaMovida, planDeMovimiento, sePuedeMover } from './calendario-mover.js';
import { addEvento, updEvento } from './mutators.js';

const conEvento = (extra = {}) => addEvento({ titulo: 'Seguimiento', tipo: 'reunion', fecha: '2026-12-22', horaInicio: '12:00', horaFin: '13:00', responsableIds: [], ...extra })(demoDataset());
const buscar = (data, prueba) => derivarEventosCalendario(data).find(prueba);

test('una reunión cambia de día y de hora sin cambiar lo que dura', () => {
  const data = conEvento();
  const evento = buscar(data, (x) => x.titulo === 'Seguimiento');
  const franja = franjaMovida(evento, 9 * 60 + 52);
  assert.deepEqual(franja, { horaInicio: '09:45', horaFin: '10:45' });
  const plan = planDeMovimiento(data, evento, { dias: 2, franja });
  const despues = plan.cambio()(data).eventos.find((x) => x.id === evento.sourceId);
  assert.deepEqual([despues.fecha, despues.horaInicio, despues.horaFin], ['2026-12-24', '09:45', '10:45']);
  assert.deepEqual(franjaEstirada(evento, 11 * 60), { horaInicio: '12:00', horaFin: '12:15' });
  assert.equal(planDeMovimiento(data, evento, { dias: 0, franja: { horaInicio: '12:00', horaFin: '13:00' } }), null);
});

test('una serie pasa por el formulario, ya con la fecha nueva', () => {
  const data = conEvento({ recurrencia: 'semanal', recurrenciaHasta: '2027-01-12' });
  const segunda = buscar(data, (x) => x.titulo === 'Seguimiento' && x.fechaInicio === '2026-12-29');
  const { formulario } = planDeMovimiento(data, segunda, { dias: 1 });
  assert.equal(formulario.fecha, '2026-12-23');
  assert.equal(formulario.recurrenciaHasta, '2027-01-13');
});

test('macros y micros se corren enteras y lo ya hecho no se mueve', () => {
  const data = demoDataset();
  const macro = buscar(data, (x) => x.sourceKind === 'macro' && sePuedeMover(x) && x.fechaInicio !== x.fechaFin);
  const antes = data.macros.find((x) => x.id === macro.sourceId);
  const despues = planDeMovimiento(data, macro, { dias: 3 }).cambio('Acuerdo con el cliente')(data).macros.find((x) => x.id === antes.id);
  assert.equal(despues.inicio, addDays(antes.inicio, 3));
  assert.equal(diffDays(despues.inicio, despues.fin), diffDays(antes.inicio, antes.fin));
  assert.equal(sePuedeMover({ ...macro, estado: 'hecha' }), false);
  assert.equal(sePuedeMover({ ...macro, sourceKind: 'deadline' }), false);
  assert.equal(updEvento('no-existe', {})(data), data);
});
