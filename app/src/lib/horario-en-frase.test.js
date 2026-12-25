import test from 'node:test';
import assert from 'node:assert/strict';
import { leerHorario, registrosDeFrase, restoDePalabra, textoDeDias } from './horario-en-frase.js';

const hoy = '2026-12-25';
const feriados = new Set(['2026-12-25', '2027-01-01']);
const personas = ['Hugo', 'Carla', 'Diana Rivas', 'Diana Soto'].map((nombre, i) => ({ id: `p${i}`, nombre }));
const lee = (t) => leerHorario(t, { personas, hoy, feriados });
const corto = (t) => { const x = lee(t); return [x.persona?.nombre, x.motivo, x.horas, textoDeDias(x), x.problema ?? x.pregunta?.texto]; };

test('lee quién, por qué y qué días, y pregunta cuánto trabaja', () => {
  assert.deepEqual(corto('Hugo con exámenes del 11 al 15 de enero'), ['Hugo', 'Exámenes', null, '11 al 15 ene', '¿Cuánto trabaja esos días?']);
  assert.deepEqual(corto('Hugo con exámenes del 11 al 15 de enero medio día'), ['Hugo', 'Exámenes', 'media', '11 al 15 ene', undefined]);
});

test('vacaciones es no trabajar, y la duración se une al inicio', () => {
  assert.deepEqual(corto('Carla vacaciones desde el 4 de enero por dos semanas'), ['Carla', 'Vacaciones', 0, '4 al 15 ene', undefined]);
  assert.deepEqual(corto('Carla vacaciones del 28 al 8 de enero'), ['Carla', 'Vacaciones', 0, '28 dic al 8 ene', undefined]);
  assert.deepEqual(corto('Carla vacaciones 11/01 al 15/01'), ['Carla', 'Vacaciones', 0, '11 al 15 ene', undefined]);
  assert.deepEqual(corto('Carla vacaciones la próxima semana'), ['Carla', 'Vacaciones', 0, '28 al 31 dic', undefined]);
});

test('"vuelve el 18" es ausente hasta el día de trabajo anterior', () => {
  assert.equal(corto('Hugo sale el 4 y vuelve el 18 de enero')[3], '4 al 15 ene');
  assert.equal(corto('Hugo no está, vuelve el 18 de enero')[3], '28 dic al 15 ene');
});

test('lo dudoso se pregunta, y cada respuesta completa la frase', () => {
  const viernes = lee('Carla no viene los viernes').pregunta;
  assert.deepEqual([viernes.texto, ...viernes.opciones.map((o) => o.label)], ['¿Qué viernes?', 'El 8 ene', 'Todos los viernes']);
  assert.deepEqual(viernes.opciones.map((o) => textoDeDias(lee(o.texto))), ['8 ene', 'Todos los viernes']);
  const mes = lee('Hugo vacaciones del 4 al 8').pregunta;
  assert.deepEqual([mes.texto, ...mes.opciones.map((o) => textoDeDias(lee(o.texto)))], ['¿De qué mes?', '4 al 8 ene', '4 al 8 feb']);
  const quien = lee('Diana vacaciones del 11 al 15 de enero').pregunta;
  assert.deepEqual(quien.opciones.map((o) => lee(o.texto).persona.nombre), ['Diana Rivas', 'Diana Soto']);
  assert.equal(lee('Hugo exámenes en enero').pregunta.texto, '¿Qué días de enero?');
  assert.deepEqual(lee('Hugo exámenes desde el 11 de enero').pregunta.opciones.map((o) => textoDeDias(lee(o.texto))), ['11 al 15 ene', '11 al 22 ene']);
});

test('un feriado o fechas pasadas no se guardan', () => {
  assert.equal(corto('Hugo permiso el viernes')[4], 'En esas fechas no se trabaja');
});

test('las semanas que se guardan: enteras, medias y días sueltos', () => {
  const data = { responsables: personas, disponibilidades: [], feriados: [], ajustes: { feriados: [] } };
  const de = (t) => registrosDeFrase(data, lee(t)).semanas.map((r) => [r.semana, r.horasDisponibles, r.motivo, r.dias]);
  assert.deepEqual(de('Carla vacaciones del 11 al 15 de enero'), [['2027-01-11', 0, 'Vacaciones', undefined]]);
  assert.deepEqual(de('Hugo exámenes del 11 al 15 de enero medio día'), [['2027-01-11', 20, 'Exámenes', []]]);
  assert.deepEqual(de('Hugo permiso el 12 y 14 de enero no trabaja'), [['2027-01-11', 24, 'Permiso', ['2027-01-12', '2027-01-14']]]);
  assert.deepEqual(registrosDeFrase(data, lee('Hugo no viene todos los viernes')), { habitual: { horas: 32, libres: [5] } });
});

test('el gris termina la palabra solo si hay una', () => {
  assert.equal(restoDePalabra('Hug', personas), 'o');
  assert.equal(restoDePalabra('Hugo con exa', personas), 'menes');
  assert.equal(restoDePalabra('ma', personas), '');
  assert.equal(restoDePalabra('medio día', [{ nombre: 'Diana' }]), '', 'una palabra entera no se completa con un nombre');
});
