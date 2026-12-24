import test from 'node:test';
import assert from 'node:assert/strict';
import { arbolEnGrupos } from './arbol-del-plan.js';

const macro = (id, inicio, fin, extra = {}) => ({ id, proyectoId: 'p', nombre: id, inicio, fin, estado: 'pendiente', ...extra });
const datos = (macros, extra = {}) => ({
  responsables: [], proyectos: [{ id: 'p', nombre: 'Estudio', etapas: [{ id: 'e1', nombre: 'Campo', inicio: '2026-09-01', fin: '2026-09-30' }], entregables: [], deadline: '2026-10-30' }],
  macros, micros: [], ...extra,
});

test('árbol: lo que coincide va en un grupo y el hueco de tres días o más se cuenta', () => {
  const a = arbolEnGrupos(datos([macro('a', '2026-09-01', '2026-09-04', { etapaId: 'e1' }), macro('b', '2026-09-03', '2026-09-08', { etapaId: 'e1' }), macro('c', '2026-09-18', '2026-09-22')]), 'p', { hoy: '2026-09-03' });
  assert.deepEqual(a.grupos.map((g) => g.piezas.map((p) => p.id)), [['c'], ['b', 'a']]);
  assert.deepEqual(a.grupos[0].vacio, { dias: 9, desde: '2026-09-09', hasta: '2026-09-17' });
  assert.equal(a.grupos[1].vacio, null);
  assert.equal(a.grupos[1].conHoy, true);
  assert.deepEqual(a.grupos.map((g) => g.fases.map((f) => f.nombre)), [[], ['Campo']]);
  assert.notEqual(a.grupos[1].piezas[0].lado, a.grupos[1].piezas[1].lado);
});

test('árbol: dos días de por medio no hacen franja, y hoy entre dos grupos se marca', () => {
  const a = arbolEnGrupos(datos([macro('a', '2026-09-01', '2026-09-04'), macro('b', '2026-09-07', '2026-09-08')]), 'p', { hoy: '2026-09-05' });
  assert.equal(a.grupos[0].vacio, null);
  assert.equal(a.grupos[0].hoyAntes, true);
});

test('árbol: las micros sin macro también salen, y las de una macro van de la última a la primera', () => {
  const micros = [
    { id: 'x', proyectoId: 'p', macroId: 'a', nombre: 'x', fecha: '2026-09-01' },
    { id: 'y', proyectoId: 'p', macroId: 'a', nombre: 'y', fecha: '2026-09-04' },
    { id: 'z', proyectoId: 'p', macroId: null, nombre: 'z', fecha: '2026-09-21' },
  ];
  const a = arbolEnGrupos(datos([macro('a', '2026-09-01', '2026-09-04')], { micros }), 'p', { hoy: '2026-09-01' });
  assert.deepEqual(a.grupos.map((g) => g.piezas.map((p) => p.id)), [['z'], ['a']]);
  assert.deepEqual(a.grupos[1].piezas[0].hojas.map((h) => h.id), ['y', 'x']);
});
