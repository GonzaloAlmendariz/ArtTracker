import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { atajosDelPanel, cifrasDelPanel, detalleDeProyecto, plazoDeProyecto, RUTA_ESCRIBIR_NOTA } from './barra-telefono.js';

test('el plazo de cada proyecto se dice en días', () => {
  assert.equal(plazoDeProyecto('2026-12-25', '2026-12-13'), 'fecha final en 12 días');
  assert.equal(plazoDeProyecto('2026-12-14', '2026-12-13'), 'fecha final mañana');
  assert.equal(plazoDeProyecto('2026-12-13', '2026-12-13'), 'fecha final hoy');
  assert.equal(plazoDeProyecto('2026-12-12', '2026-12-13'), 'fecha final vencida ayer');
  assert.equal(plazoDeProyecto('2026-12-10', '2026-12-13'), 'fecha final vencida hace 3 días');
  assert.equal(plazoDeProyecto(null, '2026-12-13'), null);
});

test('la línea de detalle junta código y plazo', () => {
  assert.equal(detalleDeProyecto({ codigo: 'SAT-2026', deadline: '2026-12-20' }, '2026-12-13'), 'SAT-2026, fecha final en 7 días');
  assert.equal(detalleDeProyecto({ codigo: 'SAT-2026' }, '2026-12-13'), 'SAT-2026');
  assert.equal(detalleDeProyecto({}, '2026-12-13'), null);
});

test('la cabeza cuenta proyectos activos y esperas', () => {
  const cifras = cifrasDelPanel({ proyectos: [{ estado: 'en-curso' }, { estado: 'finalizado' }, { estado: 'iniciado' }], esperas: 1 });
  assert.deepEqual(cifras.map((c) => [c.valor, c.texto]), [[2, 'proyectos activos'], [1, 'espera abierta']]);
});

test('el atajo de nota no sale para quien solo consulta', () => {
  assert.deepEqual(atajosDelPanel().map((a) => a.to), [RUTA_ESCRIBIR_NOTA]);
  assert.deepEqual(atajosDelPanel({ soloLectura: true }), []);
});

test('el panel dibuja cifras, detalle por proyecto y siempre «Todos los proyectos»', () => {
  const jsx = readFileSync(new URL('../components/BarraSuperior.jsx', import.meta.url), 'utf8');
  assert.match(jsx, /panel-lateral-cifras/);
  // La fila (nombre y detalle) es la misma en el panel y en la hoja para cambiar.
  assert.match(jsx, /<FilaProyecto /);
  assert.match(readFileSync(new URL('../components/CambiarProyecto.jsx', import.meta.url), 'utf8'), /detalleDeProyecto\(proyecto/);
  assert.match(jsx, /atajosDelPanel/);
  assert.doesNotMatch(jsx, /\{abiertoId && \(/);
});
