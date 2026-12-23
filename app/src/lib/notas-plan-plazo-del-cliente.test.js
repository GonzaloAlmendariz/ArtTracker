// Lo que el cliente tiene para responder es un paso suyo: cambia sus comentarios,
// nunca el envío ni la actividad entera.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { crearTaller, leerNota } from './notas-plan/nota.js';

const HOY = '2027-01-15';
const base = demoDataset({ hoy: HOY });
const id = (nombre) => base.responsables.find((r) => r.nombre === nombre).id;
const [uno] = base.proyectos;
const modelo = base.macros[0];
const actividad = (clave, nombre, inicio, fin, quien) => ({
  ...modelo, id: clave, proyectoId: uno.id, nombre, inicio, fin, estado: 'pendiente', historial: [], espera: null, responsableId: id(quien), responsableIds: [id(quien)], predecesoraClave: null,
});
const paso = (macroId, clave, nombre, fecha, quien) => ({
  id: clave, proyectoId: uno.id, macroId, nombre, fecha, fechaFin: null, dias: 1, estado: 'pendiente', responsableId: id(quien), responsableIds: [id(quien)], predecesoraClave: null,
});
Object.assign(uno, { codigo: 'SAT-2026', nombre: 'Encuesta de satisfacción', cliente: 'Municipalidad', entregables: [], insumos: [], deadline: '2027-02-26' });
const macros = [
  actividad('estructura', 'Propuesta de estructura del informe', '2027-01-18', '2027-01-20', 'Bruno'),
  actividad('propuesta', 'Propuesta de gráficos y paletas para la Municipalidad', '2027-01-18', '2027-01-22', 'Bruno'),
  actividad('finales', 'Versión final de los gráficos', '2027-01-25', '2027-01-27', 'Bruno'),
];
const micros = [
  paso('propuesta', 'borrador', 'Borrador de la propuesta de gráficos', '2027-01-18', 'Bruno'),
  paso('propuesta', 'revision', 'Revisión de la propuesta de gráficos', '2027-01-19', 'Carla'),
  paso('propuesta', 'envio', 'Envío de la propuesta de gráficos a la Municipalidad', '2027-01-19', 'Carla'),
  paso('propuesta', 'comentarios', 'Comentarios de la Municipalidad (hasta el viernes)', '2027-01-22', 'Carla'),
  paso('finales', 'finales-revision', 'Revisión de los gráficos finales', '2027-01-26', 'Carla'),
];
const conPasos = (pasos) => {
  const data = { ...base, proyectos: [uno], macros, micros: pasos };
  const taller = crearTaller(data, { hoy: deIso(HOY), yoId: id('Carla') });
  const corto = (t) => String(t).replace(/^m[ai]cro:/, '');
  const una = (op) => [op.igual ? 'igual' : op.o, op.q ?? corto(op.t), ...(op.de ? [op.de] : []), ...(Number.isFinite(op.v) ? [aIso(op.v).slice(5)] : []), ...(op.k ? [op.k] : [])];
  return (texto) => leerNota(taller, texto, { base: uno.id }).lecturas.filter((x) => x.op.o !== 'sobre' || x.op.igual).map((x) => (x.op.o === 'duda' ? x.opciones.map(una) : una(x.op)));
};
const dice = conPasos(micros);

test('"le mando la propuesta el 19 y ellos tienen hasta el 22": el envío es de quien escribe y el plazo, del cliente', () => {
  const comoEsta = [['igual', 'envio'], ['igual', 'comentarios']];
  assert.deepEqual(dice('Aquí la lógica es que yo le mando la propuesta el 19 y ellos tienen hasta el viernes 22 para darme sus comentarios y decisiones.'), comoEsta);
  assert.deepEqual(dice('Le mando la propuesta de gráficos a la Municipalidad el 19 de enero y tienen hasta el viernes 22 para darme sus comentarios.'), comoEsta);
  assert.deepEqual(dice('Envío la propuesta de gráficos el 20 de enero y ellos tienen hasta el lunes 25 para darme sus comentarios.'), [['fin', 'envio', '01-20'], ['fin', 'comentarios', '01-25']]);
});

test('el plazo del cliente se cuenta desde que se le envía', () => {
  assert.deepEqual(dice('La propuesta de gráficos sale el 20 de enero y la Municipalidad tiene tres días para responder.'), [['fin', 'envio', '01-20'], ['fin', 'comentarios', '01-25']]);
  assert.deepEqual(dice('La Municipalidad me pide dos días más para revisar la propuesta de gráficos.'), [['mover', 'comentarios', 2]]);
  // "Necesita una semana": puede ser desde el envío o además de lo que tenía.
  assert.deepEqual(dice('La Municipalidad necesita una semana para revisar la propuesta de gráficos.'), [[['fin', 'comentarios', '01-26'], ['mover', 'comentarios', 5]]]);
});

test('dicho de otras formas, siempre son sus comentarios', () => {
  for (const texto of [
    'La Municipalidad tiene hasta el 25 de enero para darme sus comentarios de la propuesta de gráficos.',
    'Le doy a la Municipalidad hasta el 25 de enero para comentar la propuesta de gráficos.',
    'La Municipalidad me da sus comentarios de la propuesta de gráficos el 25 de enero.',
    'La Municipalidad responde sobre la propuesta de gráficos el 25 de enero.',
  ]) assert.deepEqual(dice(texto), [['fin', 'comentarios', '01-25']], texto);
  // Sin decir de qué, se pregunta.
  assert.deepEqual(dice('La Municipalidad tiene hasta el 25 de enero para darme sus comentarios.'), [[['fin', 'comentarios', '01-25']]]);
});

test('si el plan no tiene ese paso, se espera su respuesta', () => {
  assert.deepEqual(dice('La Municipalidad tiene hasta el 29 de enero para revisar los gráficos finales.'), [['espera', 'Comentarios de la versión final de los gráficos', 'Municipalidad', '01-29']]);
});

test('el plazo de alguien del equipo no es del cliente', () => {
  assert.ok(dice('Tengo hasta el 20 de enero para revisar la propuesta de gráficos.').flat(2).every((x) => x !== 'comentarios'));
  assert.ok(!dice('Quizá la Municipalidad responda el 25 de enero.').some((x) => x[0] === 'fin'));
});

test('que el cliente envíe sus comentarios no es el envío de quien escribe', () => {
  assert.ok(dice('La Municipalidad envió sus comentarios de la propuesta de gráficos hoy.').flat(2).every((x) => x !== 'envio'));
});

test('sin una revisión del equipo en el plan, "la revisión de la propuesta" es la del cliente', () => {
  const sin = conPasos(micros.filter((x) => x.id !== 'revision'));
  assert.deepEqual(sin('La revisión de la propuesta de gráficos pasa al 25 de enero.'), [[['fin', 'comentarios', '01-25']]]);
  assert.deepEqual(sin('La revisión de la propuesta de gráficos terminó el 22 de enero.'), [['igual', 'comentarios']]);
});

test('nombrar antes a alguien de fuera no le pasa lo que hace la actividad', () => {
  assert.deepEqual(dice('Hablé con la Municipalidad. La versión final de los gráficos pasa al 28 de enero.'), [['fin', 'finales', '01-28']]);
});
