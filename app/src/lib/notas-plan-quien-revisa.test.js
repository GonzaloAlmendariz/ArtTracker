// La revisión del equipo y la del cliente no son la misma, y lo que pide
// cambiar el cliente queda como pendiente de quien lo hace.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { crearTaller, leerNota } from './notas-plan/nota.js';

const HOY = '2027-01-15';
const data = demoDataset({ hoy: HOY });
const id = (nombre) => data.responsables.find((r) => r.nombre === nombre).id;
const [uno] = data.proyectos;
const modelo = data.macros[0];
const actividad = (clave, nombre, inicio, fin, quien) => ({
  ...modelo, id: clave, proyectoId: uno.id, nombre, inicio, fin, estado: 'pendiente', historial: [], espera: null, responsableId: id(quien), responsableIds: [id(quien)], predecesoraClave: null,
});
const paso = (macroId, clave, nombre, fecha, quien, estado = 'pendiente') => ({
  id: clave, proyectoId: uno.id, macroId, nombre, fecha, fechaFin: null, dias: 1, estado, responsableId: id(quien), responsableIds: [id(quien)], predecesoraClave: null,
});
Object.assign(uno, { codigo: 'SAT-2026', nombre: 'Encuesta de satisfacción', cliente: 'Municipalidad', entregables: [], insumos: [], deadline: '2027-02-26' });
data.proyectos = [uno];
data.macros = [
  actividad('propuesta', 'Propuesta de gráficos y paletas para la Municipalidad', '2027-01-18', '2027-01-22', 'Bruno'),
  actividad('finales', 'Versión final de los gráficos', '2027-01-25', '2027-01-27', 'Bruno'),
];
data.micros = [
  paso('propuesta', 'borrador', 'Borrador de la propuesta de gráficos', '2027-01-18', 'Bruno'),
  paso('propuesta', 'revision', 'Revisión de la propuesta de gráficos', '2027-01-19', 'Carla'),
  paso('propuesta', 'envio', 'Envío de la propuesta de gráficos a la Municipalidad', '2027-01-19', 'Carla'),
  paso('propuesta', 'comentarios', 'Comentarios de la Municipalidad (hasta el viernes)', '2027-01-22', 'Carla'),
  paso('finales', 'finales-revision', 'Revisión de los gráficos finales', '2027-01-26', 'Carla'),
];
const taller = crearTaller(data, { hoy: deIso(HOY), yoId: id('Carla') });
const leer = (texto) => leerNota(taller, texto, { base: uno.id });
const corto = (t) => String(t).replace(/^m[ai]cro:/, '');
const una = (op) => [op.o, op.q ?? corto(op.t), ...(op.r || op.de ? [op.r || op.de] : []), ...(Number.isFinite(op.v) ? [aIso(op.v).slice(5)] : [])];
const dice = (texto) => leer(texto).lecturas.filter((x) => x.op.o !== 'sobre').map((x) => (x.op.o === 'duda' ? x.opciones.map((o) => una(o)) : una(x.op)));
const nombrada = (texto) => leer(texto).capsulas.filter((c) => c.k === 'act').map((c) => corto(c.v));

test('la revisión de la propuesta, sin decir de quién, no se toma como la de quien escribe', () => {
  assert.deepEqual(nombrada('En la revisión de la propuesta de gráficos'), ['propuesta']);
  assert.deepEqual(nombrada('En la revisión de la propuesta de gráficos la Municipalidad pidió otra paleta.')[0], 'comentarios');
  assert.deepEqual(nombrada('Mi revisión de la propuesta de gráficos'), ['revision']);
  // Elegida de una lista, es esa.
  const dicho = 'Revisión de la propuesta de gráficos pasa al 20 de enero';
  assert.equal(leerNota(taller, dicho, { base: uno.id, fijas: [{ i: 0, l: 36 }] }).lecturas[0].op.o, 'fin');
  // Si el plan no la manda a revisar a nadie más, es la del equipo.
  assert.deepEqual(nombrada('La revisión de los gráficos finales'), ['finales-revision']);
});

test('al cambiar la fecha de una revisión que puede ser de los dos, se pregunta cuál', () => {
  assert.deepEqual(dice('La revisión de la propuesta de gráficos pasa al 20 de enero.'), [[['fin', 'revision', '01-20'], ['fin', 'comentarios', '01-20']]]);
  assert.deepEqual(dice('La revisión de la propuesta de gráficos pasa al 25 de enero.'), [[['fin', 'comentarios', '01-25'], ['fin', 'revision', '01-25']]]);
  assert.deepEqual(dice('Mi revisión de la propuesta de gráficos pasa al 20 de enero.'), [['fin', 'revision', '01-20']]);
  assert.deepEqual(dice('Reviso la propuesta de gráficos el 20 de enero.'), [['fin', 'revision', '01-20']]);
});

test('lo que revisa el cliente nunca mueve la revisión del equipo', () => {
  assert.deepEqual(dice('La Municipalidad revisará la propuesta de gráficos hasta el 25 de enero.'), [['fin', 'comentarios', '01-25']]);
  assert.deepEqual(dice('La Municipalidad revisará los gráficos finales hasta el 29 de enero.'), [['espera', 'Comentarios de la versión final de los gráficos', 'Municipalidad', '01-29']]);
  for (const texto of ['La Municipalidad ya revisó la propuesta de gráficos.', 'El cliente ya revisó la propuesta de gráficos.', 'A la Municipalidad no le gustaron los colores de la propuesta de gráficos.', 'La Municipalidad me envió sus comentarios de la propuesta de gráficos.']) {
    assert.deepEqual(dice(texto), [[['hecho', 'comentarios']]], texto);
  }
  for (const texto of ['La Municipalidad pidió la propuesta de gráficos.', 'Cuando la Municipalidad revisó la propuesta de gráficos.']) assert.deepEqual(dice(texto).flat().filter(([o]) => o === 'hecho'), [], texto);
});

test('lo que hay que cambiar es un pendiente, con quién y para cuándo', () => {
  const bien = [[['hecho', 'comentarios']], ['pend', 'Cambiar los colores', 'Bruno', '01-26']];
  for (const texto of [
    'La Municipalidad revisó la propuesta de gráficos y le gustó, salvo los colores. Bruno los cambia y me los pasa el martes 26 de enero.',
    'En la revisión de la propuesta de gráficos la Municipalidad indicó que le gustó, salvo los colores, por lo que Bruno los cambiará y me los pasará el martes 26 de enero.',
    'En la revisión de la propuesta de gráficos la Municipalidad pidió cambiar los colores, Bruno me los pasa el martes 26 de enero.',
    'La Municipalidad aprobó la propuesta de gráficos pero pidió cambiar los colores. Bruno los cambia para el 26 de enero.',
    'A la Municipalidad le gustó la propuesta de gráficos menos los colores. Bruno cambia los colores y me los pasa el 26 de enero.',
  ]) assert.deepEqual(dice(texto), bien, texto);
  assert.deepEqual(dice('La Municipalidad ya revisó la propuesta de gráficos y pidió otra paleta, Bruno la cambia para el 26 de enero.')[1], ['pend', 'Cambiar la paleta', 'Bruno', '01-26']);
  // Lo que ya pasó no es un pendiente.
  assert.deepEqual(dice('No les gustaron los colores, Bruno ya los cambió.').filter(([o]) => o === 'pend'), []);
});

test('"la revisión terminó el 22" es el paso que el cliente ya tenía ese día', () => {
  const x = leer('En la revisión de la propuesta de gráficos termino el 22 de enero').lecturas.find((y) => y.op.igual);
  assert.equal(corto(x.op.t), 'comentarios');
});

test('un nombre escrito entero no parte su aclaración en una fecha', () => {
  const texto = 'Comentarios de la Municipalidad (hasta el viernes) pasan al 25 de enero.';
  assert.deepEqual(dice(texto), [['fin', 'comentarios', '01-25']]);
  const nombre = leer(texto).capsulas.find((c) => c.k === 'act');
  assert.equal(texto.slice(nombre.i, nombre.i + nombre.l), 'Comentarios de la Municipalidad (hasta el viernes)');
});
