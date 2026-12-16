import test from 'node:test';
import assert from 'node:assert/strict';
import { codigoDeEmoji, partirEmojis, rutaDeEmoji } from './emoji-dibujo.js';

test('el archivo de cada emoji va por sus puntos de código, sin FE0F', () => {
  assert.equal(codigoDeEmoji('👍'), '1f44d');
  assert.equal(codigoDeEmoji('❤️'), '2764');
  assert.equal(rutaDeEmoji('👩‍💻'), './emojis/fluent/1f469-200d-1f4bb.svg');
});

test('partir un texto separa los emojis y deja lo demás', () => {
  assert.deepEqual(partirEmojis('Listo 👍 gracias ❤️'), [{ texto: 'Listo ' }, { emoji: '👍' }, { texto: ' gracias ' }, { emoji: '❤️' }]);
  assert.deepEqual(partirEmojis('Pregunta 12 y #3'), [{ texto: 'Pregunta 12 y #3' }]);
  assert.deepEqual(partirEmojis(''), []);
});
