import test from 'node:test';
import assert from 'node:assert/strict';
import { cuandoSale, salidaDelCorreo } from './horario-correo.js';

const enLima = (fecha, hora) => Date.parse(`${fecha}T${hora}:00-05:00`);
const cuando = (fecha, hora, data = {}) => {
  const ahora = enLima(fecha, hora);
  const salida = salidaDelCorreo(data, ahora);
  return salida === ahora ? 'ahora' : cuandoSale(salida, ahora);
};

test('en horario de trabajo sale al momento; si no, a las 8:00 del siguiente día de trabajo', () => {
  assert.equal(cuando('2026-12-22', '08:00'), 'ahora');
  assert.equal(cuando('2026-12-22', '18:29'), 'ahora');
  assert.equal(cuando('2026-12-22', '18:30'), 'mañana a las 8:00\u00a0a.\u00a0m.');
  assert.equal(cuando('2026-12-23', '02:00'), 'hoy a las 8:00\u00a0a.\u00a0m.');
  assert.equal(cuando('2026-12-18', '20:00'), 'el lunes 21 de diciembre a las 8:00\u00a0a.\u00a0m.');
  assert.equal(cuando('2026-12-19', '11:00'), 'el lunes 21 de diciembre a las 8:00\u00a0a.\u00a0m.');
});

test('los feriados registrados y los nacionales no cuentan como día de trabajo', () => {
  assert.equal(cuando('2026-12-24', '20:00'), 'el lunes 28 de diciembre a las 8:00\u00a0a.\u00a0m.');
  assert.equal(cuando('2026-12-23', '20:00', { feriados: [{ fecha: '2026-12-24' }] }), 'el lunes 28 de diciembre a las 8:00\u00a0a.\u00a0m.');
});
