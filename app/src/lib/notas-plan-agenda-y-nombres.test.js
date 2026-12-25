// Lo que una nota lleva a Horarios y al Calendario, y los nombres que se aprenden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { anclaDe, crearTaller, leerNota } from './notas-plan/nota.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { dichoEn, nombresAprendidos, seAprende } from './notas-plan/nombres-aprendidos.js';
import { aplicarLote } from './operaciones/index.js';

const HOY = '2027-01-06';
const data = demoDataset({ conReunion: true, hoy: HOY });
const SAT = data.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const CTX = { canal: 'interfaz' };
const doc = (texto) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: texto }] }] });
const abrir = (d) => crearTaller(d, { hoy: deIso(HOY) });
const leer = (texto, { anclas = [], d = data } = {}) => leerNota(abrir(d), texto, { base: SAT, anclas, aclarar: true });
const duda = (texto, que, d) => leer(texto, { d }).lecturas.find((x) => x.op.o === 'duda' && x.op.c.o === que);
// Contesta con `elegir` y guarda la nota.
function guardar(d, texto, elegir) {
  const antes = leer(texto, { d });
  const x = antes.lecturas.find((y) => y.op.o === 'duda');
  const op = elegir(x);
  const dicho = seAprende(x, op) ? dichoEn(texto, x, antes.capsulas) : '';
  const nota = leer(texto, { d, anclas: [{ ...anclaDe(x, op), ...(dicho ? { dicho } : {}) }] });
  const r = pedidosDeNota({ data: d, taller: abrir(d), doc: doc(texto), documento: leerDocumento(doc(texto)), nota, hoy: deIso(HOY) });
  assert.equal(r.error, undefined, r.error);
  return { r, datos: aplicarLote(d, r.pedidos, CTX).datos };
}

test('"no trabaja" con sus días se pregunta y va a Horarios', () => {
  const x = duda('Bruno no trabaja la próxima semana.', 'ausencia');
  assert.deepEqual([x.op.c.r, aIso(x.op.c.a), aIso(x.op.c.v)], ['Bruno', '2027-01-11', '2027-01-15']);
  for (const no of ['Si Bruno no viene el lunes, lo cubre Carla.', 'Bruno no está de acuerdo con el 15 de enero.', 'Bruno no viene.']) assert.equal(duda(no, 'ausencia'), undefined, no);
  const { r, datos } = guardar(data, 'Bruno no trabaja la próxima semana.', (y) => y.opciones[0]);
  assert.deepEqual(r.fuera, []);
  assert.deepEqual(datos.bitacora.at(-1).plan.map((c) => [c.que, c.nombre, c.de, c.a]), [['ausencia', 'Bruno', '2027-01-11', '2027-01-15']]);
  assert.equal(duda('Bruno no trabaja la próxima semana.', 'ausencia', datos), undefined, 'Horarios ya lo dice');
});

test('la próxima reunión se pregunta y va al Calendario, con su hora', () => {
  const { datos } = guardar(data, 'La próxima reunión es el martes 12 a las 10.', (y) => y.opciones[0]);
  const e = datos.eventos.at(-1);
  assert.deepEqual([e.titulo, e.fecha, e.horaInicio, e.horaFin, e.proyectoId], ['Reunión', '2027-01-12', '10:00', '11:00', SAT]);
  assert.equal(duda('La próxima reunión es el martes 12 a las 10.', 'reunion', datos), undefined, 'ya está agendada');
  assert.equal(duda('La última reunión fue el martes 5.', 'reunion'), undefined);
});

test('"se envió el 4" es el 4 que pasó', () => {
  const x = leer('El instrumento se envió el 4.').lecturas.find((y) => y.sinEntender);
  assert.deepEqual([x.op.c.o, aIso(x.op.c.v)], ['hecho', '2027-01-04']);
});

test('lo que se contesta dos veces igual va primero la próxima, y se puede olvidar', () => {
  const texto = 'El reporte de avance se atrasa tres días.';
  const otra = (x) => x.opciones.find((o) => o.t !== x.opciones[0].t);
  const primera = duda(texto, 'mover');
  const elegida = otra(primera).t;
  assert.ok(elegida);
  const una = guardar(data, texto, otra).datos;
  assert.deepEqual(nombresAprendidos(una, SAT), [], 'una vez no basta');
  const dos = guardar(una, 'El reporte de avance se atrasa un día.', (x) => x.opciones.find((o) => o.t === elegida)).datos;
  assert.deepEqual(nombresAprendidos(dos, SAT).map((x) => [x.dicho, x.veces]), [['reporte de avance', 2]]);
  const ahora = duda(texto, 'mover', dos);
  assert.equal(ahora.op.o, 'duda', 'se sigue preguntando');
  assert.equal(ahora.op.c.t, elegida);
  assert.equal(ahora.opciones[0].t, elegida);
  const contraria = guardar(dos, 'El reporte de avance se atrasa dos días.', (x) => x.opciones.find((o) => o.t !== elegida)).datos;
  assert.deepEqual(nombresAprendidos(contraria, SAT), [], 'una respuesta contraria lo olvida');
  const olvido = aplicarLote(dos, [{ op: 'nota.olvidar_nombre', args: { proyectoId: SAT, dicho: 'reporte de avance' } }], CTX);
  assert.ok(olvido.ok, JSON.stringify(olvido.errores));
  assert.deepEqual(nombresAprendidos(olvido.datos, SAT), []);
});
