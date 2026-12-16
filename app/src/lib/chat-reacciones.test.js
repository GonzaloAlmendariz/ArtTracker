import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparReacciones, alternarReaccion, claveVisible, esEmoji, nombresDeReaccion } from './chat-reacciones.js';
import emojis from './emojis-es.json' with { type: 'json' };

test('esEmoji acepta un solo emoji, con tono o uniones, y nada más', () => {
  for (const e of ['👍', '❤️', '👍🏽', '👩‍💻', '🇵🇪', '1️⃣']) assert.equal(esEmoji(e), true, e);
  for (const e of ['', 'a', 'hola', '👍👍', '👍 ', '<b>', null]) assert.equal(esEmoji(e), false, String(e));
});

test('la clave de coordinación sale como huella, la de una persona igual', () => {
  assert.equal(claveVisible('p:r1'), 'p:r1');
  const c = claveVisible('c:alguien@ejemplo.org');
  assert.match(c, /^c:[0-9a-z]+$/);
  assert.ok(!c.includes('ejemplo'));
  assert.equal(c, claveVisible('c:alguien@ejemplo.org'));
});

test('agrupar, nombrar y alternar', () => {
  const r = agruparReacciones([
    { emoji: '🎉', clave: 'p:b', en: 3 }, { emoji: '👍', clave: 'p:a', en: 1 }, { emoji: '👍', clave: 'p:b', en: 2 },
  ]);
  assert.deepEqual(r, [{ emoji: '👍', quienes: ['p:a', 'p:b'] }, { emoji: '🎉', quienes: ['p:b'] }]);
  const estado = { yo: { claveVisible: 'p:b' }, personas: [{ id: 'a', nombre: 'Ana' }] };
  assert.equal(nombresDeReaccion(r[0], estado), 'Tú y Ana');
  let m = { id: 'm', reacciones: r };
  m = alternarReaccion(m, '🎉', 'p:b');
  assert.deepEqual(m.reacciones.map((x) => x.emoji), ['👍']);
  m = alternarReaccion(m, '😂', 'p:b');
  assert.deepEqual(m.reacciones.at(-1), { emoji: '😂', quienes: ['p:b'] });
});

test('la biblioteca de emojis trae los grupos en castellano y cada uno es un emoji', () => {
  assert.ok(emojis.grupos.length >= 9);
  const todos = emojis.grupos.flatMap((g) => g.emojis);
  assert.ok(todos.length > 1500);
  assert.ok(todos.every(([e]) => esEmoji(e)), todos.filter(([e]) => !esEmoji(e)).slice(0, 5).join(' '));
  assert.ok(todos.some(([e, t]) => e === '👍' && t.includes('pulgar')));
});
