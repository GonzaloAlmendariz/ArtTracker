import test from 'node:test';
import assert from 'node:assert/strict';
import { mencionesDe } from './menciones.js';
import { referenciaComoTexto } from './bitacora-format.js';

const macro = referenciaComoTexto('macro', 'm1', 'Trabajo de campo');
const otra = referenciaComoTexto('macro', 'm2', 'Diseño');
const persona = referenciaComoTexto('persona', 'r1', 'Kamila');
const data = {
  responsables: [{ id: 'r1', nombre: 'Kamila' }],
  bitacora: [
    { id: 'b1', proyectoId: 'p', fecha: '2026-09-01', autorId: 'r1', texto: `Resumen\n- [ ] ${persona} revisa ${macro} el viernes\n- ${otra} sin cambios` },
    { id: 'b2', proyectoId: 'p', fecha: '2026-09-10', autorId: 'x', texto: `**Hito:** ${macro} arranca` },
    { id: 'b3', proyectoId: 'p', fecha: '2026-09-12', texto: 'Nada que ver' },
  ],
};

test('mencionesDe junta las líneas que nombran la pieza, la más reciente primero', () => {
  const menciones = mencionesDe(data, { clase: 'macro', id: 'm1' });
  assert.deepStrictEqual(menciones.map((m) => m.entradaId), ['b2', 'b1']);
  assert.strictEqual(menciones[0].texto, 'Hito: Trabajo de campo arranca');
  assert.strictEqual(menciones[0].autor, null);
  assert.strictEqual(menciones[1].texto, '@Kamila revisa Trabajo de campo el viernes');
  assert.strictEqual(menciones[1].autor, 'Kamila');
});

test('mencionesDe no confunde clases ni ids', () => {
  assert.deepStrictEqual(mencionesDe(data, { clase: 'micro', id: 'm1' }), []);
  assert.strictEqual(mencionesDe(data, { clase: 'macro', id: 'm2' }).length, 1);
  assert.deepStrictEqual(mencionesDe(data, { clase: 'macro', id: null }), []);
});

test('L8: las decisiones que nombran la pieza van primero y se marcan', async () => {
  const { mencionesDe } = await import('./menciones.js');
  const data = { bitacora: [
    { id: 'a', fecha: '2026-12-15', tipo: 'avance', texto: 'Avanzó @[Piloto](micro:m1)' },
    { id: 'b', fecha: '2026-12-01', tipo: 'reunion', texto: '- **Decisión:** moverlo una semana @[Piloto](micro:m1)' },
  ], responsables: [] };
  const menciones = mencionesDe(data, { clase: 'micro', id: 'm1' });
  assert.deepEqual(menciones.map((m) => [m.entradaId, m.esDecision]), [['b', true], ['a', false]]);
  assert.equal(menciones[0].texto, 'moverlo una semana');
});

test('L8: una viñeta bajo «### Decisiones» que nombra la pieza es decisión', async () => {
  const { mencionesDe } = await import('./menciones.js');
  const data = { bitacora: [
    { id: 'c', fecha: '2026-12-10', tipo: 'reunion', texto: '### Decisiones\n- moverlo una semana @[Piloto](micro:m1)' },
  ], responsables: [] };
  const [mencion] = mencionesDe(data, { clase: 'micro', id: 'm1' });
  assert.equal(mencion.esDecision, true);
  assert.equal(mencion.texto, 'moverlo una semana');
});
