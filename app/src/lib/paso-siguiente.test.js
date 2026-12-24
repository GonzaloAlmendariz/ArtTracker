import test from 'node:test';
import assert from 'node:assert/strict';
import { pasoSiguiente } from './paso-siguiente.js';

let n = 0;
const micro = (macroId, nombre, fecha, quien = 's') => ({ id: `m${n += 1}`, proyectoId: 'p', macroId, nombre, fecha, dias: 1, estado: 'pendiente', responsableId: quien, responsableIds: [quien] });
const macro = { id: 'A', proyectoId: 'p', nombre: 'Matriz', inicio: '2026-08-03', fin: '2026-08-21', responsableIds: ['s'], responsableId: 's' };
const base = (micros) => ({
  responsables: [{ id: 's', nombre: 'Samuel' }, { id: 'c', nombre: 'Carla' }], macros: [macro], micros,
  proyectos: [{ id: 'p', nombre: 'P', asignaciones: [{ responsableId: 'c', responsabilidad: 'coordina' }] }],
});
const proponer = (micros) => pasoSiguiente(base(micros), macro, { feriados: new Set() });

test('tras el borrador va su revisión, de quien coordina, el siguiente día hábil', () => {
  assert.deepEqual(proponer([micro('A', 'Borrador de la matriz', '2026-08-07')]),
    { nombre: 'Revisión de la matriz', dias: 1, responsableIds: ['c'], fecha: '2026-08-10' });
});

test('tras la revisión vuelve a quien la venía haciendo, con la palabra del área', () => {
  const otras = ['B', 'C', 'D'].flatMap((m) => [micro(m, 'Revisión del informe', '2026-07-01', 'c'), micro(m, 'Subsanación del informe', '2026-07-02')]);
  const paso = proponer([micro('A', 'Borrador de la matriz', '2026-08-04'), micro('A', 'Revisión de la matriz', '2026-08-05', 'c'), ...otras]);
  assert.deepEqual([paso.nombre, paso.responsableIds], ['Subsanación de la matriz', ['s']]);
});

test('no propone si no reconoce el paso, si suele ser el último o si ya está', () => {
  assert.equal(proponer([micro('A', 'Piloto en Lima', '2026-08-04')]), null);
  assert.equal(proponer([]), null);
  const cierran = ['B', 'C', 'D'].flatMap((m) => [micro(m, 'Borrador', '2026-07-01'), micro(m, 'Envío', '2026-07-02')]);
  assert.equal(proponer([micro('A', 'Envío de la matriz', '2026-08-04'), ...cierran]), null);
  assert.equal(proponer([micro('A', 'Revisión de la matriz', '2026-08-04'), micro('A', 'Borrador de la matriz', '2026-08-05')]), null);
});
