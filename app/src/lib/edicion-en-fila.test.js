import test from 'node:test';
import assert from 'node:assert/strict';
import { borradorDeFila, cambiosDeFila, faltantesDeFila, inversoDeFila } from './edicion-en-fila.js';

const macro = { id: 'm1', nombre: 'Trabajo de campo', inicio: '2026-07-20', fin: '2026-08-14', responsableId: 'r1', responsableIds: ['r1'] };
const micro = { id: 'mi1', nombre: 'Piloto', fecha: '2026-07-21', dias: 2, responsableIds: ['r1', 'r2'], responsableId: 'r1' };

test('borradorDeFila toma nombre, fechas y el responsable; marca si hay varios', () => {
  assert.deepEqual(borradorDeFila('macro', macro), { nombre: 'Trabajo de campo', inicio: '2026-07-20', fin: '2026-08-14', responsableId: 'r1', varios: false });
  assert.deepEqual(borradorDeFila('micro', micro), { nombre: 'Piloto', fecha: '2026-07-21', dias: 2, responsableId: 'r1', varios: true });
});

test('faltantesDeFila dice qué falta, incluido un fin anterior al inicio', () => {
  assert.deepEqual(faltantesDeFila('macro', { nombre: ' ', inicio: '2026-07-20', fin: '2026-07-10' }), ['nombre', 'un fin posterior al inicio']);
  assert.deepEqual(faltantesDeFila('micro', { nombre: 'x', fecha: '' }), ['fecha']);
  assert.deepEqual(faltantesDeFila('micro', { nombre: 'x', fecha: '2026-07-21' }), []);
});

test('cambiosDeFila devuelve solo lo que cambió y no toca responsables múltiples', () => {
  const b = { ...borradorDeFila('macro', macro), nombre: '  Campo urbano ', fin: '2026-08-20', responsableId: 'r2' };
  assert.deepEqual(cambiosDeFila('macro', macro, b), { nombre: 'Campo urbano', fin: '2026-08-20', responsableIds: ['r2'] });
  const bm = { ...borradorDeFila('micro', micro), responsableId: 'r3', dias: 1 };
  assert.deepEqual(cambiosDeFila('micro', micro, bm), { dias: 1 });
  assert.deepEqual(cambiosDeFila('macro', macro, borradorDeFila('macro', macro)), {});
});

test('inversoDeFila devuelve la actividad a como estaba', () => {
  assert.deepEqual(inversoDeFila(macro, { nombre: 'X', fin: '2026-09-01', responsableIds: ['r2'] }), { nombre: 'Trabajo de campo', fin: '2026-08-14', responsableIds: ['r1'] });
});
