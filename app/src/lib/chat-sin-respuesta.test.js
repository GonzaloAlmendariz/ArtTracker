import test from 'node:test';
import assert from 'node:assert/strict';
import { cuandoFalta, esPregunta, faltanResponder } from './chat-sin-respuesta.js';

const lima = (t) => Date.parse(`${t}:00-05:00`);

test('pregunta: el signo cierra una palabra; un enlace o un comando no preguntan', () => {
  assert.ok(esPregunta('¿Van juntos?'));
  assert.ok(esPregunta('¿Lo viste? Gracias'));
  assert.ok(!esPregunta('Mira https://ejemplo.org/a?b=1'));
  assert.ok(!esPregunta('/estado ¿cómo va?'));
  assert.ok(!esPregunta('Listo'));
});

test('un día hábil: a la misma hora del siguiente, sin contar fines de semana ni feriados', () => {
  assert.equal(cuandoFalta(lima('2026-12-21T15:00')), lima('2026-12-22T15:00'));
  assert.equal(cuandoFalta(lima('2026-12-18T15:00')), lima('2026-12-21T15:00')); // viernes a lunes
  assert.equal(cuandoFalta(lima('2026-12-19T10:00')), lima('2026-12-22T10:00')); // sábado: cuenta desde el lunes
  assert.equal(cuandoFalta(lima('2026-12-23T10:00'), new Set(['2026-12-24', '2026-12-25'])), lima('2026-12-28T10:00'));
  assert.equal(cuandoFalta(lima('2026-12-22T02:00')), lima('2026-12-23T02:00')); // madrugada del lunes
});

test('falta quien fue nombrado y no contestó, escribió ni reaccionó', () => {
  const m = { canal: 'p:x', texto: '@[Bruno](persona:b) y @[Carla](persona:c), ¿van juntos?', en: '2026-12-21T15:00:00Z', autorId: 'a' };
  const op = { activos: ['a', 'b', 'c'], ahora: Date.parse('2026-12-23T00:00:00Z') };
  assert.deepEqual(faltanResponder(m, op), ['b', 'c']);
  assert.deepEqual(faltanResponder(m, { ...op, contestaron: new Set(['b']) }), ['c']);
  assert.deepEqual(faltanResponder(m, { ...op, activos: ['a', 'b'] }), ['b']);
  assert.deepEqual(faltanResponder(m, { ...op, ahora: Date.parse('2026-12-21T20:00:00Z') }), []);
  assert.deepEqual(faltanResponder({ ...m, texto: 'Bruno, ¿van juntos?' }, op), [], 'un nombre escrito a mano no cuenta');
  assert.deepEqual(faltanResponder({ ...m, canal: 'd:a+b', texto: '¿Lo viste?' }, { ...op, miembros: ['a', 'b'] }), ['b']);
});
