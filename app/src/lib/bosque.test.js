import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bosqueDeProyectos, enElDia } from './bosque.js';

const datos = {
  proyectos: [{ id: 'p', nombre: 'Proyecto', estado: 'activo', etapas: [], entregables: [] }],
  macros: [
    { id: 'm1', proyectoId: 'p', nombre: 'Primera macro', inicio: '2026-12-01', fin: '2026-12-02' },
    { id: 'm2', proyectoId: 'p', nombre: 'Segunda macro', inicio: '2026-12-01', fin: '2026-12-10' },
  ],
  micros: [{ id: 's', proyectoId: 'p', nombre: 'Suelta', fecha: '2026-12-05' }],
  responsables: [],
};

test('bosque: las micros sueltas del tronco cuentan en el día', () => {
  const b = bosqueDeProyectos(datos, { hoy: '2026-12-01' });
  assert.equal(b.columnas[0].sueltas.length, 1);
  const dia = enElDia(b, '2026-12-05');
  assert.equal(dia.length, 1);
  assert.ok(dia[0].piezas.some((p) => p.macro === null && p.puntos.length === 1));
});

test('bosque: dos macros que conviven no comparten carril', () => {
  const b = bosqueDeProyectos(datos, { hoy: '2026-12-01' });
  const [a, c] = b.columnas[0].ramas;
  assert.notEqual(`${a.lado}:${a.x}`, `${c.lado}:${c.x}`);
});
