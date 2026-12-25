import test from 'node:test';
import assert from 'node:assert/strict';
import { fuenteDeBusqueda, tramosDeCoincidencia } from './buscar.js';

const items = [
  { id: 'a', label: 'Escribir nota', auxiliaryData: { aliases: ['bitácora'] } },
  { id: 'b', label: 'Informe de campo, entregable de SAT-2026', auxiliaryData: { tarjeta: { label: 'Informe de campo' }, aliases: ['SAT-2026'] } },
  { id: 'c', label: 'Revisar informe', auxiliaryData: {} },
];
const ids = (l) => l.map((x) => x.id);

test('encuentra sin tildes y con las palabras en cualquier orden', () => {
  const f = fuenteDeBusqueda(items);
  assert.deepEqual(ids(f.search('BITACORA')), ['a']);
  assert.deepEqual(ids(f.search('sat informe')), ['b']);
  assert.deepEqual(ids(f.search('nada de esto')), []);
});

test('primero lo que empieza por lo escrito; vacío, la lista de inicio', () => {
  const f = fuenteDeBusqueda([items[2], items[1]], { inicio: [items[0]] });
  assert.deepEqual(ids(f.search('informe')), ['b', 'c']);
  assert.deepEqual(ids(f.search('  ')), ['a']);
  assert.deepEqual(ids(f.bootstrap()), ['a']);
});

test('marca lo que coincide aunque lleve tilde', () => {
  assert.deepEqual(tramosDeCoincidencia('Codificación final', 'codificacion'), [
    { texto: 'Codificación', marca: true }, { texto: ' final', marca: false },
  ]);
  assert.deepEqual(tramosDeCoincidencia('Hoy', ''), [{ texto: 'Hoy', marca: false }]);
  assert.deepEqual(tramosDeCoincidencia('', 'x'), []);
});

test('con una letra mal sale lo más parecido; lo escrito bien no cambia', () => {
  const f = fuenteDeBusqueda(items);
  assert.deepEqual(ids(f.search('infrome de camop')), ['b']);
  assert.deepEqual(ids(f.search('infrome')), ['b', 'c']);
  assert.deepEqual(ids(f.search('escribri')), ['a']);
  // Un código no se adivina.
  assert.deepEqual(ids(f.search('SAT-2025')), []);
});

test('"lo de" no cuenta, y lo que sale de la frase no se repite', () => {
  const f = fuenteDeBusqueda(items, { frases: (q) => (q === 'informe' ? [items[2]] : []) });
  assert.deepEqual(ids(f.search('lo del informe')), ['b', 'c']);
  assert.deepEqual(ids(f.search('informe')), ['c', 'b']);
});
