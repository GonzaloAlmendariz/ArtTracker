import test from 'node:test';
import assert from 'node:assert/strict';
import { celdaPorMirar, filasDeCarga, semanasDeCarga, porCarga, vaciasAlFinal } from './carga-semanas.js';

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
  assert.deepEqual(r.columnas.map((c) => [c.total, c.deMas, c.conEspacio]), [[12, 2, 1], [3, 0, 2], [0, 0, 2]]);
  assert.deepEqual(r.columnas[0].pasados.map((p) => p.id), ['a']);
  assert.deepEqual(r.columnas[0].partes.map((p) => [p.proyecto.id, p.dias]), [['p2', 10], ['p1', 2]], 'el que más ocupa, primero');
  assert.equal(r.tope, 12);
});

test('una semana llena en total no es completa si alguien tiene espacio', () => {
  const datos = {
    semanas: ['s1'], responsables: [{ id: 'a' }, { id: 'b' }], proyectos: [{ id: 'p1' }], capacidadDe: () => 5,
    matriz: new Map([['s1', new Map([['a', celda({ p1: 8 })], ['b', celda({ p1: 2 })]])]]), capacidad: new Map([['s1', { efectiva: 10, umbral: 11 }]]),
  };
  const [c] = semanasDeCarga(datos).columnas;
  assert.deepEqual([c.total, c.deMas, c.conEspacio], [10, 0, 1]);
  assert.equal(semanasDeCarga({ ...datos, sinTerminarDe: (id) => (id === 'b' ? 1 : 0) }).columnas[0].conEspacio, 0, 'con algo vencido no se cuenta con espacio');
});

test('una fila por persona, y se abre en quien tiene más de más', () => {
  const base = {
    semanas: ['s1', 's2'], responsables: [{ id: 'a' }, { id: 'b' }], proyectos: [{ id: 'p1' }, { id: 'p2' }], capacidadDe: (id) => (id === 'a' ? 5 : 2.5),
  };
  const filas = filasDeCarga({ ...base, matriz: new Map([['s1', new Map([['a', celda({ p1: 6 })]])], ['s2', new Map([['b', celda({ p2: 5, p1: 1 })]])]]) });
  assert.deepEqual(filas.map((f) => f.celdas.map((c) => [c.dias, c.deMas])), [[[6, 1], [0, 0]], [[0, 0], [6, 3.5]]]);
  assert.deepEqual(filas[1].celdas[1].partes.map((p) => p.proyecto.id), ['p1', 'p2']);
  assert.deepEqual(celdaPorMirar(filas), { personaId: 'b', semana: 's2' });
  assert.deepEqual(celdaPorMirar(filas, 's1'), { personaId: 'a', semana: 's1' });
  const holgada = filasDeCarga({ ...base, matriz: new Map([['s1', new Map([['b', celda({ p1: 1 })]])], ['s2', new Map([['a', celda({ p1: 4 })]])]]) });
  assert.deepEqual(celdaPorMirar(holgada), { personaId: 'b', semana: 's1' }, 'sin nadie pasado, quien más tiene esta semana');
  assert.equal(celdaPorMirar([]), null);
});

test('por carga: de más a menos, y quien empata conserva su lugar', () => {
  assert.deepEqual(porCarga([['a', 1], ['b', 5], ['c', 1]], (x) => x[1]).map((x) => x[0]), ['b', 'a', 'c']);
});

test('solo las semanas vacías del final se angostan', () => {
  const c = (...totales) => totales.map((total) => ({ total }));
  assert.equal(vaciasAlFinal(c(3, 0, 2, 0, 0)), 2);
  assert.equal(vaciasAlFinal(c(0, 0)), 0, 'sin nada, todas miden igual');
});
