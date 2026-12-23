import test from 'node:test';
import assert from 'node:assert/strict';
import { semanasDeCarga } from './carga-semanas.js';

const celda = (o) => ({ dias: Object.values(o).reduce((a, b) => a + b, 0), porProyecto: new Map(Object.entries(o)) });

test('suma por proyecto, lo que sobra, lo libre y quién va pasado', () => {
  const r = semanasDeCarga({
    semanas: ['s1', 's2', 's3'],
    responsables: [{ id: 'a' }, { id: 'b' }],
    proyectos: [{ id: 'p1' }, { id: 'p2' }],
    matriz: new Map([['s1', new Map([['a', celda({ p1: 2, p2: 6 })], ['b', celda({ p2: 4 })]])], ['s2', new Map([['a', celda({ p1: 3 })]])], ['s3', new Map()]]),
    capacidad: new Map(['s1', 's2', 's3'].map((s) => [s, { efectiva: 10, umbral: 11 }])),
    capacidadDe: () => 5,
  });
  assert.deepEqual(r.columnas.map((c) => [c.total, c.deMas, c.libres]), [[12, 2, 0], [3, 0, 7], [0, 0, 10]]);
  assert.deepEqual(r.columnas[0].pasados.map((p) => p.id), ['a']);
  assert.deepEqual(r.columnas[0].partes.map((p) => [p.proyecto.id, p.dias]), [['p2', 10], ['p1', 2]], 'el que más ocupa, primero');
  assert.equal(r.tope, 12);
});
