// Lo que ya se envió y vuelve con un problema.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { anclaDe, crearTaller, leerNota } from './notas-plan/nota.js';

const HOY = '2026-12-22';
const data = demoDataset({ hoy: HOY });
const id = (nombre) => data.responsables.find((r) => r.nombre === nombre).id;
const [uno] = data.proyectos;
const modelo = data.macros[0];
const actividad = (clave, nombre, inicio, fin, quien, estado = 'pendiente') => ({
  ...modelo, id: clave, proyectoId: uno.id, nombre, inicio, fin, estado, historial: [], espera: null, responsableId: id(quien), responsableIds: [id(quien)], predecesoraClave: null,
});
const paso = (macroId, clave, nombre, fecha, quien, estado = 'pendiente') => ({
  id: clave, proyectoId: uno.id, macroId, nombre, fecha, fechaFin: null, dias: 1, estado, responsableId: id(quien), responsableIds: [id(quien)], predecesoraClave: null,
});
Object.assign(uno, { codigo: 'SAT-2026', nombre: 'Encuesta de satisfacción', cliente: 'Municipalidad', entregables: [], insumos: [], deadline: '2027-02-26' });
data.proyectos = [uno];
data.macros = [
  actividad('base', '1er entregable: base limpia y codificada', '2026-12-18', '2026-12-22', 'Bruno', 'en_curso'),
  actividad('informe', '2do entregable: informe y bitácora', '2027-01-04', '2027-01-08', 'Hugo'),
];
data.micros = [
  paso('base', 'base-revision', 'Revisión de la base codificada', '2026-12-22', 'Carla'),
  paso('base', 'base-envio', 'Envío de la base codificada a Rosa', '2026-12-22', 'Carla'),
  paso('informe', 'informe-borrador', 'Borrador del informe', '2027-01-05', 'Hugo'),
  paso('informe', 'informe-revision', 'Revisión del informe', '2027-01-07', 'Carla'),
  paso('informe', 'informe-envio', 'Envío del informe a Rosa', '2027-01-08', 'Carla'),
];
const taller = crearTaller(data, { hoy: deIso(HOY), yoId: id('Carla') });
const corto = (t) => String(t).replace(/^m[ai]cro:/, '');
const dice = (texto) => leerNota(taller, texto, { base: uno.id }).lecturas.filter((x) => x.op.o !== 'sobre').map(({ op }) => [
  op.o, ...(op.q ? [op.q, op.r] : [corto(op.t ?? op.c?.t)]), ...(Number.isFinite(op.v) ? [aIso(op.v).slice(5)] : []),
]);

const ENVIADO = [['riesgo', 'base'], ['hecho', 'base-revision'], ['hecho', 'base-envio']];
const CORREGIR = ['pend', 'Corregir la base codificada', 'Bruno', '12-22'];
const ENVIAR = ['pend', 'Enviar la base codificada corregida a Rosa', 'Carla', '12-23'];

test('si el cliente le encontró un problema, ya se envió: corregir y volver a enviar es algo nuevo', () => {
  for (const texto of [
    'Rosa identificó un problema en el 1er entregable por lo que hoy Bruno realiza las correcciones del 1er entregable y mañana se envía.',
    'Rosa idetifco un problema en el 1er entregable por lo que hoy Bruno realiza las correciones del 1er entregable y mañana se envia.',
    'Rosa abrió la base y encontró dos preguntas cruzadas. Bruno las arregla hoy en la tarde y mañana se la vuelvo a mandar.',
    'Rosa dice que faltan dos etiquetas en el 1er entregable, Bruno las corrige hoy y mañana se la reenvío.',
  ]) assert.deepEqual(dice(texto), [...ENVIADO, CORREGIR, ENVIAR], texto);
  assert.deepEqual(dice('Rosa encontró un error en la base codificada. Bruno lo corrige hoy.'), [...ENVIADO, CORREGIR]);
});

test('no se da por enviado lo que todavía no sale, lo que no tiene errores ni lo ya corregido', () => {
  const enviado = (texto) => dice(texto).filter(([o]) => o === 'hecho').map(([, t]) => t);
  assert.deepEqual(enviado('Rosa no encontró errores en el 1er entregable.'), []);
  assert.deepEqual(enviado('Rosa encontró un problema en el 2do entregable, Bruno lo corrige hoy.'), []);
  assert.deepEqual(enviado('Hugo encontró un problema en el 1er entregable, Bruno lo corrige hoy.'), []);
  assert.deepEqual(dice('Rosa encontró errores en la base y Bruno ya los corrigió.'), ENVIADO);
});

test('lo que alguien manda no es el envío al cliente, que hace otra persona', () => {
  const opciones = (texto) => leerNota(taller, texto, { base: uno.id }).lecturas.filter((x) => x.op.o === 'duda').flatMap((x) => x.opciones.map((o) => corto(o.t)));
  // Hugo prepara el informe y Carla lo envía.
  const suyas = opciones('Hugo manda el informe el 6 de enero.');
  assert.ok(suyas.length && !suyas.includes('informe-envio'), JSON.stringify(suyas));
  // Al confirmarlo, es ese paso y no un pendiente nuevo.
  const texto = 'Hugo manda el informe el 6 de enero.';
  const duda = leerNota(taller, texto, { base: uno.id }).lecturas.find((x) => x.op.o === 'duda');
  for (const op of duda.opciones) {
    const elegida = leerNota(taller, texto, { base: uno.id, anclas: [anclaDe(duda, op)] }).lecturas.find((x) => x.elegida);
    assert.deepEqual([elegida.op.o, elegida.op.t, elegida.op.v], [op.o, op.t, op.v]);
  }
  assert.equal(leerNota(taller, 'Carla manda el informe a Rosa el 7 de enero.', { base: uno.id }).lecturas.map((x) => corto(x.op.t ?? '')).at(-1), 'informe-envio');
});
