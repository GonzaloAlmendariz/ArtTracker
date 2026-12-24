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
  assert.match(next.historialSistema[0].texto, /actualizó el cronograma/);
  assert.equal(next.historialSistema[0].importSource.importId, updated.importSource.importId);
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
  assert.match(next.historialSistema[0].texto, /reemplazó/);
});

test('al reemplazar, los entregables de lo que se fue quedan sueltos y se pueden cambiar', () => {
  const data = base();
  data.proyectos[0].entregables = [
    { id: 'e-macro', nombre: 'Informe', fecha: '2026-08-10', estado: 'pendiente', macroId: 'm-old' },
    { id: 'e-micro', nombre: 'Anexo', fecha: '2026-08-05', estado: 'pendiente', microId: 'mi-old' },
  ];
  const next = aplicarImportacionCronograma(data, {
    projectId: 'p-1', plan: plan(), mode: 'replace', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  const sueltos = next.proyectos[0].entregables.filter((item) => item.id.startsWith('e-'));
  assert.deepEqual(sueltos.map((item) => [item.macroId ?? null, item.microId ?? null, item.fecha]),
    [[null, null, '2026-08-10'], [null, null, '2026-08-05']]);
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
  assert.equal(segunda.historialSistema.length, 1);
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
  assert.match(revertido.historialSistema.at(-1).texto, /revirtió la importación/);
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
  assert.match(next.historialSistema.at(-1).texto, /2 feriados nacionales/);

  const revertido = revertirImportacionCronograma(next, { projectId: 'p-1' });
  assert.deepEqual(revertido.feriados, [{ fecha: '2026-07-28', nombre: 'Fiestas Patrias' }]);
});

const planConSerie = (fechas = ['2026-09-11', '2026-09-18', '2026-09-25', '2026-10-02']) => ({
  ...plan(),
  activities: [{
    key: 'Cronograma:4', signature: 'informe|envio de reporte del trabajo de campo', row: 4,
    name: 'Envío de reporte del trabajo de campo', phase: 'Trabajo de campo', phaseInferred: false,
    start: fechas[0], end: fechas.at(-1), responsibleId: 'r-1',
    responsibleRaw: 'Pulso', responsibilityType: 'internal', product: null,
    dateEvidence: 'grid', dateConfidence: 0.96, externalGate: false,
    deliverableCandidate: true, include: true,
    serie: { fechas, semanal: true },
  }],
});

test('una serie entra como macro con una micro de un día y un entregable por entrega', () => {
  const datos = aplicarImportacionCronograma(base(), { projectId: 'p-1', plan: planConSerie(), mode: 'replace', appliedAt: '2026-09-30T12:00:00.000Z' });
  const macro = datos.macros.find((m) => m.nombre === 'Envío de reporte del trabajo de campo');
  assert.deepEqual([macro.inicio, macro.fin], ['2026-09-11', '2026-10-02']);
  const micros = datos.micros.filter((mi) => mi.macroId === macro.id);
  assert.deepEqual(micros.map((mi) => [mi.nombre, mi.fecha, mi.dias, mi.responsableId]), [
    ['Envío de reporte del trabajo de campo, semana 1', '2026-09-11', 1, 'r-1'],
    ['Envío de reporte del trabajo de campo, semana 2', '2026-09-18', 1, 'r-1'],
    ['Envío de reporte del trabajo de campo, semana 3', '2026-09-25', 1, 'r-1'],
    ['Envío de reporte del trabajo de campo, semana 4', '2026-10-02', 1, 'r-1'],
  ]);
  const entregables = datos.proyectos[0].entregables;
  assert.deepEqual(entregables.map((e) => [e.fecha, micros.find((mi) => mi.id === e.microId)?.fecha]), [
    ['2026-09-11', '2026-09-11'], ['2026-09-18', '2026-09-18'], ['2026-09-25', '2026-09-25'], ['2026-10-02', '2026-10-02'],
  ]);
  assert.ok(!entregables.some((e) => e.macroId === macro.id), 'la macro con micros no lleva entregable propio');
  assert.equal(datos.proyectos[0].cronogramaImportaciones[0].counts.microsDeSerie, 4);
});

test('reimportar una serie mueve la entrega que cambió de fecha sin duplicarla', () => {
  const primera = aplicarImportacionCronograma(base(), { projectId: 'p-1', plan: planConSerie(), mode: 'replace', appliedAt: '2026-09-30T12:00:00.000Z' });
  const segunda = aplicarImportacionCronograma(primera, {
    projectId: 'p-1', plan: { ...planConSerie(['2026-09-11', '2026-09-18', '2026-09-25', '2026-10-05']), version: '2026-10-01' },
    mode: 'integrate', appliedAt: '2026-10-01T12:00:00.000Z',
  });
  const macro = segunda.macros.find((m) => m.nombre === 'Envío de reporte del trabajo de campo');
  const micros = segunda.micros.filter((mi) => mi.macroId === macro.id);
  assert.equal(micros.length, 4);
  assert.equal(micros.at(-1).fecha, '2026-10-05');
  assert.equal(segunda.proyectos[0].entregables.length, 4);
  assert.equal(segunda.proyectos[0].entregables.find((e) => e.microId === micros.at(-1).id).fecha, '2026-10-05');
});

test('la importación no escribe en la bitácora: lo automático va al historial aparte', () => {
  const data = base();
  data.bitacora = [{ id: 'b-mia', proyectoId: 'p-1', tipo: 'avance', fecha: '2026-07-17', texto: 'Nota escrita a mano' }];
  const next = aplicarImportacionCronograma(data, { projectId: 'p-1', plan: plan(), mode: 'integrate', appliedAt: '2026-07-18T12:00:00.000Z' });
  assert.deepEqual(next.bitacora, data.bitacora);
  assert.equal(next.historialSistema.length, 1);
  // Una importación de antes de este cambio, con su entrada aún en la
  // bitácora, se revierte quitándola de ahí.
  const importId = next.proyectos[0].cronogramaFuenteActual;
  const antigua = { ...next, bitacora: [...next.bitacora, { ...next.historialSistema[0], id: 'b-vieja' }], historialSistema: [] };
  const revertido = revertirImportacionCronograma(antigua, { projectId: 'p-1', importId, revertedAt: '2026-07-19T12:00:00.000Z' });
  assert.deepEqual(revertido.bitacora.map((e) => e.id), ['b-mia']);
  assert.match(revertido.historialSistema.at(-1).texto, /revirtió/);
});

// L5: una fila corta dentro de otra entra como micro, y se reconoce al reimportar.
const planConFilaCorta = () => {
  const p = plan();
  p.activities.push({
    key: 'Cronograma:10', signature: 'trabajo de campo|supervision', row: 10,
    name: 'Supervisión en campo', phase: 'Trabajo de campo', phaseInferred: false,
    start: '2026-07-06', end: '2026-07-07', responsibleId: 'r-1',
    responsibleRaw: 'Pulso', responsibilityType: 'internal', product: 'Acta de supervisión',
    dateEvidence: 'grid', dateConfidence: 0.96, externalGate: false,
    deliverableCandidate: true, include: true, microDe: 'Cronograma:8',
  });
  return p;
};

test('una fila corta marcada como micro entra en la macro que la contiene, con su entregable', () => {
  const next = aplicarImportacionCronograma(base(), {
    projectId: 'p-1', plan: planConFilaCorta(), mode: 'integrate', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  assert.equal(next.macros.some((m) => m.nombre === 'Supervisión en campo'), false);
  const micro = next.micros.find((m) => m.nombre === 'Supervisión en campo');
  assert.equal(micro.macroId, 'm-old');
  assert.equal(micro.fecha, '2026-07-06');
  assert.equal(micro.dias, 2);
  const entregable = next.proyectos[0].entregables.find((e) => e.nombre?.includes('supervisión') || e.microId === micro.id);
  assert.equal(entregable.microId, micro.id);

  // Reimportar la misma fila no duplica la micro.
  const otra = aplicarImportacionCronograma(next, {
    projectId: 'p-1', plan: { ...planConFilaCorta(), version: 'v2' }, mode: 'integrate', appliedAt: '2026-07-19T12:00:00.000Z',
  });
  assert.equal(otra.micros.filter((m) => m.nombre === 'Supervisión en campo').length, 1);
  assert.equal(otra.micros.find((m) => m.nombre === 'Supervisión en campo').id, micro.id);
  assert.equal(otra.proyectos[0].entregables.filter((e) => e.microId === micro.id).length, 1);

  // Si en la tabla se desmarca, vuelve a ser macro con el mismo id y su entregable.
  const comoMacro = planConFilaCorta();
  comoMacro.activities[2].microDe = undefined;
  const macro = aplicarImportacionCronograma(otra, {
    projectId: 'p-1', plan: { ...comoMacro, version: 'v3' }, mode: 'integrate', appliedAt: '2026-07-20T12:00:00.000Z',
  });
  assert.equal(macro.micros.some((m) => m.id === micro.id), false);
  const vuelta = macro.macros.find((m) => m.id === micro.id);
  assert.equal(vuelta.inicio, '2026-07-06');
  assert.equal(vuelta.macroId, undefined);
  assert.equal(macro.proyectos[0].entregables.filter((e) => e.macroId === micro.id).length, 1);
});

test('L5: marcar «Entra como micro» al reimportar la convierte aunque nada más cambie', () => {
  const comoMacro = planConFilaCorta();
  comoMacro.activities[2].microDe = undefined;
  const primero = aplicarImportacionCronograma(base(), {
    projectId: 'p-1', plan: comoMacro, mode: 'integrate', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  assert.ok(primero.macros.some((m) => m.nombre === 'Supervisión en campo'));
  const segundo = aplicarImportacionCronograma(primero, {
    projectId: 'p-1', plan: planConFilaCorta(), mode: 'integrate', appliedAt: '2026-07-19T12:00:00.000Z',
  });
  assert.equal(segundo.macros.some((m) => m.nombre === 'Supervisión en campo'), false);
  assert.equal(segundo.micros.find((m) => m.nombre === 'Supervisión en campo')?.macroId, 'm-old');
});

test('L5: el plan de reimportación reconoce la fila que entró como micro', async () => {
  const { planReimportacion, aplicarReimportacion } = await import('./operaciones/reimportar.js');
  const datos = aplicarImportacionCronograma(base(), {
    projectId: 'p-1', plan: planConFilaCorta(), mode: 'integrate', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  const plan = planReimportacion(datos, 'p-1', planConFilaCorta(), { hoy: '2026-07-19' });
  assert.equal(plan.totales.nuevas, 0);
  assert.equal(plan.totales.desaparecidas, 0);
  const otra = aplicarReimportacion(datos, { proyectoId: 'p-1', plan: { ...planConFilaCorta(), version: 'v2' }, hoy: '2026-07-19' });
  assert.equal(otra.datos.micros.filter((m) => m.nombre === 'Supervisión en campo').length, 1);
});

test('L5: una micro importada que vuelve como macro conserva quién depende de ella', () => {
  const datos = aplicarImportacionCronograma(base(), {
    projectId: 'p-1', plan: planConFilaCorta(), mode: 'integrate', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  const micro = datos.micros.find((m) => m.nombre === 'Supervisión en campo');
  const conSucesora = { ...datos, macros: [...datos.macros, { id: 'm-suc', proyectoId: 'p-1', etapaId: datos.macros[0].etapaId, nombre: 'Sucesora', inicio: '2026-07-20', fin: '2026-07-24', estado: 'pendiente', predecesoraClave: `micro:${micro.id}` }] };
  const comoMacro = planConFilaCorta();
  comoMacro.activities[2].microDe = undefined;
  const otra = aplicarImportacionCronograma(conSucesora, {
    projectId: 'p-1', plan: { ...comoMacro, version: 'v2' }, mode: 'integrate', appliedAt: '2026-07-19T12:00:00.000Z',
  });
  assert.equal(otra.macros.find((m) => m.id === 'm-suc').predecesoraClave, `macro:${micro.id}`);
});

test('L5: una fila que entró como micro y ya no viene en el archivo se puede cerrar como «ya no aplica»', async () => {
  const { planReimportacion, aplicarReimportacion } = await import('./operaciones/reimportar.js');
  const datos = aplicarImportacionCronograma(base(), {
    projectId: 'p-1', plan: planConFilaCorta(), mode: 'integrate', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  const micro = datos.micros.find((m) => m.nombre === 'Supervisión en campo');
  // Sin entregables pendientes en esa micro, para que pueda cerrarse.
  const limpio = { ...datos, proyectos: datos.proyectos.map((p) => ({ ...p, entregables: p.entregables.filter((e) => e.microId !== micro.id) })) };
  const sinFila = plan();
  const p = planReimportacion(limpio, 'p-1', { ...sinFila, version: 'v2' }, { hoy: '2026-07-19' });
  assert.deepEqual(p.desaparecidas.map((x) => [x.id, x.tipo]), [[micro.id, 'micro']]);
  const r = aplicarReimportacion(limpio, { proyectoId: 'p-1', plan: { ...sinFila, version: 'v2' }, desaparecidas: 'no_aplica', hoy: '2026-07-19' });
  assert.deepEqual(r.cerradas, [micro.id]);
});

test('L5 ordenar: una fila elegida como micro a mano y una macro agregada al importar', async () => {
  const { agregarMacroNueva, moverFila, conFechasDeMacrosOrdenadas } = await import('./schedule-import.js');
  let filas = plan().activities;
  // «Entrega final» (fuera del rango de «Aplicación de encuestas») a mano dentro de una macro nueva.
  filas = agregarMacroNueva(filas, { name: 'Cierre', phase: 'Análisis e informes' });
  const nueva = filas.at(-1).key;
  filas = moverFila(filas, 'Cronograma:9', nueva);
  const next = aplicarImportacionCronograma(base(), {
    projectId: 'p-1', plan: { ...plan(), activities: conFechasDeMacrosOrdenadas(filas) }, mode: 'integrate', updateDeadline: true, appliedAt: '2026-07-18T12:00:00.000Z',
  });
  const cierre = next.macros.find((m) => m.nombre === 'Cierre');
  assert.ok(cierre);
  assert.deepEqual([cierre.inicio, cierre.fin], ['2026-08-03', '2026-08-03'], 'contiene a su micro');
  // Los límites del proyecto y la fase usan la fecha ya ajustada al día hábil.
  assert.equal(next.proyectos[0].deadline, '2026-08-03');
  assert.equal(next.proyectos[0].etapas.find((e) => e.id === cierre.etapaId).fin, '2026-08-03');
  assert.equal(cierre.importSource, undefined, 'queda como creada a mano');
  const micro = next.micros.find((m) => m.nombre === 'Entrega final');
  assert.equal(micro.macroId, cierre.id);
  // El 1 de agosto de 2026 es sábado: la micro empieza el primer día hábil.
  assert.equal(micro.fecha, '2026-08-03');
  assert.equal(micro.dias, 1);
  assert.equal(next.macros.some((m) => m.nombre === 'Entrega final'), false);
});

test('revertir no borra lo que se registró después en el proyecto', () => {
  const original = base();
  original.proyectos[0].entregables = [{ id: 'd-1', nombre: 'Informe', fecha: '2026-07-10', estado: 'pendiente', macroId: 'm-old' }];
  const importado = aplicarImportacionCronograma(original, {
    projectId: 'p-1', plan: plan(), mode: 'replace', appliedAt: '2026-07-18T12:00:00.000Z',
  });
  const p = importado.proyectos[0];
  const rondas = [{ n: 1, enviadoEn: '2026-07-19T15:00:00.000Z' }];
  const despues = { ...importado, proyectos: [{
    ...p,
    insumos: [{ id: 'i-1', nombre: 'Base', estado: 'recibido' }],
    entregables: [...p.entregables.map((e) => (e.id === 'd-1' ? { ...e, estado: 'en_revision', rondas } : e)), { id: 'd-9', nombre: 'Agregado a mano', fecha: '2026-08-01', estado: 'pendiente' }],
  }] };
  const revertido = revertirImportacionCronograma(despues, { projectId: 'p-1' }).proyectos[0];
  assert.deepEqual(revertido.insumos, [{ id: 'i-1', nombre: 'Base', estado: 'recibido' }]);
  assert.deepEqual(revertido.entregables, [
    { id: 'd-1', nombre: 'Informe', fecha: '2026-07-10', estado: 'en_revision', macroId: 'm-old', rondas },
    { id: 'd-9', nombre: 'Agregado a mano', fecha: '2026-08-01', estado: 'pendiente' },
  ]);
  assert.equal(revertido.deadline, '2026-07-31');
});
