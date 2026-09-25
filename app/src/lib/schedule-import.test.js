import test from 'node:test';
import assert from 'node:assert/strict';
import { analizarLibroCronograma, compararCronogramaImportado } from './schedule-import.js';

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
    fileName: 'Cronograma ACNUR.xlsx',
    defaultYear: 2026,
    sheets: [{
      sheet: 'Hoja1',
      data: [
        ['Cronograma preliminar ACNUR 2026'],
        ['FASES Y SUBACTIVIDADES', null, null, 'S1 · 4–10 may'],
        ['Subactividad', 'Responsable', 'Producto / Resultado esperado', 'L\n4 may', 'M\n5', 'M\n6'],
        ['I. PLANIFICACIÓN Y VALIDACIÓN'],
        ['1.1 Recepción de instrumento', 'ACNUR', 'Instrumento recibido', 'X'],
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
