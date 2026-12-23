import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearEvaluador, resumir } from './notas-plan/pruebas/evaluar.js';

const evaluador = crearEvaluador();
const notas = readFileSync(new URL('./notas-plan/pruebas/notas-de-evaluacion.jsonl', import.meta.url), 'utf8')
  .trim().split('\n').map((x) => JSON.parse(x));
const resultados = notas.map((x) => evaluador.evaluar(x));

// Pisos medidos el 22 dic 2026: suben cuando la lectura mejora. El detalle, por
// situación y dimensión, sale con `npm run evaluar:notas`.
test('la lectura de notas no empeora', () => {
  const { enteras, muevenMal, proponenMal, dimensiones } = resumir(resultados);
  assert.ok(notas.length > 150);
  assert.ok(enteras.por >= 64, `completas y bien: ${enteras.por} %`);
  assert.ok(muevenMal.por <= 2, `moverían algo no dicho sin preguntar: ${muevenMal.por} %`);
  assert.ok(proponenMal.por <= 9, `propondrían algo no dicho: ${proponenMal.por} %`);
  assert.ok(dimensiones.actividad.por >= 96, `qué actividad es: ${dimensiones.actividad.por} %`);
  assert.ok(dimensiones.cuando.por >= 92, `para cuándo: ${dimensiones.cuando.por} %`);
});

test('una nota sin nada que cambiar se juzga bien y una mal leída no', () => {
  const nota = { p: 'sat', t: 'El campo se atrasa una semana.', e: [{ q: 'fecha', a: 'campo', d: 5 }] };
  assert.equal(evaluador.evaluar(nota).bien, true);
  const otra = evaluador.evaluar({ ...nota, e: [] });
  assert.equal(otra.bien, false);
  assert.equal(otra.muevenMal.length, 1);
  assert.equal(evaluador.evaluar({ ...nota, e: [{ q: 'fecha', a: 'supervision', d: 5 }] }).muevenMal.length, 1);
});

test('campo, trabajo de campo, supervisión e informe de campo son cosas distintas', () => {
  const cual = (t) => evaluador.leer({ p: 'sat', t }).map((x) => x.a).join();
  assert.equal(cual('El campo se atrasa dos días.'), 'campo');
  assert.equal(cual('El trabajo de campo se atrasa dos días.'), 'campo');
  assert.equal(cual('La supervisión se atrasa dos días.'), 'supervision');
  assert.equal(cual('La supervisión de campo se atrasa dos días.'), 'supervision');
  assert.equal(cual('El informe de campo se atrasa dos días.'), 'informecampo');
  assert.equal(cual('El informe se atrasa dos días.'), 'informe');
  assert.equal(cual('Lima Norte se atrasa dos días.'), 'campo.norte');
  // El campo como lugar: alguien fue o está ahí, y el plan no cambia.
  assert.equal(cual('Hoy fui al campo con Bruno, todo tranquilo.'), '');
  assert.equal(cual('Bruno se queda en campo hasta el viernes.'), '');
  assert.equal(cual('El campo se queda abierto hasta el viernes.'), 'campo');
});

test('quien se corrige, habla de otro proyecto o cuenta otra vez se entiende', () => {
  const lee = (p, t) => evaluador.leer({ p, t }).map((x) => [x.q, x.p, x.a, x.v == null ? null : new Date(x.v * 864e5).toISOString().slice(5, 10)].join(' ')).join('; ');
  assert.equal(lee('sat', 'El informe final pasa al 22 de febrero, no, perdón, al 23.'), 'fecha sat informe 02-23');
  assert.equal(lee('sat', 'La supervisión no, el campo es el que se corre dos días.'), 'fecha sat campo 01-22');
  assert.equal(lee('sat', 'El piloto de movilidad pasa al 15 de enero.'), 'fecha vial piloto 01-15');
  assert.equal(lee('sat', 'El año pasado el campo se atrasó dos semanas.'), '');
  assert.equal(lee('sat', 'No llegamos con el informe final, pasa al 22 de febrero.'), 'fecha sat informe 02-22');
  assert.equal(lee('sat', 'El campo cierra un día después, el 21 de enero.'), 'fecha sat campo 01-21');
});
