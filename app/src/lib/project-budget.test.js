import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarPresupuestoProyecto,
  presupuestoConCierre,
  presupuestoEditado,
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

test('lo asignado baja cuando se corrige o elimina una partida', () => {
  const partida = (planificado) => ({ id: 'a', categoria: 'campo', concepto: 'Campo', planificado, ejecutado: 0 });
  const antes = normalizarPresupuestoProyecto({ partidas: [partida(12500)] });
  assert.equal(presupuestoEditado(antes, { ...antes, partidas: [partida(1250)] }).asignado, 1250);
  assert.equal(presupuestoEditado(antes, { ...antes, partidas: [] }).asignado, 0);
  const propio = normalizarPresupuestoProyecto({ asignado: 20000, partidas: [partida(12500)] });
  assert.equal(presupuestoEditado(propio, { ...propio, partidas: [partida(1250)] }).asignado, 20000);
});

test('eliminar la partida histórica no la trae de vuelta', () => {
  const viejo = { presupuestoPlan: 1200, presupuestoUsado: 450 };
  const antes = normalizarPresupuestoProyecto(null, viejo);
  const despues = presupuestoEditado(antes, { ...antes, partidas: [] }, viejo);
  assert.deepEqual(despues.partidas, []);
  assert.equal(despues.asignado, 0);
  // Tampoco al volver a abrir la app.
  assert.deepEqual(normalizarPresupuestoProyecto(despues, viejo).partidas, []);
});

test('lo escrito en los datos de cierre llega al presupuesto, y corregirlo también', () => {
  const vacio = normalizarPresupuestoProyecto();
  const uno = { presupuestoPlan: '1200', presupuestoUsado: '450' };
  const guardado = normalizarPresupuestoProyecto(vacio, uno);
  assert.equal(guardado.asignado, 1200);
  const dos = { presupuestoPlan: '900', presupuestoUsado: '450' };
  const corregido = normalizarPresupuestoProyecto(presupuestoConCierre(guardado, uno, dos), dos);
  assert.equal(corregido.asignado, 900);
  assert.equal(corregido.partidas[0].planificado, 900);
  const propias = normalizarPresupuestoProyecto({ partidas: [{ id: 'a', concepto: 'Campo', planificado: 700 }] });
  assert.equal(presupuestoConCierre(propias, uno, dos), propias);
});
