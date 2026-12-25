import test from 'node:test';
import assert from 'node:assert/strict';
import { guardadoDe, guardarVisto, juntarTraidos, MAX_GUARDADOS, ponerAlDiaGuardado } from './chat-memoria.js';

const m = (i, x = {}) => ({ id: `m${i}`, canal: 'general', en: new Date(1e12 + i * 1000).toISOString(), texto: `${i}`, ...x });

test('lo visto se guarda por conversación, sin confirmar y con un tope', () => {
  const memoria = new Map();
  guardarVisto(memoria, { canal: 'general', lista: Array.from({ length: MAX_GUARDADOS + 5 }, (_, i) => m(i)), hayMas: false });
  const g = guardadoDe(memoria, 'general');
  assert.equal(g.lista.length, MAX_GUARDADOS);
  assert.equal(g.hayMas, true);
  assert.equal(g.fresco, false);
  assert.deepEqual(guardadoDe(memoria, 'p:x'), {});
});

test('un borrado llega a lo guardado; un mensaje nuevo no se suma', () => {
  const memoria = new Map();
  guardarVisto(memoria, { canal: 'general', lista: [m(1), m(2)], hayMas: false });
  ponerAlDiaGuardado(memoria, m(1, { texto: '', borradoEn: 'x' }));
  ponerAlDiaGuardado(memoria, m(9));
  assert.deepEqual(guardadoDe(memoria, 'general').lista.map((x) => x.texto), ['', '2']);
});

test('lo nuevo se suma debajo; si hubo demasiado, no queda un hueco sin decirlo', () => {
  const previo = { lista: [m(1), m(2)], hayMas: false };
  assert.deepEqual(juntarTraidos(previo, { mensajes: [m(2), m(3)], hayMas: true }), { lista: [m(1), m(2), m(3)], hayMas: false });
  assert.deepEqual(juntarTraidos(previo, { mensajes: [m(8), m(9)], hayMas: true }), { lista: [m(8), m(9)], hayMas: true });
  assert.deepEqual(juntarTraidos(null, { mensajes: [m(1)], hayMas: false }), { lista: [m(1)], hayMas: false });
});
