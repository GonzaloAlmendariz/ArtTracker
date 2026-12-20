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
  assert.notEqual(a.x, c.x);
});

test('bosque: los nombres no se pisan y van en la columna de nombres', () => {
  const b = bosqueDeProyectos(datos, { hoy: '2026-12-01' });
  const c = b.columnas[0];
  const es = c.ramas.map((r) => r.etiqueta).sort((p, q) => p.top - q.top);
  for (let i = 1; i < es.length; i += 1) assert.ok(es[i].top >= es[i - 1].top + es[i - 1].lineas.length * 14 + 14);
  for (const r of c.ramas) assert.ok(r.etiqueta.x > r.x);
});

test('bosque: una palabra muy larga se parte y no sale de la columna', () => {
  const largo = { ...datos, macros: [{ id: 'm9', proyectoId: 'p', nombre: 'x'.repeat(90), inicio: '2026-12-01', fin: '2026-12-03' }] };
  const b = bosqueDeProyectos(largo, { hoy: '2026-12-01' });
  const c = b.columnas[0];
  const caracteres = Math.floor((c.x + c.ancho - 16 - c.xNombres - 8) / 7);
  for (const l of c.ramas[0].etiqueta.lineas) assert.ok(l.length <= caracteres + 1, l);
});
