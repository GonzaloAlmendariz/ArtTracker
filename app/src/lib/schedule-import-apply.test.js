import test from 'node:test';
import assert from 'node:assert/strict';
import { aplicarImportacionCronograma, feriadosParaImportacion, revertirImportacionCronograma } from './schedule-import-apply.js';

const base = () => ({
  version: 2,
  responsables: [{ id: 'r-1', nombre: 'Gonzalo', rol: 'analista' }],
  proyectos: [{
    id: 'p-1', nombre: 'Estudio', codigo: 'EST-01', deadline: '2026-07-31',
    estado: 'activo',
    confianzaFin: 'confirmada', responsableIds: ['r-1'],
    asignaciones: [{ responsableId: 'r-1', responsabilidad: 'coordina' }],
    etapas: [{ id: 'e-old', nombre: 'Trabajo de campo', inicio: '2026-07-01', fin: '2026-07-10' }],
    entregables: [],
  }],
  macros: [{
    id: 'm-old', proyectoId: 'p-1', etapaId: 'e-old', nombre: 'Aplicación de encuestas',
    inicio: '2026-07-01', fin: '2026-07-10', responsableId: 'r-1', estado: 'en_curso',
  }],
  micros: [{
    id: 'mi-old', proyectoId: 'p-1', macroId: 'm-old', nombre: 'Reporte diario',
    fecha: '2026-07-03', dias: 1, responsableId: 'r-1', estado: 'pendiente',
  }],
  bitacora: [],
  eventos: [],
});

const plan = () => ({
  fileName: 'Cronograma actualizado.xlsx',
  sheet: 'Cronograma',
  version: '2026-07-18',
  format: 'daily-grid',
  confidence: 'high',
  activities: [{
    key: 'Cronograma:8', signature: 'trabajo de campo|aplicacion de encuestas', row: 8,
    name: 'Aplicación de encuestas', phase: 'Trabajo de campo', phaseInferred: false,
    start: '2026-07-02', end: '2026-07-15', responsibleId: 'r-1',
    responsibleRaw: 'Pulso', responsibilityType: 'internal', product: 'Base preliminar',
    dateEvidence: 'grid', dateConfidence: 0.96, externalGate: false,
    deliverableCandidate: false, include: true,
  }, {
    key: 'Cronograma:9', signature: 'analisis e informes|entrega final', row: 9,
    name: 'Entrega final', phase: 'Análisis e informes', phaseInferred: true,
    start: '2026-08-01', end: '2026-08-01', responsibleId: 'r-1',
    responsibleRaw: 'Pulso', responsibilityType: 'internal', product: 'Informe final',
    dateEvidence: 'grid', dateConfidence: 0.96, externalGate: false,
    deliverableCandidate: true, include: true,
  }],
});

test('integra una nueva versión, conserva trabajo local y registra la decisión', () => {
  const data = base();
  data.macros.push({
    id: 'm-local', proyectoId: 'p-1', etapaId: 'e-old', nombre: 'Coordinación local',
    inicio: '2026-07-16', fin: '2026-07-17', responsableId: 'r-1', estado: 'pendiente',
  });
  const next = aplicarImportacionCronograma(data, {
    projectId: 'p-1', plan: plan(), mode: 'integrate', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  const updated = next.macros.find((item) => item.id === 'm-old');
  assert.equal(updated.inicio, '2026-07-02');
  assert.equal(updated.fin, '2026-07-15');
  assert.equal(updated.estado, 'en_curso');
  assert.ok(next.macros.some((item) => item.id === 'm-local'));
  assert.equal(next.proyectos[0].deadline, '2026-08-01');
  assert.equal(next.proyectos[0].entregables[0].nombre, 'Informe final');
  const macroEntrega = next.macros.find((item) => item.importSource?.key === 'Cronograma:9');
  assert.equal(next.proyectos[0].entregables[0].macroId, macroEntrega.id);
  assert.equal(next.proyectos[0].entregables[0].fecha, macroEntrega.fin);
  assert.equal(next.proyectos[0].cronogramaImportaciones[0].counts.imported, 2);
  assert.equal(next.proyectos[0].cronogramaImportaciones[0].fileName, 'Cronograma actualizado.xlsx');
  assert.equal(next.proyectos[0].cronogramaBaseline.items.length, 4);
  assert.equal(updated.importSource.sheet, 'Cronograma');
  assert.equal(updated.importSource.row, 8);
  assert.equal(updated.importSource.responsibleRaw, 'Pulso');
  assert.match(next.bitacora[0].texto, /actualizó el cronograma/);
  assert.equal(next.bitacora[0].importSource.importId, updated.importSource.importId);
});

test('reemplaza únicamente el cronograma del proyecto confirmado', () => {
  const data = base();
  data.proyectos.push({ id: 'p-2', nombre: 'Otro', deadline: '2026-09-01', etapas: [], entregables: [] });
  data.macros.push({
    id: 'm-other', proyectoId: 'p-2', etapaId: null, nombre: 'Actividad externa',
    inicio: '2026-08-01', fin: '2026-08-02', estado: 'pendiente',
  });
  const next = aplicarImportacionCronograma(data, {
    projectId: 'p-1', plan: plan(), mode: 'replace', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  assert.equal(next.macros.some((item) => item.id === 'm-old'), false);
  assert.equal(next.micros.some((item) => item.id === 'mi-old'), false);
  assert.ok(next.macros.some((item) => item.id === 'm-other'));
  assert.equal(next.macros.filter((item) => item.proyectoId === 'p-1').length, 2);
  assert.equal(next.proyectos[0].etapas.length, 2);
  assert.match(next.bitacora[0].texto, /reemplazó/);
});

test('no acepta un plan sin macros ni micros confirmados', () => {
  assert.throws(() => aplicarImportacionCronograma(base(), {
    projectId: 'p-1', plan: { ...plan(), activities: [] }, mode: 'integrate',
  }), /No hay macros ni micros confirmados/);
});

test('no importa ni revierte cronogramas de un proyecto finalizado', () => {
  const cerrado = base();
  cerrado.proyectos[0].estado = 'cerrado';
  assert.throws(() => aplicarImportacionCronograma(cerrado, {
    projectId: 'p-1', plan: plan(), mode: 'integrate',
  }), /finalizado/i);

  const importado = aplicarImportacionCronograma(base(), {
    projectId: 'p-1', plan: plan(), mode: 'integrate', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  importado.proyectos[0].estado = 'cerrado';
  assert.throws(() => revertirImportacionCronograma(importado, {
    projectId: 'p-1', importId: importado.proyectos[0].cronogramaFuenteActual,
  }), /finalizado/i);
});

test('reimportar el mismo plan confirmado es idempotente y no duplica historia ni bitácora', () => {
  const primera = aplicarImportacionCronograma(base(), {
    projectId: 'p-1', plan: plan(), mode: 'integrate', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  const segunda = aplicarImportacionCronograma(primera, {
    projectId: 'p-1', plan: plan(), mode: 'integrate', appliedAt: '2026-07-19T12:00:00.000Z',
  });

  assert.strictEqual(segunda, primera);
  assert.equal(segunda.proyectos[0].cronogramaImportaciones.length, 1);
  assert.equal(segunda.bitacora.length, 1);
});

test('revierte únicamente la importación vigente y restaura la preimagen del cronograma', () => {
  const original = base();
  original.proyectos.push({ id: 'p-2', nombre: 'Otro', deadline: '2026-10-01', etapas: [], entregables: [] });
  const importado = aplicarImportacionCronograma(original, {
    projectId: 'p-1', plan: plan(), mode: 'replace', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  const importId = importado.proyectos.find((item) => item.id === 'p-1').cronogramaFuenteActual;
  const revertido = revertirImportacionCronograma(importado, {
    projectId: 'p-1', importId, revertedAt: '2026-07-19T12:00:00.000Z',
  });

  assert.deepEqual(revertido.proyectos.find((item) => item.id === 'p-1'), original.proyectos.find((item) => item.id === 'p-1'));
  assert.deepEqual(revertido.proyectos.find((item) => item.id === 'p-2'), original.proyectos.find((item) => item.id === 'p-2'));
  assert.deepEqual(revertido.macros.filter((item) => item.proyectoId === 'p-1'), original.macros);
  assert.deepEqual(revertido.micros.filter((item) => item.proyectoId === 'p-1'), original.micros);
  assert.match(revertido.bitacora.at(-1).texto, /revirtió la importación/);
  assert.throws(() => revertirImportacionCronograma(revertido, { projectId: 'p-1', importId }), /última importación/);
});

test('al importar guarda las fases que la persona eligió a mano', () => {
  const corregido = plan();
  corregido.activities[1] = { ...corregido.activities[1], phase: 'Cierre y conformidad', phaseInferred: false, phaseManual: true };
  const next = aplicarImportacionCronograma(base(), {
    projectId: 'p-1', plan: corregido, mode: 'integrate', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  assert.deepEqual(next.fasesImportacion, [
    { clave: 'entrega final', nombre: 'Entrega final', fase: 'Cierre y conformidad', fecha: '2026-07-18' },
  ]);
});

test('propone los feriados nacionales del periodo, los registra y los retira al revertir', () => {
  const data = { ...base(), feriados: [{ fecha: '2026-07-28', nombre: 'Fiestas Patrias' }] };
  const propuesta = feriadosParaImportacion(data, {
    inicio: '2026-07-02', fin: '2026-08-01', feriadosExcel: ['2026-07-29', '2026-07-30'],
  });
  assert.deepEqual(propuesta.nuevos.map((item) => item.fecha), ['2026-07-23', '2026-07-29']);
  assert.equal(propuesta.yaRegistrados, 1);
  assert.deepEqual(propuesta.excelNoOficiales, ['2026-07-30']);

  const next = aplicarImportacionCronograma(data, {
    projectId: 'p-1', plan: plan(), mode: 'integrate', feriados: propuesta.nuevos, appliedAt: '2026-07-18T12:00:00.000Z',
  });
  assert.deepEqual(next.feriados.map((item) => item.fecha), ['2026-07-23', '2026-07-28', '2026-07-29']);
  assert.deepEqual(next.proyectos[0].cronogramaImportaciones[0].feriadosAgregados, ['2026-07-23', '2026-07-29']);
  assert.match(next.bitacora.at(-1).texto, /2 feriados nacionales/);

  const revertido = revertirImportacionCronograma(next, { projectId: 'p-1' });
  assert.deepEqual(revertido.feriados, [{ fecha: '2026-07-28', nombre: 'Fiestas Patrias' }]);
});
