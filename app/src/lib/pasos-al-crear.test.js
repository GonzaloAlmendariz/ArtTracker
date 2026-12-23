import test from 'node:test';
import assert from 'node:assert/strict';
import { addMicro, crearSerieDeEntregas } from './mutators.js';

const base = () => ({
  proyectos: [{ id: 'p1', nombre: 'Estudio', estado: 'activo', entregables: [] }],
  macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Informe', inicio: '2026-10-01', fin: '2026-10-30' }],
  micros: [], responsables: [], etapas: [], catalogos: {}, bitacora: [], eventos: [],
});
const nueva = (pasos) => addMicro({ proyectoId: 'p1', macroId: 'm1', nombre: 'Borrador', fecha: '2026-10-05', dias: 1, pasos })(base()).micros[0];

test('una micro creada sin pasos no lleva ninguno', () => {
  assert.equal(nueva(undefined).pasos, undefined);
  assert.equal(nueva(null).pasos, undefined);
  assert.equal(nueva('  \n ').pasos, undefined);
});

test('los pasos escritos al crear nacen sin marcar, uno por línea', () => {
  const { pasos } = nueva('- Descargar la base\n\n2. Revisar duplicados');
  assert.deepEqual(pasos.map((p) => [p.texto, p.hecho]), [['Descargar la base', false], ['Revisar duplicados', false]]);
});

test('en una serie, cada entrega lleva sus propios pasos', () => {
  const { micros } = crearSerieDeEntregas({ proyectoId: 'p1', macroId: 'm1', nombre: 'Reporte', fechas: ['2026-10-05', '2026-10-12'], pasos: 'Uno\nDos' })(base());
  assert.deepEqual(micros.map((m) => m.pasos.length), [2, 2]);
  assert.notEqual(micros[0].pasos[0].id, micros[1].pasos[0].id);
});
