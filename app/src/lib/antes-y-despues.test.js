import test from 'node:test';
import assert from 'node:assert/strict';
import { antesYDespues } from './antes-y-despues.js';

const data = {
  macros: [
    { id: 'a', proyectoId: 'p', nombre: 'Revisión', inicio: '2026-12-07', fin: '2026-12-16', responsableId: 'carla', estado: 'pendiente' },
    { id: 'b', proyectoId: 'p', nombre: 'Campo', inicio: '2026-12-21', fin: '2027-01-15', responsableId: 'bruno', estado: 'pendiente', predecesoraClave: 'macro:a' },
    { id: 'z', proyectoId: 'otro', nombre: 'De otro', inicio: '2026-12-21', fin: '2027-01-15', predecesoraClave: 'macro:b' },
  ],
  micros: [{ id: 'c', proyectoId: 'p', macroId: 'x', nombre: 'Informe', fecha: '2027-01-18', dias: 2, responsableId: 'ana', estado: 'pendiente', predecesoraClave: 'macro:b' }],
};

test('dice a quién se espera y quién sigue, con sus fechas', () => {
  const r = antesYDespues(data, 'macro:b');
  assert.deepEqual([r.antes.nombre, r.antes.responsableIds, r.antes.fin, r.antes.hecha], ['Revisión', ['carla'], '2026-12-16', false]);
  assert.deepEqual(r.siguen.map((x) => [x.nombre, x.inicio, x.fin]), [['Informe', '2027-01-18', '2027-01-19']]);
});

test('sin vínculo no dice nada', () => {
  assert.deepEqual(antesYDespues(data, 'macro:a').antes, null);
  assert.deepEqual(antesYDespues({ macros: [], micros: [] }, 'macro:nada'), { antes: null, siguen: [] });
});
