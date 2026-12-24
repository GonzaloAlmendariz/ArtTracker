import test from 'node:test';
import assert from 'node:assert/strict';
import { pedidosDelPlan, planDesdeProyecto } from './plan-desde-proyecto.js';
import { aplicarLote } from './operaciones/index.js';
import { esDiaHabil, feriadosSet } from './domain.js';

const proyecto = (id, extra = {}) => ({ id, codigo: id, nombre: id, estado: 'ejecucion', etapas: [], entregables: [], insumos: [], asignaciones: [], riesgos: [], controles: [], controlHistorial: [], ...extra });
const base = () => ({
  proyectos: [
    proyecto('viejo', {
      etapas: [{ id: 'f1', nombre: 'Diseño', inicio: '2026-09-07', fin: '2026-09-18' }],
      asignaciones: [{ responsabilidad: 'ejecuta', responsableId: 'ana' }],
      entregables: [{ id: 'd1', nombre: 'Cuestionario', fecha: '2026-09-09', microId: 'b', estado: 'entregado', clase: 'cliente' }],
    }),
    proyecto('nuevo', { asignaciones: [{ responsabilidad: 'ejecuta', responsableId: 'beto' }] }),
  ],
  responsables: [{ id: 'ana', nombre: 'Ana' }, { id: 'beto', nombre: 'Beto' }],
  macros: [
    { id: 'm1', proyectoId: 'viejo', etapaId: 'f1', nombre: 'Cuestionario', inicio: '2026-09-07', fin: '2026-09-11', estado: 'hecha', responsableIds: ['ana'] },
    { id: 'm2', proyectoId: 'viejo', etapaId: 'f1', nombre: 'Piloto', inicio: '2026-09-14', fin: '2026-09-18', estado: 'hecha', responsableIds: [], predecesoraClave: 'macro:m1' },
  ],
  micros: [
    { id: 'a', proyectoId: 'viejo', macroId: 'm1', nombre: 'Borrador', fecha: '2026-09-07', dias: 2, estado: 'hecha', responsableIds: ['ana'] },
    { id: 'b', proyectoId: 'viejo', macroId: 'm1', nombre: 'Entrega final', fecha: '2026-09-09', dias: 1, estado: 'hecha', responsableIds: ['ana'] },
  ],
  bitacora: [], eventos: [], oportunidades: [], ajustes: { feriados: [] },
});
const pedir = (d, extra = {}) => planDesdeProyecto(d, { origenId: 'viejo', destinoId: 'nuevo', inicio: '2027-02-01', fin: '2027-02-12', ...extra });

test('con el mismo plazo sale igual, en días hábiles y con el orden de antes', () => {
  const d = base();
  const plan = pedir(d);
  assert.deepEqual(plan.macros.map((m) => [m.inicio, m.fin]), [['2027-02-01', '2027-02-05'], ['2027-02-08', '2027-02-12']]);
  assert.deepEqual(plan.macros[0].micros.map((mi) => mi.fecha), ['2027-02-01', '2027-02-03']);
  assert.equal(plan.sePasa, 0);
  // Quien ejecuta en el proyecto nuevo toma lo de quien ejecutaba en el otro.
  assert.deepEqual(plan.macros[0].quienes, ['beto']);
});

test('con más plazo se estira hasta la fecha final y nunca cae en día no hábil', () => {
  const d = base();
  const plan = pedir(d, { fin: '2027-03-12' });
  assert.equal(plan.fin, '2027-03-12');
  const feriados = feriadosSet(d);
  for (const m of plan.macros) for (const dia of [m.inicio, m.fin, ...m.micros.map((x) => x.fecha)]) assert.ok(esDiaHabil(dia, feriados), dia);
});

test('si no cabe, dice cuántos días hábiles se pasa y qué macro', () => {
  const plan = pedir(base(), { fin: '2027-02-02' });
  assert.ok(plan.sePasa > 0);
  assert.equal(plan.macros.at(-1).sePasa, true);
  assert.ok(plan.macros[1].inicio > plan.macros[0].fin);
});

test('crea fases, macros, micros y entregables pendientes, sin tocar el otro proyecto', () => {
  const d = base();
  const r = aplicarLote(d, pedidosDelPlan(pedir(d, { sin: new Set(['m2']) }), 'nuevo'), { canal: 'interfaz' });
  assert.ok(r.ok, JSON.stringify(r.error));
  const nuevo = r.datos.proyectos.find((p) => p.id === 'nuevo');
  const macros = r.datos.macros.filter((m) => m.proyectoId === 'nuevo');
  assert.deepEqual(macros.map((m) => [m.nombre, m.estado, m.etapaId]), [['Cuestionario', 'pendiente', nuevo.etapas[0].id]]);
  const micros = r.datos.micros.filter((m) => m.proyectoId === 'nuevo');
  assert.deepEqual(micros.map((m) => [m.nombre, m.estado, m.macroId]), [['Borrador', 'pendiente', macros[0].id], ['Entrega final', 'pendiente', macros[0].id]]);
  assert.deepEqual(nuevo.entregables.map((e) => [e.nombre, e.estado, e.clase, e.microId, e.fecha]), [['Cuestionario', 'pendiente', 'cliente', micros[1].id, micros[1].fecha]]);
  assert.deepEqual(r.datos.proyectos.find((p) => p.id === 'viejo'), d.proyectos[0]);
});
