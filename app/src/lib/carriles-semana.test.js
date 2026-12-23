import test from 'node:test';
import assert from 'node:assert/strict';
import { carrilesDeSemana, cruzaSemana } from './carriles-semana.js';

const lunes = '2026-12-21';
const hoy = '2026-12-23';
const p1 = { id: 'p1', nombre: 'Norte' };
const p2 = { id: 'p2', nombre: 'Sur' };
const act = (id, proyecto, inicio, fin, estado = 'pendiente') => ({ kind: 'macro', a: { id, estado }, proyecto, inicio, fin });
const lee = (r) => r.map((g) => [g.proyecto.id, g.carriles.map((c) => [c.a.id, c.desde, c.hasta, c.lado])]);

test('junta por proyecto y pone primero lo que ya debía terminar', () => {
  const r = carrilesDeSemana([
    act('larga', p1, '2026-12-14', '2027-01-08'),
    act('corta', p1, '2026-12-22', '2026-12-23'),
    act('vieja', p2, '2026-12-14', '2026-12-16'),
  ], { lunes, hoy });
  assert.deepEqual(lee(r), [['p2', [['vieja', 0, 4, 'dentro']]], ['p1', [['larga', 0, 4, 'dentro'], ['corta', 1, 2, 'dentro']]]]);
  assert.equal(r[0].carriles[0].vencida, true);
  assert.deepEqual([r[1].carriles[0].viene, r[1].carriles[0].sigue], [true, true]);
});

test('en un solo día el nombre va del lado que tiene sitio', () => {
  const r = carrilesDeSemana([act('l', p1, '2026-12-21', '2026-12-21', 'hecha'), act('x', p1, hoy, hoy), act('v', p1, '2026-12-25', '2026-12-25')], { lunes, hoy });
  assert.deepEqual(r[0].carriles.map((c) => [c.a.id, c.lado]), [['l', 'despues'], ['x', 'despues'], ['v', 'antes']]);
});

test('lo que cae en fin de semana queda en el viernes, dentro de la semana', () => {
  const r = carrilesDeSemana([act('s', p1, '2026-12-26', '2026-12-27')], { lunes, hoy });
  assert.deepEqual([r[0].carriles[0].desde, r[0].carriles[0].hasta], [4, 4]);
});

test('lo hecho no se marca como vencido', () => {
  assert.equal(carrilesDeSemana([act('h', p1, '2026-12-21', '2026-12-22', 'hecha')], { lunes, hoy })[0].carriles[0].vencida, false);
});

test('una actividad cruza la semana si toca algún día de ella', () => {
  assert.equal(cruzaSemana({ inicio: '2026-12-10', fin: '2026-12-21' }, lunes), true);
  assert.equal(cruzaSemana({ inicio: '2026-12-28', fin: '2026-12-29' }, lunes), false);
});
