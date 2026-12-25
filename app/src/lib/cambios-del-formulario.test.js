import test from 'node:test';
import assert from 'node:assert/strict';
import { cambiosDelFormulario } from './cambios-del-formulario.js';

const antes = { nombre: 'Piloto', fecha: '2026-12-21', dias: 1, responsableIds: ['r1'], predecesoraClave: null };

test('cambiar el nombre no manda el responsable ni la fecha', () => {
  assert.deepEqual(cambiosDelFormulario({ ...antes, nombre: 'Piloto en Lima', antes }), { nombre: 'Piloto en Lima' });
});

test('sin cambios no manda nada, y vaciar un dato sí cuenta', () => {
  assert.deepEqual(cambiosDelFormulario({ ...antes, momento: null, antes }), {});
  assert.deepEqual(cambiosDelFormulario({ ...antes, responsableIds: [], antes }), { responsableIds: [] });
});

test('el inicio y el fin van juntos, también al pasar a evento', () => {
  const macro = { nombre: 'Campo', inicio: '2026-12-21', fin: '2026-12-21', evento: false };
  assert.deepEqual(cambiosDelFormulario({ ...macro, fin: '2026-12-23', antes: macro }), { inicio: '2026-12-21', fin: '2026-12-23' });
  assert.deepEqual(cambiosDelFormulario({ ...macro, evento: true, antes: macro }), { inicio: '2026-12-21', fin: '2026-12-21', evento: true });
});

test('cambiar solo el inicio conserva el fin que puso otra persona, salvo que quede al revés', () => {
  const fase = { inicio: '2026-12-14', fin: '2027-02-12' };
  const ahora = { ...fase, fin: '2027-02-19' };
  assert.deepEqual(cambiosDelFormulario({ ...fase, inicio: '2026-12-18', antes: fase, ahora }), { inicio: '2026-12-18' });
  assert.deepEqual(cambiosDelFormulario({ ...fase, inicio: '2027-01-11', antes: fase, ahora: { ...fase, fin: '2027-01-08' } }),
    { inicio: '2027-01-11', fin: '2027-02-12' });
  const reunion = { horaInicio: '09:00', horaFin: '10:00' };
  assert.deepEqual(cambiosDelFormulario({ ...reunion, horaFin: '10:30', antes: reunion, ahora: { horaInicio: '09:15', horaFin: '10:00' } }), { horaFin: '10:30' });
});

test('uno nuevo se guarda entero', () => {
  assert.deepEqual(cambiosDelFormulario({ nombre: 'Nueva', dias: 1 }), { nombre: 'Nueva', dias: 1 });
});

test('una serie no queda terminando antes de empezar', () => {
  const serie = { fecha: '2027-01-01', recurrenciaHasta: '2027-01-31' };
  const mia = { ...serie, recurrenciaHasta: '2027-01-10', antes: serie };
  assert.deepEqual(cambiosDelFormulario({ ...mia, ahora: { ...serie, fecha: '2027-01-20' } }), { fecha: '2027-01-01', recurrenciaHasta: '2027-01-10' });
  assert.deepEqual(cambiosDelFormulario({ ...mia, ahora: { ...serie, fecha: '2027-01-05' } }), { recurrenciaHasta: '2027-01-10' });
});
