import test from 'node:test';
import assert from 'node:assert/strict';
import { bosqueDe } from './bosque.js';

const arbol = (id, inicio, fin) => ({
  proyecto: { id }, final: fin, fases: [{ id: 'f', nombre: 'Campo', inicio, fin }], sueltas: [],
  ramas: [{ id: `m-${id}`, inicio, fin, nombre: 'Macro', hojas: [{ id: `h-${id}`, kind: 'entregable', titulo: 'Informe', inicio: fin, fin, estado: 'pendiente' }] }],
});

test('todos los proyectos comparten los mismos días', () => {
  const b = bosqueDe([arbol('uno', '2026-12-01', '2026-12-20'), arbol('dos', '2026-12-10', '2027-01-15')], { hoy: '2026-12-12' });
  assert.equal(b.columnas.length, 2);
  assert.ok(b.columnas[0].tronco.abajo < b.columnas[1].tronco.abajo);
  assert.deepEqual(b.meses.map((m) => m.fecha), ['2026-12-01', '2027-01-01']);
  assert.ok(b.hoy > 0 && b.hoy < 100);
  assert.equal(b.columnas[0].entregas[0].nombre, 'Informe');
});

test('sin fechas no hay bosque, y hoy fuera del plan no se marca', () => {
  assert.equal(bosqueDe([{ vacio: true }], { hoy: '2026-12-12' }), null);
  assert.equal(bosqueDe([arbol('uno', '2026-12-01', '2026-12-20')], { hoy: '2027-06-01' }).hoy, null);
});
