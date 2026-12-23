import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { crearTaller, leerNota } from './notas-plan/nota.js';

const HOY = '2026-12-22';
const data = demoDataset({ hoy: HOY });
const base = data.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const persona = (nombre) => data.responsables.find((r) => r.nombre === nombre).id;
const modelo = data.macros.find((m) => m.proyectoId === base && m.nombre === 'Trabajo de campo');

// Una entrega con sus pasos: Bruno la prepara, Carla la revisa y se envía.
const macro = (id, nombre, fin) => ({ ...modelo, id, nombre, inicio: '2026-12-21', fin, estado: 'pendiente', responsableId: persona('Bruno'), responsableIds: [persona('Bruno')], predecesoraClave: null });
const paso = (id, macroId, nombre, dia, estado = 'pendiente') => ({ id, proyectoId: base, macroId, nombre, fecha: dia, fechaFin: null, dias: 1, estado, responsableId: persona('Bruno'), responsableIds: [persona('Bruno')], predecesoraClave: null });
data.macros.push(macro('m-base', 'Base codificada', '2026-12-23'), macro('m-forms', 'Formularios de docentes', '2026-12-30'));
data.micros.push(
  paso('p-borrador', 'm-base', 'Borrador de la base codificada', '2026-12-21', 'hecho'),
  paso('p-revision', 'm-base', 'Revisión de la base codificada', '2026-12-22'),
  paso('p-envio', 'm-base', 'Envío de la base codificada', '2026-12-23'),
  paso('p-subsanacion', 'm-forms', 'Subsanación de los formularios', '2026-12-23'),
  paso('p-revision-uno', 'm-forms', 'Revisión de los formularios', '2026-12-29'),
  paso('p-revision-dos', 'm-forms', 'Revisión 2 de los formularios', '2026-12-30'),
);
const taller = crearTaller(data, { hoy: deIso(HOY) });
const { t: actividades } = taller.de(base).base;
const leer = (texto) => leerNota(taller, texto, { base }).lecturas;
const nombre = (id) => actividades.find((t) => t.id === id)?.n;
const dicho = (op) => `${op.o} ${nombre(op.t)}${Number.isFinite(op.v) ? ` ${aIso(op.v).slice(5)}` : ''}`;
const directo = (texto) => leer(texto).filter((x) => ['fin', 'mover', 'hecho'].includes(x.op.o)).map((x) => dicho(x.op));
const preguntas = (texto) => leer(texto).filter((x) => x.op.o === 'duda').map((x) => x.opciones.map(dicho));
const pendientes = (texto) => leer(texto).filter((x) => x.op.o === 'pend').map((x) => x.op.q);

test('el verbo dice qué paso se hizo', () => {
  assert.deepEqual(directo('Ya revisé la base.'), ['hecho Revisión de la base codificada']);
  assert.deepEqual(directo('Base revisada y conforme.'), ['hecho Revisión de la base codificada']);
  assert.deepEqual(directo('La base está bien, la revisé y se la envié al cliente hoy.'), ['hecho Revisión de la base codificada', 'hecho Envío de la base codificada 12-22']);
});

test('lo que falta, lo que no se hizo y lo que hace alguien de fuera no marca nada', () => {
  for (const texto of ['Falta revisar la base.', 'No revisé la base.', 'Creo que revisé la base.']) {
    assert.deepEqual(directo(texto), [], texto);
  }
});

test('un paso con fecha es el del verbo; si hay dos, se pregunta cuál', () => {
  assert.deepEqual(directo('Voy a revisar la base el lunes 28.'), ['fin Revisión de la base codificada 12-28']);
  assert.deepEqual(directo('Los formularios los reviso el 5 de enero.'), []);
  assert.deepEqual(preguntas('Los formularios los reviso el 5 de enero.')[0].slice(0, 2), ['fin Revisión de los formularios 01-05', 'fin Revisión 2 de los formularios 01-05']);
});

test('un pendiente que el plan ya tiene no se crea otra vez', () => {
  const texto = 'A los formularios les falta una pregunta, Bruno los subsana para mañana.';
  assert.deepEqual(pendientes(texto), []);
  assert.deepEqual(directo(texto), []);
  assert.deepEqual(directo('A los formularios les falta una pregunta, Bruno los subsana para el lunes 28.'), ['fin Subsanación de los formularios 12-28']);
});

test('lo que solo sitúa la frase no cambia de fecha', () => {
  const cambia = directo('Antes de enviarle la base al cliente le pregunto por las etiquetas el lunes 28.');
  assert.ok(!cambia.includes('fin Envío de la base codificada 12-28'));
});

test('lo que le llega a quien escribe no es el envío del plan', () => {
  for (const texto of ['Bruno, la base me la mandas el lunes 28.', 'Bruno me manda la base el lunes 28.']) {
    assert.ok(!directo(texto).includes('fin Envío de la base codificada 12-28'), texto);
  }
  assert.deepEqual(directo('La base está bien. Mañana se envía al cliente.'), []);
  assert.deepEqual(directo('La base está bien. Se envía al cliente el lunes 28.'), ['fin Envío de la base codificada 12-28']);
});

test('la razón explica y no agrega cambios', () => {
  assert.deepEqual(directo('Se atrasan los formularios al 4 de enero porque los nombres de las variables no calzan.'), ['fin Formularios de docentes 01-04']);
  assert.equal(leer('Se atrasan los formularios al 4 de enero porque los nombres de las variables no calzan.').filter((x) => x.op.o === 'riesgo').length, 0);
});

test('si el envío queda para después, lo que terminó es el paso anterior', () => {
  const texto = 'Bruno terminó la base y hoy yo se la mando al cliente a las 5pm.';
  assert.deepEqual(preguntas(texto), [['hecho Revisión de la base codificada', 'hecho Borrador de la base codificada', 'hecho Base codificada']]);
  assert.deepEqual(leer(texto).filter((x) => x.op.o === 'fin').map((x) => [dicho(x.op), x.op.hora]), [['fin Envío de la base codificada 12-22', '17:00']]);
});
