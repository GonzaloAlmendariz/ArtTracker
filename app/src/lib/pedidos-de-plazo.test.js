import test from 'node:test';
import assert from 'node:assert/strict';
import { operacionDelPedido } from './pedidos-de-plazo.js';
import { rangoMicro } from './domain.js';

test('una micro de varios días termina en la fecha pedida aunque cruce el fin de semana', () => {
  const actividad = { id: 'm', fecha: '2026-12-21', dias: 4 };
  for (const [fecha, inicio] of [['2026-12-28', '2026-12-23'], ['2026-12-30', '2026-12-25'], ['2027-01-04', '2026-12-30']]) {
    const { args } = operacionDelPedido({ tipo: 'micro', actividad, proyectoId: 'p', fecha });
    assert.equal(args.fecha, inicio);
    assert.equal(rangoMicro({ ...actividad, fecha: args.fecha }).fin, fecha);
  }
});
