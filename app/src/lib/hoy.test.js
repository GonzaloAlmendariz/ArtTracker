import test from 'node:test';
import assert from 'node:assert/strict';
import { entregasDeLaSemana, resumenDeHoy } from './hoy.js';
import { demoDataset } from './demo-dataset.js';

const proyecto = (entregables) => ({
  id: 'p1', nombre: 'Estudio', codigo: 'E-1', estado: 'ejecucion', deadline: '2026-12-31',
  etapas: [], entregables, controles: [], riesgos: [],
});

test('las entregas de la semana incluyen las atrasadas y no las entregadas', () => {
  const data = { proyectos: [proyecto([
    { id: 'a', nombre: 'Atrasada', fecha: '2026-12-01', estado: 'pendiente' },
    { id: 'b', nombre: 'Esta semana', fecha: '2026-12-15', estado: 'pendiente' },
    { id: 'c', nombre: 'Lejana', fecha: '2026-12-30', estado: 'pendiente' },
    { id: 'd', nombre: 'Entregada', fecha: '2026-12-14', estado: 'entregado' },
  ])], macros: [], micros: [], responsables: [] };
  const items = entregasDeLaSemana(data, '2026-12-11');
  assert.deepEqual(items.map((i) => i.nombre), ['Atrasada', 'Esta semana']);
  assert.equal(items[0].vencida, true);
});

test('la frase de Hoy dice lo que hay y, sin nada, lo dice también', () => {
  const vacio = resumenDeHoy({ proyectos: [], macros: [], micros: [], responsables: [] }, '2026-12-11');
  assert.match(vacio.frase, /^Nada urgente/);
  const data = { proyectos: [proyecto([{ id: 'b', nombre: 'Informe', fecha: '2026-12-15', estado: 'pendiente' }])], macros: [], micros: [], responsables: [] };
  assert.equal(resumenDeHoy(data, '2026-12-11').frase, '1 entrega esta semana.');
});

test('con la demo, Hoy reúne revisión, esperas y entregas', () => {
  const hoy = '2026-09-28';
  const r = resumenDeHoy(demoDataset({ hoy }), hoy);
  assert.ok(r.total > 0);
  assert.ok(r.frase.endsWith('.'));
});
