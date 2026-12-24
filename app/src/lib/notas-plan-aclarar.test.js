// Lo que la nota pregunta después de leerse: los pendientes de otras notas que
// una frase da por terminados y las frases que no se entendieron.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { textoADocumento } from './bitacora-richtext.js';
import { pendienteDeNotas } from './notas-del-area.js';
import { casillasTerminadas } from './notas-plan/casillas.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { filasDelPlan } from './notas-plan/filas.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { loQueSeVe } from './notas-plan/mientras-se-escribe.js';
import { anclaDe, cambiosDe, crearTaller, leerNota } from './notas-plan/nota.js';
import { aplicarLote } from './operaciones/index.js';

const HOY = '2026-12-22';
const hoy = deIso(HOY);
const data = demoDataset({ hoy: HOY });
const abierto = pendienteDeNotas(data, { hoy: HOY }).hacer.find((x) => x.textos[0] === 'Envía la base corregida');
const pid = abierto.proyectoId;
const taller = crearTaller(data, { hoy });
const leer = (texto, anclas = []) => leerNota(taller, texto, { base: pid, anclas, aclarar: true });
const duda = (texto, anclas) => leer(texto, anclas).lecturas.find((x) => x.op.o === 'duda');
const guardar = (texto, anclas) => {
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const nota = leerNota(taller, documento.texto, { base: pid, anclas, aclarar: true });
  const r = pedidosDeNota({ data, taller, doc, documento, nota, hoy });
  const hecho = aplicarLote(data, r.pedidos, { canal: 'interfaz' });
  assert.ok(hecho.ok, JSON.stringify(hecho.errores));
  return hecho.datos;
};
const sigue = (d) => pendienteDeNotas(d, { hoy: HOY }).hacer.some((x) => x.id === abierto.id);

test('contar que algo se hizo pregunta si se cierra el pendiente de otra nota', () => {
  const texto = 'Carla ya envió la base corregida.';
  const x = duda(texto);
  assert.equal(x.op.c.o, 'cierra');
  assert.equal(texto.slice(x.v.i, x.v.i + x.v.l), 'envió');
  // Sin confirmar, el pendiente sigue abierto; en el plan se ve por confirmar.
  assert.ok(sigue(guardar(texto)));
  const plan = taller.conCambios(taller.de(pid).base, cambiosDe(leer(texto), pid));
  const { filas } = filasDelPlan(plan, { hoy, dif: taller.dif, tocadas: new Set([x.op.id]), todos: true });
  assert.equal(filas.find((f) => f.id === x.op.id).dice, 'Por confirmar');
  const despues = guardar(texto, [anclaDe(x, x.opciones[0])]);
  assert.ok(!sigue(despues));
  assert.deepEqual(despues.bitacora.at(-1).plan.map(({ que, nombre }) => [que, nombre]), [['hecha', 'Envía la base corregida']]);
  // Dejarla como texto no cierra nada ni vuelve a preguntar.
  assert.equal(duda(texto, [anclaDe(x, null)])?.op.c.o === 'cierra', false);
  assert.ok(sigue(guardar(texto, [anclaDe(x, null)])));
});

test('marcar hecho un acuerdo no toca otra casilla ni la reabre', () => {
  const indice = Number(abierto.id.split(':').at(-1));
  const lote = (args, d = data) => aplicarLote(d, [{ op: 'acuerdo.marcar_hecho', args: { entradaId: abierto.entradaId, indice, ...args } }], { canal: 'interfaz' });
  assert.equal(lote({ nombre: 'Otra cosa' }).ok, false);
  const hecho = lote({});
  assert.ok(!sigue(hecho.datos));
  assert.equal(lote({}, hecho.datos).ok, false);
});

test('qué frase cierra un pendiente', () => {
  const pendientes = ['Enviar la base corregida', 'Pedir el libro de códigos', 'Revisar las encuestas rechazadas', 'Limpiar los duplicados'].map((n) => ({ n }));
  const cierra = (t, lista = pendientes) => casillasTerminadas(t, lista)?.cuales.map((c) => c.n) ?? [];
  assert.deepEqual(cierra('Ya se mandó la base corregida al cliente.'), ['Enviar la base corregida']);
  assert.deepEqual(cierra('Listo el libro de códigos.'), ['Pedir el libro de códigos']);
  assert.deepEqual(cierra('Bruno limpió los duplicados ayer.'), ['Limpiar los duplicados']);
  assert.deepEqual(cierra('Llegó la base administrativa.', [{ n: 'Esperar la base administrativa', espera: true }]), ['Esperar la base administrativa']);
  for (const t of ['El cliente revisó la base corregida.', 'Bruno va a pedir el libro de códigos.', 'Aparecieron más duplicados.', 'Hay 40 encuestas rechazadas.', 'La base corregida de la semana pasada tenía errores.', '¿Carla envió la base corregida?', 'Le paso la base corregida a Rosa.']) assert.deepEqual(cierra(t), [], t);
});

test('una frase que no se entendió se dice y ofrece respuestas', () => {
  const act = taller.de(pid).base.t.find((t) => !t.hecho && !t.madre && t.a > hoy);
  const frase = (resto) => `${act.n} ${resto}`;
  const x = duda(frase('sale mejor en grupos chicos.'));
  assert.equal(x.sinEntender, true);
  // Sin ninguna pista, Tab la deja como comentario.
  assert.equal(x.opciones[0].o, 'comentario');
  assert.ok(x.opciones.some((o) => o.o === 'hecho') && x.opciones.some((o) => o.o === 'otra-fecha'));
  const lejos = act.b + 14;
  const conDia = duda(frase(`queda conversado con todos, ${Number(aIso(lejos).slice(8))}/${aIso(lejos).slice(5, 7)}/${aIso(lejos).slice(0, 4)}.`));
  if (conDia?.sinEntender) assert.ok(['fin', 'ini'].includes(conDia.opciones[0].o));
  // La respuesta queda en la nota y mueve el plan; el comentario, no.
  const elegida = leer(x.frase, [anclaDe(x, { o: 'fin', t: act.id, v: lejos })]).lecturas;
  assert.deepEqual(elegida.map((y) => [y.op.o, y.op.t, y.op.v]), [['fin', act.id, lejos]]);
  assert.equal(duda(x.frase, [anclaDe(x, { o: 'comentario', t: act.id })]), undefined);
});

test('no se pregunta a medio escribir, ni por datos, ni después de tres comentarios', () => {
  const act = taller.de(pid).base.t.find((t) => !t.hecho && !t.madre);
  const abierta = `${act.n} sale mejor en grupos chicos`;
  const seVe = (cursor) => loQueSeVe(leer(abierta), null, { cursor }).nota.lecturas.some((x) => x.sinEntender);
  assert.equal(seVe(abierta.length), false);
  assert.equal(seVe(null), true);
  for (const resto of ['tiene 38 preguntas.', '¿sale en grupos chicos?']) assert.equal(duda(`${act.n} ${resto}`), undefined, resto);
  const texto = Array.from({ length: 4 }, () => `${act.n} sale mejor en grupos chicos.`).join('\n');
  const anclas = leer(texto).lecturas.filter((x) => x.sinEntender).slice(0, 3).map((x) => anclaDe(x, null));
  assert.equal(anclas.length, 3);
  assert.equal(duda(texto, anclas), undefined);
});
