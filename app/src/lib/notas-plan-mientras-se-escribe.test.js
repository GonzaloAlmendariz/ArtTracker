// Lo que se ve palabra por palabra: nada a medias y nada que aparezca y se vaya.
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { valeOfrecer } from './notas-plan/completar.js';
import { aIso, deIso } from './notas-plan/dias.js';
import { loQueSeVe, oracionCerrada, quedaColgada } from './notas-plan/mientras-se-escribe.js';
import { crearTaller, leerNota } from './notas-plan/nota.js';

const HOY = '2026-12-22';
const data = demoDataset({ hoy: HOY });
const pid = data.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const taller = crearTaller(data, { hoy: deIso(HOY) });
const nombre = (id) => taller.de(pid).base.t.find((t) => t.id === id)?.n;
const ver = (vista) => vista.nota.lecturas.filter((x) => x.op.o !== 'sobre').map(({ op }) => {
  const dicho = op.o === 'duda' ? op.c : op;
  return `${op.o === 'duda' ? '¿' : ''}${dicho.o} ${dicho.q ?? nombre(dicho.t) ?? ''}${Number.isFinite(dicho.v) ? ` ${aIso(dicho.v).slice(5)}` : ''}`.trim();
});

// Teclea sin parar; `pausas`: después de qué texto se detiene.
function teclear(texto, pausas = []) {
  const pasos = [];
  let vista = null;
  const leer = (dicho, asentada) => {
    const palabra = dicho.match(/[\p{L}\d]+$/u)?.[0];
    const tecleando = palabra && !asentada ? [dicho.length - palabra.length, palabra.length] : null;
    vista = loQueSeVe(leerNota(taller, dicho, { base: pid, tecleando }), vista, { cursor: dicho.length, asentada: asentada || oracionCerrada(dicho) });
    if (ver(vista).join() !== (pasos.at(-1) ?? []).join()) pasos.push(ver(vista));
  };
  for (let i = 1; i <= texto.length; i += 1) {
    leer(texto.slice(0, i), false);
    if (pausas.some((p) => texto.slice(0, i).endsWith(p))) leer(texto.slice(0, i), true);
  }
  return pasos;
}

test('una fecha a medio decir no mueve el plan dos veces', () => {
  assert.deepEqual(teclear('El trabajo de campo termina el 15 de enero y seguimos con lo demás'), [['fin Trabajo de campo 01-15']]);
  assert.deepEqual(teclear('El trabajo de campo se atrasa tres días porque llueve.').map((v) => v.length), [1]);
});

test('lo que se pregunta y los pendientes a medias esperan la pausa o el punto', () => {
  const texto = 'Bruno termina el lunes';
  assert.deepEqual(teclear(texto), []);
  assert.equal(teclear(texto, ['lunes']).length, 1);
  assert.equal(teclear(`${texto}.`).length, 1);
  // En una pausa tras "que" o "la" todavía no hay nada que mostrar.
  assert.deepEqual(teclear('Bruno inicia la', ['la']), []);
});

test('lo que ya se vio se queda mientras se sigue escribiendo', () => {
  const texto = 'El trabajo de campo termina el 15 de enero, así que el informe';
  const pasos = teclear(texto, ['enero,']);
  assert.ok(pasos.every((v) => v.includes('fin Trabajo de campo 01-15')), JSON.stringify(pasos));
});

test('dónde se corta una frase', () => {
  for (const t of ['inicia la', 'pasa al', 'el 15 de', 'finalizó así que', 'se atrasan 1 ', 'pero no']) assert.ok(quedaColgada(t), t);
  for (const t of ['termina el lunes', 'el 15 de enero', 'el 18', 'la codificación']) assert.ok(!quedaColgada(t), t);
  for (const t of ['Ya está.', 'Llegó la base. ', 'uno\n', 'pasa al 18. ']) assert.ok(oracionCerrada(t), t);
  for (const t of ['a las 5 p. ', 'el 18.', 'la base']) assert.ok(!oracionCerrada(t), t);
});

test('en gris no se ofrecen dos letras', () => {
  assert.deepEqual([' (sin tablas)', 'ón', 'os', 'iel'].map(valeOfrecer), [true, false, false, true]);
});
