import test from 'node:test';
import assert from 'node:assert/strict';
import { analizarLibroCronograma, compararCronogramaImportado, decodificarEntidades, recordarFasesElegidas, serieDeMarcas } from './schedule-import.js';

const dailyWorkbook = () => ({
  fileName: 'Cronograma_CONTABILIDAD_12_05_26RV.xlsx',
  defaultYear: 2026,
  sheets: [{
    sheet: 'Cronograma del estudio',
    data: [
      ['Cronograma del estudio'],
      [],
      ['Actualizado al 12/05/2026'],
      [null, null, 'MAYO', null, null, 'JUNIO'],
      [null, null, 'Semana 1'],
      [null, null, 'V', 'S', 'D', 'L', 'M'],
      ['Actividades', 'Responsables', 29, 30, 31, 1, 2],
      ['Aprobación de instrumentos', 'DAA - Carrera', 'X', 'X'],
      ['Trabajo de campo cuantitativo', 'Pulso', null, null, null, 'X', 'X'],
      ['Procesamiento de la información', 'Pulso', null, null, null, null, 'X'],
      ['* El procesamiento requiere un mínimo de cinco semanas.'],
    ],
  }],
});

test('interpreta una grilla diaria Pulso, el cambio de mes y sus compuertas externas', () => {
  const plan = analizarLibroCronograma(dailyWorkbook());
  assert.equal(plan.format, 'daily-grid');
  assert.equal(plan.activities.length, 3);
  assert.equal(plan.activities[0].start, '2026-05-29');
  assert.equal(plan.activities[0].end, '2026-05-30');
  assert.equal(plan.activities[0].externalGate, true);
  assert.equal(plan.activities[1].start, '2026-06-01');
  assert.equal(plan.activities[1].phase, 'Trabajo de campo');
  assert.equal(plan.activities[2].phase, 'Procesamiento y sistematización');
  assert.equal(plan.notes.length, 1);
  assert.equal(plan.version, '2026-05-12');
});

test('preserva fases explícitas, producto esperado y fila de procedencia', () => {
  const plan = analizarLibroCronograma({
    fileName: 'Cronograma AGENCIA.xlsx',
    defaultYear: 2026,
    sheets: [{
      sheet: 'Hoja1',
      data: [
        ['Cronograma preliminar AGENCIA 2026'],
        ['FASES Y SUBACTIVIDADES', null, null, 'S1 · 4–10 may'],
        ['Subactividad', 'Responsable', 'Producto / Resultado esperado', 'L\n4 may', 'M\n5', 'M\n6'],
        ['I. PLANIFICACIÓN Y VALIDACIÓN'],
        ['1.1 Recepción de instrumento', 'AGENCIA', 'Instrumento recibido', 'X'],
        ['1.2 Revisión técnica', 'Jefe de equipo', 'Reporte de observaciones', null, 'X', 'X'],
      ],
    }],
  });
  assert.equal(plan.phases.length, 1);
  assert.equal(plan.phases[0].name, 'Planificación y validación');
  assert.equal(plan.activities[1].product, 'Reporte de observaciones');
  assert.equal(plan.activities[1].key, 'Hoja1:6');
  assert.equal(plan.activities[1].dateEvidence, 'grid');
});

test('interpreta un cronograma estructurado con WBS y excluye su hoja auxiliar', () => {
  const plan = analizarLibroCronograma({
    fileName: '[MC-FCI] Cronograma de trabajo 2026 FCI 20260418.xlsx',
    defaultYear: 2026,
    sheets: [{
      sheet: 'Cronograma',
      data: [
        ['Mejora Continua - FCI - Cronograma de trabajo 2026'],
        [null, 'N°', 'ACTIVIDAD', 'RESPONSABLE', 'FECHA DE INICIO', 'FECHA DE ENTREGA', 'ESTADO'],
        [null, 0, 'Planificación', null, null, null, 0],
        [null, '0.1', 'Coordinaciones previas', 'Daa/FCI', new Date('2026-02-16T00:00:00Z'), new Date('2026-03-15T00:00:00Z'), 29],
        [null, '0.2', 'Presentación de propuesta técnico-económica', 'Pulso', new Date('2026-03-27T00:00:00Z'), new Date('2026-04-01T00:00:00Z'), 4],
        [null, 1, 'Estudios de opinión'],
        [null, '1.1', 'EGRESADOS'],
        [null, null, 'EGR - campo de aplicación', 'Pulso', new Date('2026-05-01T00:00:00Z'), new Date('2026-05-31T00:00:00Z'), 31],
        [null, 2, 'Fase declarada sin programación'],
      ],
    }, {
      sheet: 'Detalle de recojo de opinión',
      data: [
        ['Constituyente', 'Actividad', null, 'Convocatoria'],
        ['Egresados', 'Encuesta telefónica', 'Descripción', 'FCI'],
      ],
    }],
  });
  assert.equal(plan.format, 'structured');
  assert.equal(plan.activities.length, 3);
  assert.equal(plan.activities[2].group, 'EGRESADOS');
  assert.equal(plan.activities[2].phase, 'Estudios de opinión');
  assert.equal(plan.activities[0].dateConfidence, 0.99);
  assert.match(plan.warnings.join(' '), /hoja auxiliar/);
  assert.match(plan.warnings.join(' '), /fase declarada no tiene macros ni micros con fechas/);
});

test('compara versiones sin duplicar actividades ya importadas', () => {
  const plan = analizarLibroCronograma(dailyWorkbook());
  const first = plan.activities[0];
  const data = {
    macros: [{
      id: 'm-1', proyectoId: 'p-1', nombre: first.name,
      inicio: first.start, fin: '2026-05-31', responsableId: null,
      importSource: { signature: first.signature },
    }, {
      id: 'm-local', proyectoId: 'p-1', nombre: 'Actividad local',
      inicio: '2026-06-03', fin: '2026-06-04', responsableId: null,
    }],
  };
  const comparison = compararCronogramaImportado(data, 'p-1', plan);
  assert.equal(comparison.changedCount, 1);
  assert.equal(comparison.newCount, 2);
  assert.equal(comparison.retainedCount, 1);
  assert.equal(comparison.items[0].existingId, 'm-1');
  assert.deepEqual(comparison.items[0].changes, ['end']);
});

test('rechaza hojas que no contienen un cronograma utilizable', () => {
  assert.throws(() => analizarLibroCronograma({
    fileName: 'matriz.xlsx',
    sheets: [{ sheet: 'Matriz', data: [['Constituyente', 'Actividad', 'Convocatoria'], ['Egresados', 'Encuesta', 'FCI']] }],
  }), /No se encontró una hoja/);
});

test('fragmentoOriginal devuelve la palabra clave tal como se escribió en el libro', async () => {
  const { fragmentoOriginal } = await import('./schedule-import.js');
  assert.equal(fragmentoOriginal('Revisión del instrumento y levantamiento en Kobo', 'levantamiento'), 'levantamiento');
  assert.equal(fragmentoOriginal('Aprobación de la propuesta técnica', 'aprobacion de la propuesta'), 'Aprobación de la propuesta');
  assert.equal(fragmentoOriginal('ENVÍO DE BASES', 'no esta'), 'no esta');
});

test('lee los días bajo el encabezado, los meses combinados y el salto de mes sin nombre nuevo', () => {
  const plan = analizarLibroCronograma({
    fileName: 'Juventud Activa 2026_15_07_Cronograma.xlsx',
    defaultYear: 2025,
    sheets: [{
      sheet: 'Cronograma',
      data: [
        ['Actualizado al 15/09/26', null, 'CRONOGRAMA DE EJECUCIÓN'],
        [null, null, 'SEPTIEMBRE', null, null, 'OCTUBRE'],
        [null, null, 'SEMANA 0', null, null, null, 'SEMANA 1'],
        ['Actividades', 'Responsables', 'L', 'M', 'Mi', 'J', 'V', 'S'],
        [null, null, 29, 30, 1, 2, 30, 1],
        ['Revisión final del cuestionario', 'Equipo investigador', null, 'X', 'X'],
        ['Digitación de las encuestas', 'PULSO UNIV-L', null, null, null, null, 'X'],
        ['Entrega de base anonimizada', 'PULSO UNIV-L', null, null, null, null, null, 'x'],
      ],
    }],
  });
  assert.equal(plan.unresolved.length, 0);
  assert.deepEqual(plan.activities.map((item) => [item.start, item.end]), [
    ['2026-09-30', '2026-10-01'],
    ['2026-10-30', '2026-10-30'],
    ['2026-11-01', '2026-11-01'],
  ]);
  assert.equal(plan.activities[1].phase, 'Procesamiento y sistematización');
  assert.ok(!plan.warnings.some((warning) => /año|mes inicial/.test(warning)));
});

const sinPistaWorkbook = () => ({
  fileName: 'Cronograma 2026.xlsx',
  defaultYear: 2026,
  sheets: [{
    sheet: 'Cronograma',
    data: [
      [null, null, 'MAYO'],
      ['Actividades', 'Responsables', 4, 5, 6, 7, 8, 11],
      ['Revisión del cuestionario', 'Pulso', 'X'],
      ['Ajustes varios', 'Pulso', null, 'X'],
      ['Aplicación de encuestas', 'Pulso', null, null, 'X', 'X'],
      ['Fotos del equipo', 'Pulso', null, null, null, null, 'X'],
      ['Limpieza de la base', 'Pulso', null, null, null, null, null, 'X'],
    ],
  }],
});

test('una actividad sin pista toma la fase de sus vecinas más cercanas en el tiempo', () => {
  const plan = analizarLibroCronograma(sinPistaWorkbook());
  const [, ajustes, , fotos] = plan.activities;
  assert.equal(ajustes.phase, 'Diseño y validación');
  assert.equal(ajustes.phaseSource, 'vecinas');
  assert.equal(ajustes.phaseNeighbor, 'Revisión del cuestionario');
  // Campo empieza el 6 y limpieza el 11: el 8 está más cerca de campo.
  assert.equal(fotos.phase, 'Trabajo de campo');
  assert.equal(fotos.phaseInferred, true);
});

test('recuerda la fase que la persona eligió y la reutiliza en la siguiente importación', () => {
  const primera = analizarLibroCronograma(sinPistaWorkbook());
  const corregidas = primera.activities.map((item) => item.name === 'Fotos del equipo'
    ? { ...item, phase: 'Cierre y conformidad', phaseInferred: false, phaseManual: true }
    : item);
  const recordadas = recordarFasesElegidas([], corregidas, '2026-09-29');
  assert.deepEqual(recordadas, [{ clave: 'fotos del equipo', nombre: 'Fotos del equipo', fase: 'Cierre y conformidad', fecha: '2026-09-29' }]);

  const segunda = analizarLibroCronograma({ ...sinPistaWorkbook(), fasesAprendidas: recordadas });
  const fotos = segunda.activities.find((item) => item.name === 'Fotos del equipo');
  assert.equal(fotos.phase, 'Cierre y conformidad');
  assert.equal(fotos.phaseSource, 'aprendida');
  assert.equal(fotos.phaseInferred, false);
  // Solo se recuerda lo que la persona cambió a mano.
  assert.equal(recordarFasesElegidas(recordadas, [{ ...corregidas[0], phaseManual: false }], '2026-09-30'), recordadas);
});

test('no confunde con el encabezado una actividad que empieza con «Actividades» y reconoce al cliente como externo', () => {
  const plan = analizarLibroCronograma({
    fileName: 'Cronograma_Estudio Sociales_03_09.xlsx',
    defaultYear: 2025,
    sheets: [{
      sheet: 'Cronograma',
      data: [
        ['Actualizado al 03/09/2026', null, 'Setiembre'],
        ['Actividades', 'Responsables', 1, 2, 3],
        ['Actividades pre campo: envío de correos a los docentes', 'Pulso', 'X'],
        ['Envío de instrumento final por parte del cliente', 'Cliente', null, 'X'],
        ['Ejecución de encuestas', 'Pulso', null, null, 'X'],
      ],
    }],
  });
  assert.deepEqual(plan.activities.map((item) => item.row), [3, 4, 5]);
  assert.equal(plan.activities[0].phase, 'Trabajo de campo');
  assert.equal(plan.activities[1].responsibilityType, 'external');
  assert.equal(plan.activities[1].externalGate, true);
  assert.equal(plan.activities[2].phase, 'Trabajo de campo');
  assert.equal(plan.activities[2].phaseSource, 'palabra');
  assert.ok(!plan.warnings.some((warning) => /año/.test(warning)));
});

// Grilla de lunes a viernes (el fin de semana no tiene columna), del 7 set al 2 oct.
const DIAS_SERIE = [7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 28, 29, 30, 1, 2];
const filaSerie = (nombre, marcas) => [nombre, 'Pulso', ...DIAS_SERIE.map((_, i) => (marcas.includes(i) ? 'X' : null))];
const libroConSerie = () => ({
  fileName: 'Cronograma UNIV-L 2026.xlsx',
  defaultYear: 2026,
  sheets: [{
    sheet: 'Cronograma',
    data: [
      [null, null, 'SETIEMBRE', ...Array(17).fill(null), 'OCTUBRE'],
      ['Actividades', 'Responsables', ...DIAS_SERIE],
      filaSerie('Trabajo de campo en aulas', [5, 6, 7, 8, 9, 10, 11, 12, 13, 14]),
      filaSerie('Envío de reporte del trabajo de campo', [4, 9, 14, 19]),
      filaSerie('Reunión de coordinación', [5, 6, 10, 11]),
    ],
  }],
});

test('una fila con una marca cada semana es una serie de entregas; las marcas seguidas no', () => {
  const plan = analizarLibroCronograma(libroConSerie());
  const [campo, reporte, reunion] = plan.activities;
  assert.deepEqual(reporte.serie, { fechas: ['2026-09-11', '2026-09-18', '2026-09-25', '2026-10-02'], semanal: true });
  assert.deepEqual([reporte.start, reporte.end], ['2026-09-11', '2026-10-02']);
  assert.equal(campo.serie, undefined, 'lunes a viernes seguidos, con el fin de semana en medio, no es una serie');
  assert.equal(reunion.serie, undefined, 'dos días seguidos cada semana no es una serie');
  assert.equal(plan.stats.series, 1);
});

test('una serie pide al menos tres entregas separadas por una a dos semanas', () => {
  assert.equal(serieDeMarcas(['2026-09-11', '2026-09-18']), null, 'dos marcas pueden ser inicio y fin');
  assert.deepEqual(serieDeMarcas(['2026-10-19', '2026-10-26', '2026-11-02', '2026-11-11'])?.semanal, true, 'un miércoles tras dos lunes sigue siendo semanal');
  assert.deepEqual(serieDeMarcas(['2026-09-04', '2026-09-18', '2026-10-02'])?.semanal, false, 'cada dos semanas');
  assert.equal(serieDeMarcas(['2026-09-01', '2026-09-04', '2026-09-18']), null, 'un hueco de tres días no es regular');
  assert.equal(serieDeMarcas(['2026-09-01', '2026-10-01', '2026-11-02']), null, 'una vez al mes queda fuera');
});

test('los textos con tildes escritas como referencias se leen con su letra', () => {
  assert.equal(decodificarEntidades('Env&#237;o de reporte, a&#xF1;o &amp; fase'), 'Envío de reporte, año & fase');
  assert.equal(decodificarEntidades('Costo &x; sin cambio'), 'Costo &x; sin cambio');
  const libro = libroConSerie();
  libro.sheets[0].data[3][0] = 'Env&#237;o de reporte del trabajo de campo';
  libro.sheets[0].data[4][0] = 'Reuni&#243;n de coordinaci&#243;n';
  const plan = analizarLibroCronograma(libro);
  assert.deepEqual(plan.activities.map((a) => a.name), ['Trabajo de campo en aulas', 'Envío de reporte del trabajo de campo', 'Reunión de coordinación']);
  assert.equal(plan.activities[1].serie?.fechas.length, 4, 'la serie se sigue reconociendo');
});

test('L5: sugiere micro para una fila de 1 o 2 días hábiles dentro de una fila anterior', async () => {
  const { sugerirMicros, padreDeMicro } = await import('./schedule-import.js');
  const filas = sugerirMicros([
    { key: 'a', start: '2026-07-01', end: '2026-07-20' },
    { key: 'b', start: '2026-07-06', end: '2026-07-07' },
    { key: 'c', start: '2026-07-06', end: '2026-07-09' },
    { key: 'd', start: '2026-07-25', end: '2026-07-25' },
  ]);
  assert.equal(filas[1].microDe, 'a');
  assert.equal(filas[2].microDe, undefined);
  assert.equal(filas[3].microDe, undefined);
  assert.equal(padreDeMicro(filas, filas[1])?.key, 'a');
  // Si se excluye la fila que la contiene, ya no hay a dónde entrar.
  const sinPadre = filas.map((f) => (f.key === 'a' ? { ...f, include: false } : f));
  assert.equal(padreDeMicro(sinPadre, sinPadre[1]), null);
});

test('L5 ordenar: macros con sus micros, mover filas y agregar una macro', async () => {
  const { ordenDeMacros, moverFila, agregarMacroNueva, quitarMacroNueva, conFechasDeMacrosOrdenadas, puedeSerMicro } = await import('./schedule-import.js');
  let filas = [
    { key: 'a', name: 'Campo', phase: 'Campo', start: '2026-07-01', end: '2026-07-20' },
    { key: 'b', name: 'Supervisión', phase: 'Campo', start: '2026-07-06', end: '2026-07-07', microDe: 'a' },
    { key: 'c', name: 'Informe', phase: 'Informe', start: '2026-07-22', end: '2026-07-23' },
    { key: 'd', name: 'Fuera', phase: 'Campo', start: '2026-08-03', end: '2026-08-05', include: false },
  ];
  assert.deepEqual(ordenDeMacros(filas).map((g) => [g.macro.key, g.micros.map((m) => m.key)]), [['a', ['b']], ['c', []]]);

  // Una fila con micros no entra en otra; una macro sola sí, y queda elegida a mano.
  assert.equal(puedeSerMicro(filas, 'a'), false);
  assert.equal(moverFila(filas, 'a', 'c'), filas);
  filas = moverFila(filas, 'c', 'a');
  assert.deepEqual(ordenDeMacros(filas).map((g) => [g.macro.key, g.micros.map((m) => m.key)]), [['a', ['b', 'c']]]);
  assert.equal(filas[2].microManual, true);
  // No se mete en una micro ni en una fila excluida.
  assert.equal(moverFila(filas, 'b', 'c'), filas);
  assert.equal(moverFila(filas, 'b', 'd'), filas);
  // La macro que recibe una micro a mano se estira para contenerla.
  assert.deepEqual(conFechasDeMacrosOrdenadas(filas).filter((f) => f.key === 'a').map((f) => [f.start, f.end]), [['2026-07-01', '2026-07-23']]);

  // Una macro agregada sin micros no se importa; con micros toma su rango.
  filas = agregarMacroNueva(filas, { name: '  Cierre   del estudio ', phase: 'Informe' });
  const nueva = filas.at(-1);
  assert.equal(nueva.name, 'Cierre del estudio');
  assert.equal(nueva.nueva, true);
  assert.equal(agregarMacroNueva(filas, { name: ' ', phase: 'Informe' }), filas);
  assert.equal(conFechasDeMacrosOrdenadas(filas).at(-1).include, false);
  filas = moverFila(filas, 'c', nueva.key);
  assert.deepEqual(ordenDeMacros(filas).map((g) => [g.macro.key, g.micros.map((m) => m.key)]), [['a', ['b']], [nueva.key, ['c']]]);
  const conFechas = conFechasDeMacrosOrdenadas(filas);
  assert.deepEqual([conFechas.at(-1).start, conFechas.at(-1).end, conFechas.at(-1).include], ['2026-07-22', '2026-07-23', true]);
  // Con micros no se quita; vacía sí.
  assert.equal(quitarMacroNueva(filas, nueva.key), filas);
  filas = moverFila(filas, 'c', null);
  assert.equal(filas[2].microDe, null);
  assert.equal(quitarMacroNueva(filas, nueva.key).some((f) => f.key === nueva.key), false);
  // Una serie no entra como micro: se vuelve micros propias.
  assert.equal(puedeSerMicro([{ key: 's', serie: { fechas: [] } }], 's'), false);
});

test('L5 ordenar: estirar una macro no cambia las micros que se ven en pantalla, y una sugerencia vieja no bloquea', async () => {
  const { conFechasDeMacrosOrdenadas, moverFila, padreDeMicro, ordenDeMacros } = await import('./schedule-import.js');
  let filas = [
    { key: 'A', start: '2026-07-01', end: '2026-07-31' },
    { key: 'B', start: '2026-07-06', end: '2026-07-10' },
    { key: 'C', start: '2026-07-20', end: '2026-07-20', microDe: 'A' },
    { key: 'D', start: '2026-08-03', end: '2026-08-03' },
  ];
  filas = moverFila(filas, 'D', 'B');
  const fijas = conFechasDeMacrosOrdenadas(filas);
  assert.equal(fijas.find((f) => f.key === 'B').end, '2026-08-03');
  assert.equal(padreDeMicro(fijas, fijas.find((f) => f.key === 'C'))?.key, 'A');

  // Se excluye la macro de una micro sugerida: la fila vuelve a ser macro y puede recibir micros.
  let otra = [
    { key: 'A', start: '2026-07-01', end: '2026-07-31', include: false },
    { key: 'C', start: '2026-07-20', end: '2026-07-21', microDe: 'A' },
    { key: 'E', start: '2026-07-22', end: '2026-07-22' },
  ];
  otra = moverFila(otra, 'E', 'C');
  assert.deepEqual(ordenDeMacros(otra).map((g) => [g.macro.key, g.micros.map((m) => m.key)]), [['C', ['E']]]);
  const conFechas = conFechasDeMacrosOrdenadas(otra);
  assert.equal(conFechas.find((f) => f.key === 'C').microDe, null);
  assert.equal(padreDeMicro(conFechas, conFechas.find((f) => f.key === 'E'))?.key, 'C');

  // Una micro a mano en sábado empieza el lunes.
  const sabado = conFechasDeMacrosOrdenadas(moverFila([{ key: 'A', start: '2026-07-01', end: '2026-07-31' }, { key: 'S', start: '2026-08-01', end: '2026-08-01' }], 'S', 'A'));
  assert.deepEqual([sabado[1].start, sabado[1].end, sabado[0].end], ['2026-08-03', '2026-08-03', '2026-08-03']);
});

test('L5 ordenar: una fila de más de 4 días hábiles no entra como micro', async () => {
  const { moverFila, puedeSerMicro, padreDeMicro } = await import('./schedule-import.js');
  const filas = [
    { key: 'A', start: '2026-07-01', end: '2026-07-31' },
    { key: 'L', start: '2026-07-06', end: '2026-07-17' },
    { key: 'C', start: '2026-07-06', end: '2026-07-09' },
  ];
  assert.equal(puedeSerMicro(filas, 'L'), false);
  assert.equal(moverFila(filas, 'L', 'A'), filas);
  assert.equal(puedeSerMicro(filas, 'C'), true);
  // Si después se alarga en la revisión, vuelve a ser macro.
  const alargada = moverFila(filas, 'C', 'A').map((f) => (f.key === 'C' ? { ...f, end: '2026-07-20' } : f));
  assert.equal(padreDeMicro(alargada, alargada[2]), null);
});

test('L5 ordenar: al reimportar, una fila cuya macro ya tiene micros propias sigue como macro', async () => {
  const { filasQueSiguenComoMacro, moverFila, puedeSerMicro, sinMicrosBloqueadas } = await import('./schedule-import.js');
  const data = {
    macros: [
      { id: 'm1', proyectoId: 'p', nombre: 'Campo', inicio: '2026-07-01', fin: '2026-07-31' },
      { id: 'm2', proyectoId: 'p', nombre: 'Supervisión', inicio: '2026-07-06', fin: '2026-07-08' },
      { id: 'm3', proyectoId: 'p', nombre: 'Reunión', inicio: '2026-07-13', fin: '2026-07-13' },
    ],
    micros: [{ id: 'local', proyectoId: 'p', macroId: 'm2', fecha: '2026-07-06', dias: 1 }],
    tareasFijas: [{ id: 't', macroId: 'm3' }],
  };
  const plan = { activities: [
    { key: 'a', name: 'Campo', signature: 'x|campo', start: '2026-07-01', end: '2026-07-31' },
    { key: 'b', name: 'Supervisión', signature: 'x|sup', start: '2026-07-06', end: '2026-07-08', microDe: 'a' },
    { key: 'c', name: 'Reunión', signature: 'x|reu', start: '2026-07-13', end: '2026-07-13' },
  ] };
  const bloqueadas = filasQueSiguenComoMacro(data, 'p', plan);
  assert.deepEqual([...bloqueadas].sort(), ['b', 'c']);
  assert.equal(puedeSerMicro(plan.activities, 'c', bloqueadas), false);
  assert.equal(moverFila(plan.activities, 'c', 'a', bloqueadas), plan.activities);
  assert.equal(sinMicrosBloqueadas(plan.activities, bloqueadas)[1].microDe, null);
});

test('L5 ordenar: una micro importada cuya fila se excluye sigue contando como hija de su macro', async () => {
  const { filasQueSiguenComoMacro } = await import('./schedule-import.js');
  const data = {
    macros: [{ id: 'm2', proyectoId: 'p', nombre: 'Supervisión', inicio: '2026-07-06', fin: '2026-07-08', importSource: { signature: 'x|sup' } }],
    micros: [{ id: 'mi', proyectoId: 'p', macroId: 'm2', nombre: 'Acta', fecha: '2026-07-06', dias: 1, importSource: { key: 'k', signature: 'x|acta' } }],
  };
  const plan = { activities: [
    { key: 'b', name: 'Supervisión', signature: 'x|sup', start: '2026-07-06', end: '2026-07-08' },
    { key: 'k', name: 'Acta', signature: 'x|acta', start: '2026-07-06', end: '2026-07-06' },
  ] };
  assert.deepEqual([...filasQueSiguenComoMacro(data, 'p', plan)], []);
  const sinActa = { activities: plan.activities.map((a) => (a.key === 'k' ? { ...a, include: false } : a)) };
  assert.deepEqual([...filasQueSiguenComoMacro(data, 'p', sinActa)], ['b']);
});

test('L5 ordenar: si la macro sugerida pasa a ser micro, su micro sugerida vuelve a verse como macro', async () => {
  const { moverFila, ordenDeMacros, conFechasDeMacrosOrdenadas, padreDeMicro } = await import('./schedule-import.js');
  let filas = [
    { key: 'B', start: '2026-07-01', end: '2026-07-31' },
    { key: 'A', start: '2026-08-03', end: '2026-08-05' },
    { key: 'C', start: '2026-08-04', end: '2026-08-04', microDe: 'A', include: false },
  ];
  filas = moverFila(filas, 'A', 'B');
  filas = filas.map((f) => (f.key === 'C' ? { ...f, include: true } : f));
  const grupos = ordenDeMacros(filas);
  const visibles = grupos.flatMap((g) => [g.macro.key, ...g.micros.map((m) => m.key)]).sort();
  assert.deepEqual(visibles, ['A', 'B', 'C']);
  assert.deepEqual(grupos.find((g) => g.macro.key === 'B').micros.map((m) => m.key), ['A']);
  const fijas = conFechasDeMacrosOrdenadas(filas);
  assert.equal(padreDeMicro(fijas, fijas.find((f) => f.key === 'C')), null);
  assert.equal(padreDeMicro(fijas, fijas.find((f) => f.key === 'A'))?.key, 'B');
});

test('L38: el número de la fila dice qué va dentro de qué, aunque dure 3 o 4 días', async () => {
  const { sugerirMicros, padreDeMicro } = await import('./schedule-import.js');
  const fila = (wbs, start, end) => ({ key: wbs, wbs, name: `Fila ${wbs}`, start, end });
  const filas = sugerirMicros([
    fila('1', '2027-01-04', '2027-01-20'), fila('1.1', '2027-01-04', '2027-01-07'), fila('1.2', '2027-01-08', '2027-01-20'),
    fila('2', '2027-01-21', '2027-01-21'), fila('2.1', '2027-01-21', '2027-01-21'),
  ]);
  const dentro = (i) => padreDeMicro(filas, filas[i])?.key ?? null;
  // La de nueve días queda como macro: una micro toma hasta cuatro.
  assert.deepEqual([0, 1, 2, 3, 4].map(dentro), [null, '1', null, null, '2']);
});

test('L21: el nombre del Excel se une a la persona del equipo, y lo dudoso se pregunta', async () => {
  const { personaDelExcel } = await import('./schedule-import.js');
  const equipo = [{ id: 'c', nombre: 'Carla Prueba' }, { id: 'a', nombre: 'Ana' }, { id: 'b1', nombre: 'Bruno Uno' }, { id: 'b2', nombre: 'Bruno Dos' }];
  const quien = (dicho) => personaDelExcel(dicho, equipo)?.id ?? null;
  assert.deepEqual(['Carla', 'CARLA PRUEBA', 'Ana', 'Bruno Dos', 'Bruno', 'Coordinación de campo', 'Carla Otra', ''].map(quien), ['c', 'c', 'a', 'b2', null, null, null, null]);
});

test('las fechas escritas como texto y las que traen hora se leen en su día', () => {
  const libro = (inicio, fin) => analizarLibroCronograma({
    fileName: 'Cronograma.xlsx', defaultYear: 2026,
    sheets: [{ sheet: 'Plan', data: [
      ['N°', 'ACTIVIDAD', 'RESPONSABLE', 'FECHA DE INICIO', 'FECHA DE ENTREGA'],
      [1, 'Trabajo de campo', 'Pulso', inicio, fin],
    ] }],
  }).activities.map((a) => [a.start, a.end]);
  assert.deepEqual(libro('15/12/2026', '8/1/27'), [['2026-12-15', '2027-01-08']]);
  // 46371 es el 15 de diciembre de 2026; la parte decimal es la hora (6 p. m.).
  assert.deepEqual(libro(46371.75, 46374.25), [['2026-12-15', '2026-12-18']]);
});
