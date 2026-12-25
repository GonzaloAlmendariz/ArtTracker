import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { entregablesDichos } from './notas-plan/frases-de-reunion.js';
import { cambiosAlCorregir, datosAntesDeNota } from './notas-plan/corregir.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { anclaDe, crearTaller, leerNota } from './notas-plan/nota.js';
import { aplicarLote } from './operaciones/index.js';
import { temasDeNotas } from './reunion-estatus.js';
import { quitarPunto } from './puntos-de-reunion.js';

const HOY = '2026-12-28';
const hoy = deIso(HOY);
const data = demoDataset({ hoy: '2026-12-23', conReunion: true });
const sat = data.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const taller = crearTaller(data, { hoy });
const nombre = (id) => taller.de(sat).base.ent.find((e) => e.id === id)?.n;
const leer = (texto, anclas = [], conTaller = taller) => leerNota(conTaller, texto, { base: sat, anclas, aclarar: true });
const propone = (texto) => leer(texto).lecturas.filter((x) => x.op.o === 'duda').map((x) => x.opciones);

const documentoDe = (texto) => { const doc = { type: 'doc', content: texto.split('\n').map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })) }; return { doc, documento: leerDocumento(doc) }; };
function guardar(texto, d = data) {
  const suyo = crearTaller(d, { hoy });
  const x = leer(texto, [], suyo).lecturas.find((y) => y.op.o === 'duda');
  const nota = leer(texto, x ? [anclaDe(x, x.opciones[0])] : [], suyo);
  const r = pedidosDeNota({ data: d, taller: suyo, ...documentoDe(texto), nota, hoy });
  assert.deepEqual(r.fuera, []);
  const res = aplicarLote(d, r.pedidos, { canal: 'interfaz' });
  assert.ok(res.ok, JSON.stringify(res.errores));
  return { ...res, r, nota: res.datos.bitacora.find((n) => n.texto === texto) };
}

test('un entregable se reconoce por su nombre, con su fecha nueva', () => {
  const [[op, ...otras]] = propone('El reporte de control de calidad pasa al 8 de enero');
  assert.deepEqual([op.o, op.que, aIso(op.v), otras.length], ['ent', 'fecha', '2027-01-08', 0]);
  assert.match(nombre(op.id), /^Reporte de control de calidad/);
  assert.equal(nombre(propone('La base limpia y codificada se entrega el 5 de enero')[0][0].id), 'Base limpia y codificada con su libro de códigos');
});

test('el visto bueno solo se ofrece si el entregable está en revisión', () => {
  assert.equal(propone('Visto bueno al reporte de control de calidad')[0][0].que, 'visto');
  assert.deepEqual(propone('Visto bueno a la base limpia'), []);
  // El cliente no puede aprobar lo que todavía no se le envió.
  assert.deepEqual(propone('El cliente aprobó el reporte de control de calidad'), []);
  assert.deepEqual(propone('Falta el visto bueno del reporte de control de calidad').flat().filter((o) => o.o === 'ent'), []);
});

test('dos nombres parecidos se eligen; el número de semana los separa', () => {
  const ent = [{ id: 'a', n: 'Reporte de avance, semana 1' }, { id: 'b', n: 'Reporte de avance, semana 2' }, { id: 'c', n: 'Informe final' }];
  assert.deepEqual(entregablesDichos('el reporte de avance pasa al 5', ent).cuales.map((e) => e.id), ['a', 'b']);
  assert.deepEqual(entregablesDichos('el reporte de avance de la semana 2 pasa al 5', ent).cuales.map((e) => e.id), ['b']);
  assert.equal(entregablesDichos('se avanza con la imprenta', ent), null);
});

test('lo de siempre en una reunión: agendar, un tema y un envío del cliente', () => {
  const [[cita]] = propone('La próxima reunión es el martes 5 a las 10');
  assert.deepEqual([cita.o, cita.q, aIso(cita.v), cita.hora, cita.hasta], ['cita', 'Reunión', '2027-01-05', '10:00', '11:00']);
  assert.equal(propone('La presentación al cliente es el 20 de enero a las 11')[0][0].q, 'Presentación al cliente');
  assert.equal(propone('Vemos el tema del presupuesto en la siguiente reunión')[0][0].q, 'Presupuesto');
  const [[espera]] = propone('La oficina enviará la base de contactos el lunes 4');
  assert.deepEqual([espera.o, espera.q, espera.de, aIso(espera.v)], ['espera', 'Base de contactos', 'Oficina', '2027-01-04']);
});

test('lo que hace alguien del equipo, lo dudoso y lo que no dice día no se proponen', () => {
  for (const frase of ['Bruno enviará la base de contactos el lunes 4', 'La oficina enviará la base cuando pueda', 'La reunión estuvo bien', 'La presentación es el 20 de enero', 'No vemos el presupuesto en la siguiente reunión']) {
    assert.deepEqual(propone(frase).flat().filter((o) => ['cita', 'tema', 'ent', 'espera'].includes(o.o)), [], frase);
  }
});

test('sin confirmar no cambia nada; confirmado, cambia lo que dice', () => {
  const texto = 'El reporte de control de calidad pasa al 8 de enero';
  const sinConfirmar = pedidosDeNota({ data, taller, ...documentoDe(texto), nota: leer(texto), hoy });
  assert.deepEqual(sinConfirmar.pedidos.map((p) => p.op).filter((op) => op !== 'nota.registrar'), []);
  const { datos, nota } = guardar(texto);
  const e = datos.proyectos.find((p) => p.id === sat).entregables.find((x) => /^Reporte de control/.test(x.nombre));
  assert.equal(e.fecha, '2027-01-08');
  assert.deepEqual([nota.plan[0].que, nota.plan[0].a], ['fecha', '2027-01-08']);
});

test('visto bueno desde la nota', () => {
  const { datos, nota } = guardar('Visto bueno al reporte de control de calidad');
  assert.ok(['aprobado', 'entregado'].includes(datos.proyectos.find((p) => p.id === sat).entregables.find((x) => /^Reporte de control/.test(x.nombre)).estado));
  assert.equal(nota.plan[0].que, 'visto_bueno');
});

test('la reunión se agenda una vez, y al corregir la nota se mueve', () => {
  const texto = 'La próxima reunión es el martes 5 a las 10.';
  const { datos, nota } = guardar(texto);
  const evento = datos.eventos.find((e) => e.id === nota.plan[0].id);
  assert.deepEqual([evento.fecha, evento.horaInicio, evento.proyectoId, nota.plan[0].kind], ['2027-01-05', '10:00', sat, 'evento']);
  assert.deepEqual(leer(texto, [], crearTaller(datos, { hoy })).lecturas, []);
  const { datos: antes, movidas } = datosAntesDeNota(datos, nota);
  assert.equal(antes.eventos.length, data.eventos.length);
  const suyo = crearTaller(antes, { hoy });
  const nuevo = 'La próxima reunión es el miércoles 6 a las 10.';
  const x = leer(nuevo, [], suyo).lecturas[0];
  const leida = pedidosDeNota({ data: antes, taller: suyo, ...documentoDe(nuevo), nota: leer(nuevo, [anclaDe(x, x.opciones[0])], suyo), hoy, solo: sat });
  const c = cambiosAlCorregir({ data: datos, antes, nota, texto: nuevo, leida, movidas });
  const { pedidos } = c.pedidosCon(Object.fromEntries(c.filas.map((f) => [f.clave, true])));
  const fin = aplicarLote(datos, pedidos, { canal: 'interfaz' });
  assert.ok(fin.ok, JSON.stringify(fin.errores));
  assert.equal(fin.datos.eventos.length, datos.eventos.length);
  assert.equal(fin.datos.eventos.find((e) => e.id === evento.id).fecha, '2027-01-06');
});

test('un tema para la siguiente reunión sale ese día y se puede quitar', () => {
  const { datos } = guardar('Vemos el tema del presupuesto en la siguiente reunión');
  const [tema] = temasDeNotas(datos, '2027-01-04').get(sat).filter((t) => t.texto === 'Presupuesto');
  assert.ok(tema);
  assert.equal((temasDeNotas(quitarPunto(tema)(datos), '2027-01-04').get(sat) ?? []).some((t) => t.texto === 'Presupuesto'), false);
});

test('un encargo parecido a otro ya anotado se pregunta; uno distinto, no', () => {
  const [ops] = propone('Revisar las encuestas rechazadas de Lima');
  assert.deepEqual(ops.map((o) => o.ya), ['anotado', 'otro']);
  assert.equal(ops[0].anotado, 'Revisar las encuestas rechazadas');
  const x = leer('Revisar las encuestas rechazadas de Lima').lecturas.find((y) => y.op.o === 'duda');
  assert.equal(leer('Revisar las encuestas rechazadas de Lima', [anclaDe(x, ops[1])]).lecturas[0].op.o, 'pend');
  assert.deepEqual(leer('Revisar las encuestas rechazadas de Lima', [anclaDe(x, ops[0])]).lecturas[0].op.anotado, 'Revisar las encuestas rechazadas');
  assert.deepEqual(propone('Escribir al municipio por el pago').flat().filter((o) => o.ya), []);
});
