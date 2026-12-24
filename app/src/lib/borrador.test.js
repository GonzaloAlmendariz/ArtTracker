import test from 'node:test';
import assert from 'node:assert/strict';
import { borradoresDe, diaDelBorrador, borrarBorrador, guardarBorrador, leerBorrador, tieneTexto } from './borrador.js';

const almacen = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('el borrador se guarda solo si hay texto y se recupera igual', () => {
  const a = almacen();
  guardarBorrador('b', { titulo: '', textos: { p: '  ' } }, { almacen: a });
  assert.equal(leerBorrador('b', { almacen: a }), null);
  guardarBorrador('b', { titulo: 'Reunión con Fanny', textos: { p: 'hola' }, fecha: '2026-09-29' }, { almacen: a });
  const leido = leerBorrador('b', { almacen: a });
  assert.equal(leido.titulo, 'Reunión con Fanny');
  assert.ok(leido.guardado);
  borrarBorrador('b', { almacen: a });
  assert.equal(leerBorrador('b', { almacen: a }), null);
});

test('los campos que cuentan como texto se eligen: una fecha sola no es un borrador', () => {
  const a = almacen();
  guardarBorrador('e', { texto: '', fecha: '2026-09-29' }, { campos: ['texto'], almacen: a });
  assert.equal(leerBorrador('e', { campos: ['texto'], almacen: a }), null);
  assert.equal(tieneTexto({ a: ['', { b: 'x' }] }), true);
  const roto = { getItem: () => '{no es json', setItem: () => {}, removeItem: () => {} };
  assert.equal(leerBorrador('x', { almacen: roto }), null);
});

test('los borradores por día dicen qué días tienen algo escrito', () => {
  const m = new Map();
  const a = { get length() { return m.size; }, key: (i) => [...m.keys()][i], getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  guardarBorrador('dia:2026-12-23', { texto: 'Pasa a mañana' }, { almacen: a });
  guardarBorrador('dia:2026-12-22', { texto: 'Piloto' }, { almacen: a });
  guardarBorrador('otro:2026-12-21', { texto: 'x' }, { almacen: a });
  assert.deepEqual(borradoresDe('dia:', { campos: ['texto'], almacen: a }), ['2026-12-22', '2026-12-23']);
});

test('el borrador conserva el día en que se escribió', () => {
  assert.equal(diaDelBorrador({ texto: 'x', fecha: '2026-12-23', guardado: '2026-12-24T15:00:00.000Z' }), '2026-12-23');
  assert.equal(diaDelBorrador({ texto: 'x', guardado: '2026-12-23T15:00:00.000Z' }), '2026-12-23');
  assert.equal(diaDelBorrador({ texto: 'x', guardado: '2026-12-23T02:00:00.000Z' }), '2026-12-22', 'las 9 p. m. del 22 en Lima');
  assert.equal(diaDelBorrador({ texto: 'x', guardado: '2026-12-23T07:00:00.000Z' }), '2026-12-22', 'la madrugada es de la noche anterior');
  assert.equal(diaDelBorrador(null), null);
});
