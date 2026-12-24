import test from 'node:test';
import assert from 'node:assert/strict';
import { fechaParaNuevaMicro } from './sugerencias-plan.js';

const macro = { inicio: '2026-07-20', fin: '2026-08-14' };

test('fechaParaNuevaMicro: sin micros, empieza con la macro', () => {
  assert.equal(fechaParaNuevaMicro(macro, []), '2026-07-20');
});

test('fechaParaNuevaMicro: después de la última micro, en día hábil', () => {
  // 21 jul (martes), 2 días → termina el 22; el 23 es feriado y sigue el 24.
  assert.equal(fechaParaNuevaMicro(macro, [{ fecha: '2026-07-20', dias: 1 }, { fecha: '2026-07-21', dias: 2 }]), '2026-07-24');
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

test('fechasParaNuevaFase: la primera va del próximo día hábil a la fecha final', async () => {
  const { fechasParaNuevaFase } = await import('./sugerencias-plan.js');
  assert.deepEqual(fechasParaNuevaFase([], '2026-09-27', '2026-10-11'), { inicio: '2026-09-28', fin: '2026-10-11' });
  // La siguiente empieza tras la última fase; sin fecha final útil, una semana.
  assert.deepEqual(fechasParaNuevaFase([{ fin: '2026-10-02' }], '2026-09-27', '2026-09-30'), { inicio: '2026-10-05', fin: '2026-10-09' });
  assert.deepEqual(fechasParaNuevaFase([{ fin: '2026-08-01' }], '2026-09-28', null), { inicio: '2026-09-28', fin: '2026-10-02' });
  // Desde un miércoles son cinco días de trabajo: no termina el domingo.
  assert.deepEqual(fechasParaNuevaFase([], '2026-09-30', null), { inicio: '2026-09-30', fin: '2026-10-06' });
});

test('fechaParaNuevaMicro: con la macro ya terminada, el próximo día hábil desde hoy (D3)', () => {
  const vencida = { inicio: '2026-07-20', fin: '2026-08-05' };
  assert.equal(fechaParaNuevaMicro(vencida, [], '2026-09-27'), '2026-09-28'); // domingo → lunes
  assert.equal(fechaParaNuevaMicro(vencida, [], '2026-09-29'), '2026-09-29');
  // Macro en curso y llena: sigue proponiendo su último día (el formulario avisa).
  assert.equal(fechaParaNuevaMicro({ inicio: '2026-09-01', fin: '2026-10-02' }, [{ fecha: '2026-10-02', dias: 1 }], '2026-09-27'), '2026-10-02');
  // Macro en curso con días libres: nunca antes de hoy.
  assert.equal(fechaParaNuevaMicro({ inicio: '2026-09-01', fin: '2026-10-30' }, [], '2026-09-29'), '2026-09-29');
});
