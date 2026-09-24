import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarPresupuestoProyecto,
  resumirPresupuestoCartera,
  resumirPresupuestoProyecto,
} from './project-budget.js';

test('migra el presupuesto histórico sin perder plan ni ejecución', () => {
  const presupuesto = normalizarPresupuestoProyecto(null, { presupuestoPlan: '1200', presupuestoUsado: '450' });
  assert.equal(presupuesto.asignado, 1200);
  assert.deepEqual(presupuesto.partidas[0], {
    id: 'partida-legacy', categoria: 'otro', concepto: 'Presupuesto histórico', planificado: 1200, ejecutado: 450,
  });
});

test('deriva disponible, sobre-ejecución y horas sin copiar totales', () => {
  const resumen = resumirPresupuestoProyecto({ presupuesto: {
    moneda: 'PEN', asignado: 1000,
    partidas: [{ id: 'campo', categoria: 'campo', concepto: 'Campo', planificado: 700, ejecutado: 1100 }],
    horas: [{ id: 'h-1', personaId: 'r-1', actividadClave: 'macro:m-1', planificadas: 12, reales: 16 }],
  } });
  assert.equal(resumen.ejecutado, 1100);
  assert.equal(resumen.disponible, -100);
  assert.equal(resumen.porcentajeEjecutado, 110);
  assert.equal(resumen.desviacionHoras, 4);
});

test('agrega la cartera desde los presupuestos de proyecto', () => {
  const resumen = resumirPresupuestoCartera([
    { presupuesto: { moneda: 'PEN', asignado: 100, partidas: [{ id: 'a', categoria: 'otro', concepto: 'A', planificado: 100, ejecutado: 40 }] } },
    { presupuesto: { moneda: 'PEN', asignado: 200, partidas: [{ id: 'b', categoria: 'otro', concepto: 'B', planificado: 200, ejecutado: 75 }] } },
  ]);
  assert.deepEqual({ asignado: resumen.asignado, ejecutado: resumen.ejecutado, disponible: resumen.disponible }, { asignado: 300, ejecutado: 115, disponible: 185 });
});
