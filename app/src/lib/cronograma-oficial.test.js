import test from 'node:test';
import assert from 'node:assert/strict';
import { esOficial, origenDe, tieneCronogramaOficial } from './cronograma-oficial.js';

const data = () => ({
  proyectos: [
    { id: 'p1', entregables: [{ id: 'e1', clase: 'cliente' }, { id: 'e2' }], etapas: [] },
    { id: 'p2', entregables: [{ id: 'e3' }], etapas: [] },
  ],
  macros: [
    { id: 'm-imp', proyectoId: 'p1', importSource: { importId: 'i1' } },
    { id: 'm-nota', proyectoId: 'p1', origen: { entradaId: 'b1', linea: 0 } },
    { id: 'm-app', proyectoId: 'p2' },
  ],
  micros: [],
  bitacora: [{ id: 'b1', tipo: 'reunion', fecha: '2026-09-29' }],
});

test('oficial es lo importado y lo que va al cliente; lo agregado en la app es interno; marcarlo a mano manda', () => {
  const d = data();
  assert.equal(esOficial(d.macros[0]), true);
  assert.equal(esOficial(d.macros[1]), false);
  assert.equal(esOficial(d.proyectos[0].entregables[0]), true);
  assert.equal(esOficial(d.proyectos[0].entregables[1]), false);
  assert.equal(esOficial({ ...d.macros[0], oficial: false }), false);
  assert.equal(esOficial({ ...d.macros[2], oficial: true }), true);
});

test('solo se marca lo interno en proyectos que tienen cronograma oficial', () => {
  const d = data();
  assert.equal(tieneCronogramaOficial(d, 'p1'), true);
  assert.equal(tieneCronogramaOficial(d, 'p2'), false);
  assert.equal(tieneCronogramaOficial({ ...d, proyectos: [{ id: 'p3', cronogramaImportaciones: [{ id: 'i' }] }] }, 'p3'), true);
  // Una entrega al cliente sola no hace oficial un plan cargado a mano.
  assert.equal(tieneCronogramaOficial({ proyectos: [{ id: 'p4', entregables: [{ id: 'e', clase: 'cliente' }] }], macros: [{ id: 'm', proyectoId: 'p4' }], micros: [] }, 'p4'), false);
});

test('el detalle dice de dónde viene', () => {
  const d = data();
  assert.deepEqual(origenDe(d, d.macros[0]), { oficial: true, titulo: 'Oficial', detalle: 'Viene del cronograma del cliente' });
  assert.deepEqual(origenDe(d, d.macros[1]), { oficial: false, titulo: 'Interna', detalle: 'Acordada en la reunión del 29 set' });
  assert.deepEqual(origenDe(d, d.macros[2]), { oficial: false, titulo: 'Interna', detalle: 'Agregada en ArtTracker' });
  assert.equal(origenDe(d, { ...d.macros[2], oficial: true }).detalle, 'Marcada como parte del cronograma oficial');
});

test('lo que está en el plan aprobado es oficial aunque se haya cargado a mano; lo agregado después, interno', () => {
  const proyecto = { id: 'p9', entregables: [], cronogramaBaseline: { items: [{ kind: 'macro', id: 'm-base' }] } };
  const d = { proyectos: [proyecto], macros: [{ id: 'm-base', proyectoId: 'p9' }, { id: 'm-nueva', proyectoId: 'p9' }], micros: [], bitacora: [] };
  assert.equal(esOficial(d.macros[0], { proyecto, kind: 'macro' }), true);
  assert.equal(esOficial(d.macros[1], { proyecto, kind: 'macro' }), false);
  assert.equal(tieneCronogramaOficial(d, 'p9'), true);
  assert.equal(origenDe(d, d.macros[0], { proyecto, kind: 'macro' }).detalle, 'Parte del plan aprobado');
});
