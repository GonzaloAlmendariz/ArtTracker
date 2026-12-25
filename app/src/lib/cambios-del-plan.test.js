import test from 'node:test';
import assert from 'node:assert/strict';
import { cambiosDelPlan } from './cambios-del-plan.js';

const cambio = (cuando, cambios, motivo) => ({ cuando, cambios, ...(motivo ? { motivo } : {}) });
const macro = (historial) => ({ macros: [{ id: 'm', proyectoId: 'p', nombre: 'Campo', inicio: '2026-12-10', fin: '2026-12-30', historial }], micros: [] });

test('vuelve a la fecha del día de referencia, con el último motivo', () => {
  const data = macro([
    cambio('2026-12-10T15:00:00.000Z', [{ campo: 'fin', de: '2026-12-15', a: '2026-12-20' }]),
    cambio('2026-12-21T15:00:00.000Z', [{ campo: 'fin', de: '2026-12-20', a: '2026-12-28' }], 'Lluvias'),
    cambio('2026-12-22T15:00:00.000Z', [{ campo: 'fin', de: '2026-12-28', a: '2026-12-30' }]),
  ]);
  const c = cambiosDelPlan(data, 'p', '2026-12-21').get('macro:m');
  assert.deepEqual([c.antes.fin, c.ahora.fin, c.motivo], ['2026-12-20', '2026-12-30', 'Lluvias']);
  assert.equal(cambiosDelPlan(data, 'p', '2026-12-23').size, 0);
});

test('lo que volvió a su lugar no es un cambio, y un paso se lee por su último día', () => {
  assert.equal(cambiosDelPlan(macro([cambio('2026-12-21T15:00:00.000Z', [{ campo: 'fin', de: '2026-12-30', a: '2026-12-31' }]),
    cambio('2026-12-22T15:00:00.000Z', [{ campo: 'fin', de: '2026-12-31', a: '2026-12-30' }])]), 'p', '2026-12-01').size, 0);
  const paso = { id: 'x', proyectoId: 'p', macroId: 'm', nombre: 'Piloto', fecha: '2026-12-11', dias: 2, historial: [cambio('2026-12-21T15:00:00.000Z', [{ campo: 'dias', de: 1, a: 2 }])] };
  assert.deepEqual([...cambiosDelPlan({ macros: [], micros: [paso] }, 'p', '2026-12-20').values()].map((c) => [c.antes.fin, c.ahora.fin]), [['2026-12-11', '2026-12-14']]);
});
