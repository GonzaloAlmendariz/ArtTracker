import test from 'node:test';
import assert from 'node:assert/strict';
import { guardarVistaCronograma, leerVistaCronograma, olvidarVistasEnMemoria } from './vista-cronograma.js';

const almacen = () => {
  const datos = new Map();
  return { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => datos.set(k, v) };
};

test('al volver se conserva todo, y cada proyecto lo suyo', () => {
  olvidarVistasEnMemoria();
  const a = almacen();
  guardarVistaCronograma('proyecto:p1', { zoom: 0, nivel: 'macros', colapsadas: ['x'] }, '2026-12-23', a);
  guardarVistaCronograma('proyecto:p1', { fecha: '2027-01-10', alto: 120 }, '2026-12-23', a);
  assert.deepEqual(leerVistaCronograma('proyecto:p1', '2026-12-23', a), {
    zoom: 0, nivel: 'macros', colapsadas: ['x'], fecha: '2027-01-10', alto: 120, dia: '2026-12-23',
  });
  assert.equal(leerVistaCronograma('proyecto:p2', '2026-12-23', a), null);
});

test('al recargar quedan la escala y la vista, y al día siguiente nada', () => {
  olvidarVistasEnMemoria();
  const a = almacen();
  guardarVistaCronograma('todos', { zoom: 2, nivel: 'etapas', colapsadas: ['x'] }, '2026-12-23', a);
  olvidarVistasEnMemoria();
  assert.deepEqual(leerVistaCronograma('todos', '2026-12-23', a), { zoom: 2, nivel: 'etapas' });
  assert.equal(leerVistaCronograma('todos', '2026-12-24', a), null);
});

test('sin almacenamiento no falla', () => {
  olvidarVistasEnMemoria();
  guardarVistaCronograma('todos', { zoom: 2, nivel: 'detalle' }, '2026-12-23', null);
  assert.equal(leerVistaCronograma('todos', '2026-12-23', null).zoom, 2);
});
