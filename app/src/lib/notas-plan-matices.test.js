// Frases que cambian de sentido por un detalle (fallas del 23 dic): rangos,
// partes, días que no se trabajan, encargos a varios, dudas y correcciones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { textoADocumento } from './bitacora-richtext.js';
import { fechaCompleta } from './fechas-naturales.js';
import { registrarExtras } from './registro-reporte.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { anclaDe, conSuTipo, crearTaller, leerNota } from './notas-plan/nota.js';

const HOY = '2026-12-23';
const hoy = deIso(HOY);
const data = demoDataset({ conReunion: true, hoy: HOY });
const base = data.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const taller = crearTaller(data, { hoy });
const nombre = (id) => taller.de(base).base.t.find((t) => t.id === id)?.n;
const leer = (texto, anclas = []) => leerNota(taller, texto, { base, anclas });
const dicho = (op) => [op.o, nombre(op.t), Number.isFinite(op.v) ? aIso(op.v) : op.k ?? null];
const lee = (texto) => leer(texto).lecturas.filter((x) => x.op.o !== 'sobre').map((x) => (x.op.o === 'duda' ? ['?', ...x.opciones.map(dicho)] : dicho(x.op)));
const cambia = (texto, anclas = []) => {
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const { pedidos } = pedidosDeNota({ data, taller, documento, doc, nota: leer(documento.texto, anclas), hoy });
  return pedidos.filter((p) => !p.op.startsWith('nota.')).map(({ op, args }) => ({ op, ...args, nombre: args.nombre ?? [...data.macros, ...data.micros].find((x) => x.id === args.id)?.nombre }));
};
const CAMPO = 'Trabajo de campo';

test('un rango dicho del final no cambia el inicio: se pregunta cuál de los dos días', () => {
  for (const verbo of ['termina', 'cierra']) {
    assert.deepEqual(lee(`El campo ${verbo} entre el 25 y el 27 de enero`), [['?', ['fin', CAMPO, '2027-01-27'], ['fin', CAMPO, '2027-01-25']]]);
  }
  assert.deepEqual(cambia('El campo termina entre el 25 y el 27 de enero'), []);
  // El de todo el trabajo sí dice los dos.
  assert.deepEqual(lee('El campo va del 21 de diciembre al 27 de enero'), [['ini', CAMPO, '2026-12-21'], ['fin', CAMPO, '2027-01-27']]);
  // Se confirma el otro día.
  const [duda] = leer('El campo termina entre el 25 y el 27 de enero').lecturas;
  assert.deepEqual(dicho(leer('El campo termina entre el 25 y el 27 de enero', [anclaDe(duda, duda.opciones[1])]).lecturas[0].op), ['fin', CAMPO, '2027-01-25']);
  assert.deepEqual(lee('El campo se atrasa de 3 a 5 días'), [['mover', CAMPO, 5]]);
});

test('una parte terminada no cierra la actividad', () => {
  for (const t of ['El campo de Lima Norte ya terminó, falta Lima Sur', 'El campo terminó en Lima Norte', 'El campo en Arequipa ya terminó', 'El 80 % del trabajo de campo está listo']) {
    assert.deepEqual(lee(t), [['?', ['hecho', CAMPO, null]]], t);
    assert.deepEqual(cambia(t), [], t);
  }
  for (const t of ['El trabajo de campo ya terminó', 'El 100 % del trabajo de campo está listo', 'Ya terminó el trabajo de campo de la Municipalidad de Lima']) assert.deepEqual(lee(t), [['hecho', CAMPO, null]], t);
});

test('un día que no se trabaja se pregunta: el hábil de antes o el de después', () => {
  const opciones = (v1, v2) => [['?', ['fin', CAMPO, v1], ['fin', CAMPO, v2]]];
  assert.deepEqual(lee('El campo termina el sábado 9 de enero'), opciones('2027-01-08', '2027-01-11'));
  assert.deepEqual(lee('El campo termina el 25 de diciembre'), opciones('2026-12-24', '2026-12-28'));
  const [duda] = leer('El campo termina el sábado 9 de enero').lecturas;
  assert.deepEqual(dicho(leer('El campo termina el sábado 9 de enero', [anclaDe(duda, duda.opciones[1])]).lecturas[0].op), ['fin', CAMPO, '2027-01-11']);
  // "A fin de mes" no nombra un día.
  assert.ok(!leer('El campo termina a fines de enero').lecturas.some((x) => x.opciones?.filter((o) => nombre(o.t) === CAMPO).length > 1));
});

test('un encargo a varias personas queda a nombre de todas', () => {
  const quienes = (t) => leer(t).lecturas.find((x) => x.op.o === 'pend')?.op.r;
  assert.deepEqual(quienes('Carla y Bruno, para el 5 necesito el reporte de supervisión'), ['Carla', 'Bruno']);
  assert.deepEqual(quienes('Carla, Bruno y Hugo, para el 5 necesito el reporte de supervisión'), ['Carla', 'Bruno', 'Hugo']);
  assert.deepEqual(quienes('Carla con Bruno envían el reporte de supervisión el 5'), ['Carla', 'Bruno']);
  assert.equal(quienes('Carla envía la base a Bruno el 5 de enero'), 'Carla');
  // A cada quien lo suyo sigue separado.
  assert.deepEqual(leer('Carla envía el avance el 4 y Bruno la base el 5').lecturas.filter((x) => x.op.o === 'pend').map((x) => x.op.r), ['Carla', 'Bruno']);
  assert.equal(cambia('Carla y Bruno, para el 5 necesito el reporte de supervisión')[0].responsableIds.length, 2);
});

test('lo que se evalúa o se quiere queda por confirmar', () => {
  for (const t of ['Estamos evaluando mover el campo al 27 de enero', 'Queremos adelantar el campo al 13 de enero', 'El cliente quiere que el campo termine el 27 de enero', 'Salvo que llegue la autorización, el campo se atrasa una semana']) {
    assert.equal(leer(t).lecturas[0].op.o, 'quiza', t);
    assert.deepEqual(cambia(t), [], t);
  }
});

test('"todo se corre" mueve lo que falta: lo empezado conserva su inicio y lo vencido se pregunta', () => {
  const texto = 'Todo se corre una semana';
  const antes = cambia(texto);
  const de = (lista, n) => lista.find((p) => p.nombre === n);
  assert.deepEqual([de(antes, CAMPO).inicio, de(antes, CAMPO).fin], [undefined, '2027-01-27']);
  for (const n of ['Revisión del instrumento', 'Ajuste de preguntas filtro', 'Capacitación de encuestadores']) assert.equal(de(antes, n), undefined, n);
  const duda = leer(texto).lecturas.find((x) => x.op.o === 'duda');
  assert.deepEqual(duda.opciones[0].cuales.map(nombre), ['Revisión del instrumento', 'Capacitación de encuestadores']);
  assert.equal(de(cambia(texto, [anclaDe(duda, duda.opciones[0])]), 'Revisión del instrumento').fin, '2026-12-23');
  assert.ok(!leer(texto, [anclaDe(duda, null)]).lecturas.some((x) => x.op.o === 'duda'));
});

test('una corrección en la frase siguiente es lo que vale, y lo anterior queda tachado', () => {
  const vale = (t) => { const x = leer(t).lecturas.find((y) => y.tacha); return [...dicho(x.op), t.slice(x.tacha.i, x.tacha.i + x.tacha.l)]; };
  assert.deepEqual(vale('El campo se atrasa una semana. Mejor dos semanas'), ['mover', CAMPO, 10, 'una semana']);
  assert.deepEqual(vale('El campo termina el 27 de enero. Corrección: termina el 29'), ['fin', CAMPO, '2027-01-29', '27 de enero']);
  for (const t of ['El campo se atrasa una semana. Al final no se atrasa', 'El campo se atrasa una semana. Se queda como estaba']) assert.deepEqual(cambia(t), [], t);
  const encargo = (t) => leer(t).lecturas.find((x) => x.op.o === 'pend').op;
  assert.equal(encargo('Carla envía el reporte de supervisión el 5. No, Bruno').r, 'Bruno');
  assert.equal(encargo('Carla envía el reporte de supervisión el 5. Mejor que lo envíe Bruno').r, 'Bruno');
  assert.equal(aIso(encargo('Carla envía el reporte de supervisión el 5. Mejor el 7').v), '2027-01-07');
  // Otra actividad u otra cosa no corrige nada.
  assert.equal(leer('El campo se atrasa una semana. Mejor la supervisión dos semanas').lecturas.some((x) => x.tacha), false);
});

test('la actividad escrita con su nombre completo sale primero', () => {
  const [duda] = lee('El trabajo de campo termina el 21 de enero');
  assert.deepEqual(duda.slice(0, 2), ['?', ['fin', CAMPO, '2027-01-21']]);
});

test('una lección dice si funcionó bien o está por mejorar', () => {
  const texto = 'Lección: funcionó muy bien hacer el piloto en dos zonas';
  const [duda] = leer(texto).lecturas;
  assert.deepEqual(duda.opciones.map((o) => o.tipo), ['repetir', 'mejorar']);
  const { i, t } = conSuTipo(duda, duda.opciones[1]);
  const escrito = texto.slice(0, i) + t + texto.slice(i);
  assert.equal(escrito, 'Lección por mejorar: funcionó muy bien hacer el piloto en dos zonas');
  assert.equal(leer(escrito).lecturas.length, 0);
  const tipos = (nota) => registrarExtras([{ proyectoId: base, texto: nota }], { fecha: HOY })(data).lecciones.at(-1);
  assert.equal(tipos(escrito).tipo, 'mejorar');
  assert.equal(tipos(texto).tipo, 'repetir');
  assert.equal(tipos('Lección: no funcionó llamar de noche').tipo, 'mejorar');
  assert.equal(tipos(escrito).aprendizaje, 'funcionó muy bien hacer el piloto en dos zonas');
});

test('"15/1" y "15 ene" son el mismo día', () => {
  for (const t of ['15/1', '15 ene']) assert.equal(fechaCompleta(t, HOY).valor, '2027-01-15');
});

test('un tramo ya leído no detiene la escritura', () => {
  // Lo leído queda en blanco, y ese hueco hacía tardar varios segundos.
  const conHueco = `${' '.repeat(180)}el campo de Lima`;
  const t0 = performance.now();
  leer(conHueco);
  const tardo = Math.round(performance.now() - t0);
  assert.ok(tardo < 1000, `tardó ${tardo} ms`);
});

test('adelantar todo no deja un paso fuera de su actividad', () => {
  const [campo] = cambia('Todo se adelanta cuatro semanas').filter((p) => p.nombre === CAMPO);
  const pasos = data.micros.filter((x) => x.macroId === data.macros.find((m) => m.proyectoId === base && m.nombre === CAMPO).id && x.estado !== 'hecha');
  assert.ok(campo.fin >= pasos.map((x) => x.fin ?? x.fecha).sort().at(-1), campo.fin);
});

test('una lección que se deja solo como texto no se registra', () => {
  const texto = 'Lección: funcionó muy bien hacer el piloto en dos zonas';
  const registra = (anclas) => {
    const doc = textoADocumento(texto);
    const documento = leerDocumento(doc);
    const { notas } = pedidosDeNota({ data, taller, documento, doc, nota: leer(documento.texto, anclas), hoy });
    return registrarExtras(notas, { fecha: HOY, autorId: null })(data).lecciones.length - data.lecciones.length;
  };
  const [duda] = leer(texto).lecturas;
  assert.equal(registra([]), 1);
  assert.equal(registra([anclaDe(duda, null)]), 0);
});
