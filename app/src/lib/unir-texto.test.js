import test from 'node:test';
import assert from 'node:assert/strict';
import { unirTexto } from './unir-texto.js';

const antes = 'Reunión con el cliente\nEl piloto va el lunes\nFalta el listado';

test('si solo cambió una persona, vale lo suyo', () => {
  assert.equal(unirTexto(antes, `${antes}\nMío`, antes), `${antes}\nMío`);
  assert.equal(unirTexto(antes, antes, `${antes}\nSuyo`), `${antes}\nSuyo`);
});

test('corregir una línea conserva la que agregó otra persona', () => {
  assert.equal(
    unirTexto(antes, antes.replace('lunes', 'martes'), `${antes}\nLlamar a la imprenta`),
    'Reunión con el cliente\nEl piloto va el martes\nFalta el listado\nLlamar a la imprenta',
  );
});

test('dos líneas nuevas en el mismo lugar quedan las dos, y una igual no se repite', () => {
  assert.equal(unirTexto(antes, `${antes}\nMía`, `${antes}\nSuya`), `${antes}\nMía\nSuya`);
  assert.equal(unirTexto(antes, `${antes}\nIgual\nMía`, `${antes}\nIgual`), `${antes}\nIgual\nMía`);
});

test('la misma línea cambiada por las dos queda en sus dos versiones', () => {
  assert.equal(unirTexto('Va el lunes\nFin', 'Va el martes\nFin', 'Va el jueves\nFin'), 'Va el martes\nVa el jueves\nFin');
});

test('lo que una quitó no vuelve, y las líneas en blanco se conservan', () => {
  assert.equal(unirTexto('A\n\nB\nC', 'A\n\nC', 'A\n\nB\nC\nD'), 'A\n\nC\nD');
  assert.equal(unirTexto('', 'Mío', 'Suyo'), 'Mío\nSuyo');
});

test('cambiar la última línea mientras otra persona agrega una debajo no repite la anterior', () => {
  assert.equal(unirTexto('Va el lunes', 'Va el martes', 'Va el lunes\nLlamar a la imprenta'), 'Va el martes\nLlamar a la imprenta');
  assert.equal(unirTexto('Uno\nDos', 'Uno bien\nDos', 'Uno\nDos bien'), 'Uno bien\nDos bien');
});

test('dos líneas distintas cambiadas al mismo texto quedan las dos', () => {
  assert.equal(unirTexto('A\nB', 'X\nB', 'A\nX'), 'X\nX');
  assert.equal(unirTexto('A\nB\nC', 'Pendiente\nB\nC', 'A\nPendiente\nC'), 'Pendiente\nPendiente\nC');
});
