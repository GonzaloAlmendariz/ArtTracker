import test from 'node:test';
import assert from 'node:assert/strict';
import { actividadEnCurso } from './en-curso.js';

const HOY = '2026-12-15';

test('cuenta la marcada en curso y la abierta cuyas fechas incluyen hoy', () => {
  assert.equal(actividadEnCurso({ estado: 'en_curso', inicio: '2026-11-01', fin: '2026-11-05' }, HOY), true);
  assert.equal(actividadEnCurso({ estado: 'pendiente', inicio: '2026-12-10', fin: '2026-12-20' }, HOY), true);
  assert.equal(actividadEnCurso({ estado: 'pendiente', inicio: HOY, fin: HOY }, HOY), true);
});

test('no cuenta lo hecho, lo que empieza después ni lo que ya terminó', () => {
  assert.equal(actividadEnCurso({ estado: 'hecha', inicio: '2026-12-10', fin: '2026-12-20' }, HOY), false);
  assert.equal(actividadEnCurso({ estado: 'pendiente', inicio: '2026-12-16', fin: '2026-12-20' }, HOY), false);
  assert.equal(actividadEnCurso({ estado: 'pendiente', inicio: '2026-12-01', fin: '2026-12-14' }, HOY), false);
});

test('una micro usa su día y su duración', () => {
  assert.equal(actividadEnCurso({ estado: 'pendiente', macroId: 'm1', fecha: '2026-12-14', dias: 2 }, HOY), true);
  assert.equal(actividadEnCurso({ estado: 'pendiente', macroId: 'm1', fecha: '2026-12-16', dias: 1 }, HOY), false);
});
