import test from 'node:test';
import assert from 'node:assert/strict';
import { codigoSugerido, leerFraseDeProyecto } from './frase-proyecto.js';

const HOY = '2026-12-23';
const lee = (t) => { const { nombre, cliente, deadline } = leerFraseDeProyecto(t, HOY); return [nombre, cliente, deadline]; };

test('la frase da nombre, cliente y fecha final', () => {
  assert.deepEqual(lee('Encuesta de satisfacción para la Municipalidad de San Pedro, entrega el 26 de marzo'),
    ['Encuesta de satisfacción', 'Municipalidad de San Pedro', '2027-03-26']);
  assert.deepEqual(lee('diagnóstico de clima para el ministerio de salud, informe final el 12 de enero'),
    ['Diagnóstico de clima', 'Ministerio de salud', '2027-01-12']);
  assert.deepEqual(lee('Línea base educativa, cliente: Fundación Norte, termina 30/06/2027'),
    ['Línea base educativa', 'Fundación Norte', '2027-06-30']);
  assert.deepEqual(lee('Estudio de hábitos el 5 de mayo'), ['Estudio de hábitos', '', '2027-05-05']);
  assert.deepEqual(lee('Censo escolar, entrega el 30 de diciembre'), ['Censo escolar', '', '2026-12-30']);
});

test('lo que no se entiende se queda en el nombre y no se inventa nada', () => {
  assert.deepEqual(lee('Encuesta para docentes'), ['Encuesta para docentes', '', null]);
  assert.deepEqual(lee('Encuesta, entrega el 31 de febrero'), ['Encuesta, entrega el 31 de febrero', '', null]);
  assert.deepEqual(lee('Encuesta de 3 meses'), ['Encuesta de 3 meses', '', null]);
  assert.deepEqual(lee('Evaluación 2026 de 12 escuelas'), ['Evaluación 2026 de 12 escuelas', '', null]);
  assert.deepEqual(lee(''), ['', '', null]);
});

test('el código propuesto no repite uno que ya existe', () => {
  const data = { proyectos: [{ id: 'a', codigo: 'SAT-2027' }] };
  assert.equal(codigoSugerido({ proyectos: [] }, 'Encuesta de satisfacción', 2027), 'SAT-2027');
  assert.notEqual(codigoSugerido(data, 'Encuesta de satisfacción', 2027), 'SAT-2027');
  assert.equal(codigoSugerido(data, '', 2027), null);
});
