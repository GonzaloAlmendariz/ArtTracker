import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { anclaDe, crearTaller, leerNota, loLeido } from './notas-plan/nota.js';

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

test('cada actividad se queda con la fecha que se dijo para ella', () => {
  for (const texto of [
    'Tener la limpieza el 7 de enero para poder tener la base final el 14 de enero.',
    'Vamos a adelantar la limpieza al 7 de enero y así entregar la base final el 14 de enero.',
    'Necesito la limpieza el 7 de enero para enviar la base final el 14.',
  ]) assert.deepEqual(dice(texto), [['fin', 'Limpieza de encuestas', '01-07'], ['fin', 'Base final para la Municipalidad', '01-14']], texto);
});

test('lo que se va a conversar es un pendiente y sus fechas se preguntan', () => {
  const tipos = (texto) => leidas(texto).map((x) => x.op.o);
  const texto = 'Conversar con Bruno la posibilidad de tener  la limpieza el 7 de enero para poner tener la base final el 14 de enero';
  assert.deepEqual(tipos(texto), ['pend', 'duda', 'duda']);
  assert.deepEqual(dice(texto), [
    ['pend', 'Conversar con Bruno la posibilidad de tener la limpieza el 7 de enero'],
    ['fin', 'Limpieza de encuestas', '01-07'], ['fin', 'Base final para la Municipalidad', '01-14'],
  ]);
  // El día de la conversación es del pendiente; el otro, de la actividad.
  assert.deepEqual(dice('Mañana hablar con Bruno para ver si puede terminar la limpieza el 7 de enero.'), [
    ['pend', 'Hablar con Bruno para ver si puede terminar la limpieza el 7 de enero', '12-23'], ['fin', 'Limpieza de encuestas', '01-07'],
  ]);
  assert.deepEqual(tipos('Hay la posibilidad de que la limpieza termine el 7 de enero.'), ['duda']);
});

test('confirmar una de las fechas propuestas no confirma la otra', () => {
  const texto = 'Conversar con Bruno la posibilidad de tener la limpieza el 7 de enero para tener la base final el 14 de enero.';
  const [, limpieza, final] = leidas(texto);
  const con = (...anclas) => leerNota(taller, texto, { base: proyecto.id, anclas }).lecturas.filter((x) => x.op.o !== 'sobre').map((x) => x.op.o);
  assert.deepEqual(con(anclaDe(limpieza, limpieza.op.c)), ['pend', 'fin', 'duda']);
  assert.deepEqual(con(anclaDe(limpieza, limpieza.op.c), anclaDe(final, null)), ['pend', 'fin']);
});

test('lo que va entre asteriscos es contexto y no cambia nada', () => {
  assert.deepEqual(dice('Bruno asume el análisis. * La limpieza se atrasa 2 días y termina el 12 de enero. *'), dice('Bruno asume el análisis.'));
  assert.deepEqual(dice('*Rosa entrega sus trabajos el 8 de enero* La limpieza se atrasa 2 días.'), dice('La limpieza se atrasa 2 días.'));
  // Mientras no se cierra, llega hasta el final del renglón.
  assert.deepEqual(dice('La limpieza se atrasa 2 días. *La base final termina el 20 de ene'), dice('La limpieza se atrasa 2 días.'));
  const nota = leerNota(taller, 'La limpieza se atrasa 2 días *por la mudanza de Bruno*.', { base: proyecto.id });
  assert.equal(nota.lecturas[0].oracion, 'La limpieza se atrasa 2 días por la mudanza de Bruno');
  assert.deepEqual(nota.capsulas.filter((c) => c.k === 'per'), []);
});

test('por qué alguien no está tampoco es algo por hacer', () => {
  for (const texto of ['Bruno tiene que rendir su último examen el 6 de enero.', 'Bruno sale temprano los martes por clases.']) assert.deepEqual(dice(texto), [], texto);
  // Con sus días, unas vacaciones van a Horarios si se confirma; no son un pendiente.
  assert.deepEqual(dice('Bruno está de vacaciones hasta el 5 de enero.').map(([o]) => o), ['ausencia']);
  assert.equal(dice('Bruno tiene que pedir permiso para usar el local el 6 de enero.')[0][0], 'pend');
});
