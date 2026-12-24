import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duracionEntre, finTrasInicio, horaLegible, horasDeLista, leerHora } from './selector-hora.js';

test('lee la hora como se escribe', () => {
  for (const [entrada, salida] of [
    ['9', '09:00'], ['930', '09:30'], ['9:30', '09:30'], ['9.30', '09:30'], ['9h', '09:00'], ['9h15', '09:15'],
    ['9 am', '09:00'], ['2 pm', '14:00'], ['2:30pm', '14:30'], ['12 am', '00:00'], ['12 pm', '12:00'], ['14', '14:00'],
    ['1405', '14:05'], ['', null], ['25', null], ['9:75', null], ['hola', null],
  ]) assert.equal(leerHora(entrada), salida, entrada);
});

test('lista de horas y duración', () => {
  const lista = horasDeLista({ desde: '08:00', hasta: '10:00', paso: 30, actual: '09:10' });
  assert.deepEqual(lista, ['08:00', '08:30', '09:00', '09:10', '09:30', '10:00']);
  assert.equal(horaLegible('08:05'), '8:05');
  assert.equal(duracionEntre('09:00', '10:30'), '1 h 30 min');
  assert.equal(duracionEntre('09:00', '09:45'), '45 min');
  assert.equal(duracionEntre('10:00', '09:00'), '');
});

test('al cambiar el inicio, la reunión sigue durando lo mismo', () => {
  const diez = { horaInicio: '10:00', horaFin: '11:30' };
  assert.equal(finTrasInicio(diez, '15:00'), '16:30');
  assert.equal(finTrasInicio(diez, '23:00'), '23:59');
  assert.equal(finTrasInicio(diez, null), '');
  assert.equal(finTrasInicio({ horaInicio: '', horaFin: '' }, '09:00'), '10:00');
  assert.equal(finTrasInicio({ horaInicio: '09:00', horaFin: '' }, '10:00', null), '');
});
