import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { crearTaller, leerNota, loLeido } from './notas-plan/nota.js';

const HOY = '2026-12-22';
const data = demoDataset({ hoy: HOY });
const proyecto = data.proyectos.find((p) => p.codigo === 'SAT-2026');
const persona = (nombre) => data.responsables.find((r) => r.nombre === nombre).id;
const modelo = data.macros.find((m) => m.proyectoId === proyecto.id);
const macro = (id, nombre, inicio, fin, quien) => ({
  ...modelo, id, nombre, inicio, fin, estado: 'pendiente', historial: [], espera: null, responsableId: persona(quien), responsableIds: [persona(quien)], predecesoraClave: null,
});
Object.assign(proyecto, { cliente: 'Municipalidad', entregables: [], insumos: [], deadline: '2027-02-26' });
data.macros = [
  macro('m-limpieza', 'Limpieza de encuestas', '2027-01-04', '2027-01-08', 'Bruno'),
  macro('m-base', 'Base final para la Municipalidad', '2027-01-11', '2027-01-18', 'Bruno'),
  macro('m-analisis', 'Análisis de las entrevistas', '2027-01-19', '2027-01-27', 'Bruno'),
];
data.micros = [{
  id: 'p-entrega', proyectoId: proyecto.id, macroId: 'm-limpieza', nombre: 'Entrega de la limpieza', fecha: '2027-01-08', fechaFin: null, dias: 1, estado: 'pendiente', responsableId: persona('Bruno'), responsableIds: [persona('Bruno')], predecesoraClave: null,
}];
data.bitacora = [];
const taller = crearTaller(data, { hoy: deIso(HOY), yoId: persona('Carla') });
const { base } = taller.de(proyecto.id);
const nombre = (id) => base.t.find((t) => t.id === id)?.n;
const leidas = (texto) => leerNota(taller, texto, { base: proyecto.id }).lecturas.filter((x) => x.op.o !== 'sobre');
const dice = (texto) => leidas(texto).map((x) => { const op = loLeido(x); return [op.o, op.q ?? nombre(op.t), ...(op.r ? [op.r] : []), ...(Number.isFinite(op.v) ? [aIso(op.v).slice(5)] : [])]; });

test('lo que piden y a quién se le encarga es un solo pendiente', () => {
  for (const texto of [
    'La Municipalidad pide una comparación con el año anterior por lo que le pedí a Bruno que la haga para el 22 de enero.',
    'La Municipalidad nos pidió algo adicional, una comparación con el año anterior. La hará Bruno para el 22 de enero.',
    'La Municipalidad pidió una comparación con el año anterior, lo cual no estaba previsto, y se la encargué a Bruno para el 22 de enero.',
    'La Municipalidad solicita una comparación con el año anterior. Bruno se encargará de hacerla para el 22 de enero.',
  ]) assert.deepEqual(dice(texto), [['pend', 'Comparación con el año anterior para Municipalidad', 'Bruno', '01-22']], texto);
});

test('"quedamos en el viernes" es la fecha de lo que se venía hablando', () => {
  for (const texto of [
    'La Municipalidad pregunta si puede tener la base final antes, por lo que quedamos en el viernes 15 de enero.',
    'La Municipalidad necesita la base final antes de lo previsto, quedamos en que se la enviamos el 15 de enero.',
    'La Municipalidad pidió la base final antes. Quedamos en el viernes 15 de enero.',
  ]) assert.deepEqual(dice(texto), [['fin', 'Base final para la Municipalidad', '01-15']], texto);
});

test('una pregunta no es una espera ni un pendiente, y sin cambios nada se mueve', () => {
  for (const texto of [
    'Carla preguntó por la entrega a la Municipalidad y le dije que todo se mantiene igual.',
    'Carla pregunta por la base final y todo sigue igual.',
    'Carla consultó por la entrega a la Municipalidad, le indiqué que no hay cambios y que se entrega el 18 de enero.',
  ]) assert.deepEqual(dice(texto), [], texto);
});

test('quien se queda con una actividad, dicho de varias formas', () => {
  for (const texto of [
    'Bruno tiene exámenes, por lo cual Carla se queda con el análisis de las entrevistas.',
    'Bruno no estará esa semana, por lo que hablé con Carla y ella hará el análisis de las entrevistas.',
    'Hablé con Carla y se quedará con el análisis de las entrevistas porque Bruno tiene exámenes.',
  ]) assert.deepEqual(dice(texto), [['resp', 'Análisis de las entrevistas', 'Carla']], texto);
});

test('una decisión se guarda entera', () => {
  assert.deepEqual(dice('Se decidió que los comentarios finales no se codifican y van en un anexo.'), [['dec', 'Los comentarios finales no se codifican y van en un anexo']]);
  assert.deepEqual(dice('Se acordó con la Municipalidad que los comentarios van en un anexo y no se codifican.'), [['dec', 'Los comentarios van en un anexo y no se codifican']]);
});
