import test from 'node:test';
import assert from 'node:assert/strict';
import { entregasJuntas } from './entregas-juntas.js';

const hoy = '2026-08-03'; // lunes
const entrega = (id, fecha, extra = {}) => ({ id, nombre: id, fecha, estado: 'pendiente', responsableId: 'r1', ...extra });
const datos = (...porProyecto) => ({
  responsables: [{ id: 'r1', nombre: 'Persona uno' }], macros: [], micros: [],
  proyectos: porProyecto.map((entregables, i) => ({ id: `p${i}`, nombre: `P${i}`, estado: 'ejecucion', entregables, asignaciones: [], etapas: [] })),
});

test('tres entregas de dos proyectos en dos días de trabajo dan un aviso', () => {
  // Viernes y lunes son días de trabajo seguidos.
  const [aviso, ...resto] = entregasJuntas(datos([entrega('a', '2026-09-04'), entrega('b', '2026-09-07')], [entrega('c', '2026-09-07')]), hoy);
  assert.equal(resto.length, 0);
  assert.deepEqual([aviso.desde, aviso.hasta, aviso.proyectoIds, aviso.entregas.length], ['2026-09-04', '2026-09-07', ['p0', 'p1'], 3]);
});

test('no avisa con dos, en un solo proyecto, separadas, cerradas o lejos', () => {
  const lejos = '2026-10-20';
  for (const caso of [
    datos([entrega('a', '2026-09-08')], [entrega('b', '2026-09-08')]),
    datos([entrega('a', '2026-09-08'), entrega('b', '2026-09-08'), entrega('c', '2026-09-08')]),
    datos([entrega('a', '2026-09-08'), entrega('b', '2026-09-10')], [entrega('c', '2026-09-14')]),
    datos([entrega('a', '2026-09-08', { estado: 'entregado' }), entrega('b', '2026-09-08')], [entrega('c', '2026-09-08')]),
    datos([entrega('a', lejos), entrega('b', lejos)], [entrega('c', lejos)]),
  ]) assert.deepEqual(entregasJuntas(caso, hoy), []);
});

test('un grupo grande de un solo proyecto no tapa a otro de dos', () => {
  const [aviso] = entregasJuntas(datos([...'abcd'].map((id) => entrega(id, '2026-08-11')).concat(entrega('e', '2026-08-20')), [entrega('f', '2026-08-20'), entrega('g', '2026-08-20')]), hoy);
  assert.deepEqual([aviso.desde, aviso.entregas.length], ['2026-08-20', 3]);
});

test('cuenta los días que el equipo no trabaja', () => {
  const caso = datos([entrega('a', '2026-08-11')], [entrega('b', '2026-08-13'), entrega('c', '2026-08-13')]);
  assert.equal(entregasJuntas(caso, hoy).length, 0);
  assert.equal(entregasJuntas(caso, hoy, new Set(['2026-08-12'])).length, 1);
});
