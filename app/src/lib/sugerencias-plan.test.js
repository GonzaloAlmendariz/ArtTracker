import test from 'node:test';
import assert from 'node:assert/strict';
import { fechaParaNuevaMicro } from './sugerencias-plan.js';

const macro = { inicio: '2026-07-20', fin: '2026-08-14' };

test('fechaParaNuevaMicro: sin micros, empieza con la macro', () => {
  assert.equal(fechaParaNuevaMicro(macro, []), '2026-07-20');
});

test('fechaParaNuevaMicro: después de la última micro, en día hábil', () => {
  // 21 jul (martes), 2 días → termina el 22; la siguiente es el 23.
  assert.equal(fechaParaNuevaMicro(macro, [{ fecha: '2026-07-20', dias: 1 }, { fecha: '2026-07-21', dias: 2 }]), '2026-07-23');
  // Última termina el viernes 24 → la siguiente es el lunes 27.
  assert.equal(fechaParaNuevaMicro(macro, [{ fecha: '2026-07-24', dias: 1 }]), '2026-07-27');
});

test('fechaParaNuevaMicro: si ya no cabe, propone el último día de la macro', () => {
  assert.equal(fechaParaNuevaMicro(macro, [{ fecha: '2026-08-14', dias: 1 }]), '2026-08-14');
});

test('fechasParaNuevaMacro: sin macros ocupa la fase; si hay, sigue a la última', async () => {
  const { fechasParaNuevaMacro } = await import('./sugerencias-plan.js');
  const fase = { inicio: '2026-07-20', fin: '2026-09-11' };
  assert.deepEqual(fechasParaNuevaMacro(fase, []), { inicio: '2026-07-20', fin: '2026-09-11' });
  // Última macro termina el jueves 20 ago → la nueva empieza el viernes 21.
  assert.deepEqual(fechasParaNuevaMacro(fase, [{ fin: '2026-08-14' }, { fin: '2026-08-20' }]), { inicio: '2026-08-21', fin: '2026-09-11' });
  // Termina un viernes → la nueva empieza el lunes.
  assert.equal(fechasParaNuevaMacro(fase, [{ fin: '2026-08-21' }]).inicio, '2026-08-24');
  // Fase llena → su último día.
  assert.deepEqual(fechasParaNuevaMacro(fase, [{ fin: '2026-09-11' }]), { inicio: '2026-09-11', fin: '2026-09-11' });
});
