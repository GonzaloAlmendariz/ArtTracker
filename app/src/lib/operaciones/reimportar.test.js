import test from 'node:test';
import assert from 'node:assert/strict';
import { aplicarImportacionCronograma, revertirImportacionCronograma } from '../schedule-import-apply.js';
import { aplicar, previsualizar } from './index.js';
import { planReimportacion } from './reimportar.js';

// Cartera ficticia: un proyecto con su cronograma importado (versión 1) y una
// macro creada a mano.
const fila = (row, name, phase, start, end, extra = {}) => ({
  key: `Cronograma:${row}`, signature: `${phase}|${name}`.toLowerCase(), row, name, phase, phaseInferred: false,
  start, end, responsibleId: 'r-1', responsibleRaw: 'Equipo', responsibilityType: 'internal', product: '',
  dateEvidence: 'grid', dateConfidence: 0.9, externalGate: false, deliverableCandidate: false, include: true, ...extra,
});
const version = (n, activities) => ({ fileName: `Cronograma v${n}.xlsx`, sheet: 'Cronograma', version: `v${n}`, format: 'daily-grid', confidence: 'high', activities });
const V1 = version(1, [
  fila(1, 'Diseño del cuestionario', 'Diseño', '2026-03-02', '2026-03-06'),
  fila(2, 'Prueba piloto', 'Diseño', '2026-03-09', '2026-03-11'),
  fila(3, 'Aplicación de encuestas', 'Campo', '2026-03-16', '2026-03-27'),
  fila(4, 'Taller de validación', 'Campo', '2026-03-30', '2026-03-30'),
]);
const V2 = version(2, [
  fila(1, 'Diseño del cuestionario', 'Diseño', '2026-03-02', '2026-03-06'),
  fila(2, 'Prueba piloto', 'Diseño', '2026-03-16', '2026-03-18'),
  fila(3, 'Aplicación de encuestas', 'Campo', '2026-03-23', '2026-04-10'),
  fila(5, 'Informe de resultados', 'Análisis', '2026-04-13', '2026-04-24'),
]);
const base = () => {
  const d = {
    version: 2,
    responsables: [{ id: 'r-1', nombre: 'Persona Uno', rol: 'analista' }],
    proyectos: [{ id: 'p-1', nombre: 'Estudio ficticio', codigo: 'FIC-01', deadline: '2026-04-30', estado: 'activo', confianzaFin: 'estimada', responsableIds: ['r-1'], etapas: [], entregables: [] }],
    macros: [], micros: [], bitacora: [], eventos: [],
  };
  const conV1 = aplicarImportacionCronograma(d, { projectId: 'p-1', plan: V1, mode: 'create', appliedAt: '2026-03-01T12:00:00.000Z' });
  const macro = (n) => conV1.macros.find((m) => m.nombre === n);
  return {
    ...conV1,
    macros: [
      ...conV1.macros.map((m) => (m.id === macro('Diseño del cuestionario').id ? { ...m, estado: 'hecha' } : m)),
      { id: 'm-mano', proyectoId: 'p-1', etapaId: macro('Prueba piloto').etapaId, nombre: 'Coordinación con el equipo', inicio: '2026-03-10', fin: '2026-03-12', responsableId: 'r-1', estado: 'pendiente' },
    ],
  };
};
const ctx = { canal: 'interfaz', hoy: '2026-04-02', ahora: '2026-04-02T14:00:00.000Z' };

test('reimportar: diff previo con nuevas, cambios (antes y después) y desaparecidas', () => {
  const d = base();
  const p = planReimportacion(d, 'p-1', V2, { hoy: ctx.hoy });
  assert.deepEqual(p.totales, { nuevas: 1, cambian: 2, iguales: 1, desaparecidas: 2 });
  assert.equal(p.nuevas[0].nombre, 'Informe de resultados');
  const piloto = p.cambian.find((c) => c.antes.nombre === 'Prueba piloto');
  assert.deepEqual(piloto.campos, ['inicio', 'fin']);
  assert.deepEqual([piloto.antes.fin, piloto.despues.fin], ['2026-03-11', '2026-03-18']);
  assert.equal(piloto.diasCorrida, 7);
  const taller = p.desaparecidas.find((x) => x.nombre === 'Taller de validación');
  assert.equal(taller.deImportacion, true);
  assert.equal(taller.vencida, true);
  assert.equal(p.desaparecidas.find((x) => x.id === 'm-mano').deImportacion, false);
  assert.ok(p.lineas.some((l) => /creada a mano: se conserva/.test(l)));
});

test('reimportar: no duplica, conserva estado e ids y cierra lo desaparecido como "ya no aplica"', () => {
  const d = base();
  const pedido = { op: 'cronograma.reimportar', args: { proyectoId: 'p-1', plan: V2, desaparecidas: 'no_aplica' } };
  const vista = previsualizar(d, pedido, ctx);
  assert.equal(vista.ok, true, JSON.stringify(vista));
  assert.match(vista.resumen, /1 nuevas, 2 cambian, 1 iguales, 2 ya no están/);
  assert.equal(vista.detalle.length, 5);

  const r = aplicar(d, pedido, ctx);
  assert.equal(r.ok, true, JSON.stringify(r));
  const delProyecto = r.datos.macros.filter((m) => m.proyectoId === 'p-1');
  assert.equal(delProyecto.length, 6); // 4 de v1 + 1 a mano + 1 nueva
  const nombres = delProyecto.map((m) => m.nombre);
  assert.equal(new Set(nombres).size, nombres.length);
  const por = (n) => delProyecto.find((m) => m.nombre === n);
  const antes = (n) => d.macros.find((m) => m.nombre === n);
  assert.equal(por('Prueba piloto').id, antes('Prueba piloto').id);
  assert.equal(por('Prueba piloto').fin, '2026-03-18');
  assert.equal(por('Diseño del cuestionario').estado, 'hecha');
  assert.equal(por('Taller de validación').estado, 'hecha');
  assert.match(por('Taller de validación').noAplica.motivo, /Cronograma v2\.xlsx/);
  assert.equal(por('Coordinación con el equipo').estado, 'pendiente');
  assert.equal(por('Coordinación con el equipo').noAplica, undefined);

  // Por omisión, lo desaparecido se conserva tal cual.
  const conservar = aplicar(d, { ...pedido, args: { proyectoId: 'p-1', plan: V2 } }, ctx);
  assert.equal(conservar.datos.macros.find((m) => m.nombre === 'Taller de validación').estado, 'pendiente');

  // Y la importación se puede deshacer como siempre.
  const importId = r.datos.proyectos[0].cronogramaImportaciones[0].id;
  const deshecho = revertirImportacionCronograma(r.datos, { projectId: 'p-1', importId });
  assert.equal(deshecho.macros.find((m) => m.id === antes('Prueba piloto').id).fin, '2026-03-11');
});

test('reimportar: solo desde la app, nunca desde un agente', () => {
  const r = previsualizar(base(), { op: 'cronograma.reimportar', args: { proyectoId: 'p-1', plan: V2 } }, { ...ctx, canal: 'mcp' });
  assert.equal(r.codigo, 'no_permitida');
});

test('reimportar: lo desaparecido con entregables sin entregar queda abierto, sin entregas falsas', () => {
  const d = base();
  const taller = d.macros.find((m) => m.nombre === 'Taller de validación');
  const conEntregable = {
    ...d,
    proyectos: d.proyectos.map((p) => ({ ...p, entregables: [...p.entregables, { id: 'd-taller', nombre: 'Acta del taller', fecha: taller.fin, estado: 'pendiente', macroId: taller.id }] })),
  };
  const pedido = { op: 'cronograma.reimportar', args: { proyectoId: 'p-1', plan: V2, desaparecidas: 'no_aplica' } };
  const vista = previsualizar(conEntregable, pedido, ctx);
  assert.ok(vista.detalle.some((l) => /Taller de validación.*entregables sin entregar: queda abierta/.test(l)));
  const r = aplicar(conEntregable, pedido, ctx);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.datos.macros.find((m) => m.id === taller.id).estado, 'pendiente');
  assert.equal(r.datos.proyectos[0].entregables.find((e) => e.id === 'd-taller').estado, 'pendiente');
});
