import test from 'node:test';
import assert from 'node:assert/strict';
import { fechaFinalConEntrega } from './fecha-final.js';

const con = (deadline, ...fechas) => fechaFinalConEntrega({}, { deadline, entregables: fechas.map((fecha, i) => ({ id: `e${i}`, nombre: `E${i}`, fecha })) });

test('fecha final: coincide, queda después o la entrega se pasa', () => {
  assert.equal(con('2026-09-30', '2026-09-10', '2026-09-30').relacion, 'junto');
  assert.deepEqual(con('2026-09-30', '2026-09-25'), { relacion: 'antes', dias: 3, fecha: '2026-09-25', nombre: 'E0' });
  assert.equal(con('2026-09-30', '2026-10-02').relacion, 'despues');
  assert.equal(con('2026-09-30'), null);
  assert.equal(fechaFinalConEntrega({}, { deadline: '2026-09-30', entregables: [{ fecha: '2026-10-05', porDefinir: true }] }), null);
});
