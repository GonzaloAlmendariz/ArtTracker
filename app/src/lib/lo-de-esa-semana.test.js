import test from 'node:test';
import assert from 'node:assert/strict';
import { loDeEsaSemana } from './lo-de-esa-semana.js';

const micro = (id, fecha, mas = {}) => ({ id, macroId: 'm1', proyectoId: 'p', nombre: id, fecha, dias: 1, estado: 'pendiente', responsableIds: ['h'], ...mas });
const data = {
  proyectos: [{ id: 'p', nombre: 'Estudio' }],
  macros: [
    { id: 'm1', proyectoId: 'p', nombre: 'Con pasos', inicio: '2027-01-04', fin: '2027-01-08', estado: 'pendiente', responsableIds: ['h'] },
    { id: 'm2', proyectoId: 'p', nombre: 'Sin pasos', inicio: '2027-01-04', fin: '2027-01-07', estado: 'pendiente', responsableIds: ['h'] },
  ],
  micros: [
    micro('viernes', '2027-01-08'), micro('lunes', '2027-01-04'), micro('otra semana', '2027-01-11'), micro('hecha', '2027-01-05', { estado: 'hecha' }),
    micro('de otra persona', '2027-01-05', { responsableIds: ['x'] }), micro('en espera', '2027-01-05', { espera: { de: 'La contraparte', que: 'la base', desde: '2027-01-01' } }),
  ],
};

test('lo que una persona termina esa semana: sus pasos y las macros sin pasos', () => {
  assert.deepEqual(loDeEsaSemana(data, 'h', '2027-01-06').map((x) => x.nombre), ['lunes', 'Sin pasos', 'viernes']);
  assert.deepEqual(loDeEsaSemana(data, 'nadie', '2027-01-06'), []);
});
