import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { addDays, derivarEventosCalendario, diffDays, fechasDeEvento } from './domain.js';
import { franjaEstirada, franjaMovida, planDeMovimiento, planDeSerie, quedaAlMover, sePuedeMover } from './calendario-mover.js';
import { addEvento, updEvento } from './mutators.js';
import { loMovido, tramoDe } from './notas-plan/cambio-del-cronograma.js';
import { deIso } from './notas-plan/dias.js';
import { crearTaller } from './notas-plan/nota.js';

// Jueves y viernes.
const addMicroDePrueba = (data) => ({ ...data, micros: [...data.micros, { ...data.micros[0], id: 'mi-prueba', nombre: 'Ajuste de prueba', fecha: '2026-12-10', dias: 2, estado: 'pendiente' }] });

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

test('de una serie se mueve solo esa fecha, o esa y las que siguen', () => {
  const data = conEvento({ recurrencia: 'semanal', recurrenciaHasta: '2027-01-12' });
  const segunda = buscar(data, (x) => x.titulo === 'Seguimiento' && x.fechaInicio === '2026-12-29');
  const { serie } = planDeMovimiento(data, segunda, { dias: 1, franja: { horaInicio: '09:00', horaFin: '10:00' } });
  assert.deepEqual([serie.de, serie.fecha, serie.siguientes], ['2026-12-29', '2026-12-30', 2]);
  const fechas = (d) => derivarEventosCalendario(d).filter((x) => x.titulo === 'Seguimiento').map((x) => `${x.fechaInicio} ${x.horaInicio}`).sort();
  assert.deepEqual(fechas(planDeSerie(serie, 'esta').cambio()(data)), ['2026-12-22 12:00', '2026-12-30 09:00', '2027-01-05 12:00', '2027-01-12 12:00']);
  assert.deepEqual(fechas(planDeSerie(serie, 'siguientes').cambio()(data)), ['2026-12-22 12:00', '2026-12-30 09:00', '2027-01-06 09:00', '2027-01-13 09:00']);
  // Desde la primera se corre la serie entera, sin partirla.
  const primera = buscar(data, (x) => x.titulo === 'Seguimiento' && x.fechaInicio === '2026-12-22');
  const entera = planDeSerie(planDeMovimiento(data, primera, { dias: 1 }).serie, 'siguientes').cambio()(data);
  assert.deepEqual(fechas(entera), ['2026-12-23 12:00', '2026-12-30 12:00', '2027-01-06 12:00', '2027-01-13 12:00']);
  assert.equal(entera.eventos.length, data.eventos.length);
});

test('varios días de la semana y días seguidos', () => {
  const dias = conEvento({ recurrencia: 'dias', recurrenciaDias: [2, 4], recurrenciaHasta: '2026-12-31' });
  assert.deepEqual(fechasDeEvento(dias.eventos.at(-1)), ['2026-12-22', '2026-12-24', '2026-12-29', '2026-12-31']);
  // Sin hora, "del 22 al 24" es una sola barra y se mueve entera.
  const tramo = conEvento({ horaInicio: '', horaFin: '', recurrencia: 'diaria', recurrenciaHasta: '2026-12-24' });
  const barras = derivarEventosCalendario(tramo).filter((x) => x.titulo === 'Seguimiento');
  assert.deepEqual(barras.map((x) => [x.fechaInicio, x.fechaFin]), [['2026-12-22', '2026-12-24']]);
  const corrido = planDeMovimiento(tramo, barras[0], { dias: 7 }).cambio()(tramo);
  assert.deepEqual(derivarEventosCalendario(corrido).filter((x) => x.titulo === 'Seguimiento').map((x) => [x.fechaInicio, x.fechaFin]), [['2026-12-29', '2026-12-31']]);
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

test('lo que se ve al arrastrar es lo que queda al soltar: una micro pasa de largo el fin de semana', () => {
  const data = addMicroDePrueba(demoDataset());
  const evento = buscar(data, (x) => x.titulo === 'Ajuste de prueba');
  const taller = crearTaller(data, { hoy: deIso('2026-12-01') });
  const comoQueda = ({ kind, id, ahora }) => tramoDe(kind, loMovido(data, { kind, id, ahora }, taller).ahora);
  assert.deepEqual([evento.fechaInicio, evento.fechaFin], ['2026-12-10', '2026-12-11']);
  assert.deepEqual(quedaAlMover(data, evento, 2, comoQueda), { inicio: '2026-12-14', fin: '2026-12-15' });
  assert.deepEqual(quedaAlMover(data, evento, 0, comoQueda), { inicio: '2026-12-10', fin: '2026-12-11' });
  // Una reunión sí puede ser en sábado.
  const reunion = buscar(conEvento(), (x) => x.titulo === 'Seguimiento');
  assert.deepEqual(quedaAlMover(conEvento(), reunion, 4, comoQueda), { inicio: '2026-12-26', fin: '2026-12-26' });
});

test('si otra persona cambió la hora durante el arrastre, queda la que decía la etiqueta', () => {
  const evento = buscar(conEvento(), (x) => x.titulo === 'Seguimiento');
  const otra = conEvento({ horaInicio: '15:00', horaFin: '16:00' });
  const id = otra.eventos.find((x) => x.titulo === 'Seguimiento').id;
  const franja = { horaInicio: evento.horaInicio, horaFin: evento.horaFin };
  const final = planDeMovimiento(otra, { ...evento, sourceId: id }, { dias: 1, franja }).cambio()(otra).eventos.find((x) => x.id === id);
  assert.deepEqual([final.fecha, final.horaInicio, final.horaFin], ['2026-12-23', '12:00', '13:00']);
});
