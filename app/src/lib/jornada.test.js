import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avisoDiaNoLaborable, guardarJornadaPersona, jornadaDe, textoDias, textoJornada } from './jornada.js';

const data = {
  responsables: [
    { id: 'a', nombre: 'Ana Ruiz' },
    { id: 'b', nombre: 'Beto', jornada: { dias: [1, 2, 3], inicio: '09:00', fin: '13:00' } },
  ],
  feriados: [{ fecha: '2026-12-25', nombre: 'Navidad' }],
};

test('sin jornada propia usa la del espacio: lunes a viernes de 8 a 17', () => {
  const j = jornadaDe(data, 'a');
  assert.deepEqual(j.dias, [1, 2, 3, 4, 5]);
  assert.equal(j.propia, false);
  assert.equal(textoJornada(j), 'Lunes a viernes, de 8:00 a 17:00');
});

test('la jornada propia manda', () => {
  assert.equal(textoJornada(jornadaDe(data, 'b')), 'Lunes a miércoles, de 9:00 a 13:00');
  assert.equal(textoDias([1, 3, 5]), 'Lunes, miércoles y viernes');
  assert.equal(textoDias([0, 1, 2, 3, 4, 5, 6]), 'Todos los días');
});

test('marca el plazo en un día no laborable, por persona, feriado o espacio', () => {
  assert.equal(avisoDiaNoLaborable(data, '2026-12-19', { responsableId: 'a' }), 'Ana no trabaja los sábados');
  assert.equal(avisoDiaNoLaborable(data, '2026-12-17', { responsableId: 'b' }), 'Beto no trabaja los jueves');
  assert.equal(avisoDiaNoLaborable(data, '2026-12-17', { responsableId: 'a' }), null);
  assert.equal(avisoDiaNoLaborable(data, '2026-12-25', { responsableId: 'a' }), 'Es feriado (Navidad)');
  assert.equal(avisoDiaNoLaborable(data, '2026-12-20'), 'Cae domingo, día no laborable');
  assert.equal(avisoDiaNoLaborable(data, ''), null);
  assert.equal(avisoDiaNoLaborable(data, '2026-12-19', { responsableIds: ['a', 'b'] }), 'Ana y Beto no trabajan los sábados');
  assert.equal(avisoDiaNoLaborable(data, '2026-12-17', { responsableIds: [] }), null);
});

test('guardar y quitar la jornada propia', () => {
  const con = guardarJornadaPersona('a', { dias: [2, 4], inicio: '10:00', fin: '09:00' })(data);
  assert.deepEqual(con.responsables[0].jornada, { dias: [2, 4], inicio: '10:00', fin: '17:00' });
  const sin = guardarJornadaPersona('b', null)(data);
  assert.equal('jornada' in sin.responsables[1], false);
  assert.equal(guardarJornadaPersona('x', null)(data), data);
});
