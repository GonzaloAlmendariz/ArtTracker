import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aceptarCambiosLineasBaseCronograma,
  analizarLineaBaseCronograma,
  capturarLineaBaseCronograma,
  claveCronograma,
  diasEntre,
} from './schedule-baseline.js';

const base = () => ({
  proyectos: [{
    id: 'p-1', nombre: 'Estudio', deadline: '2026-07-30',
    etapas: [{ id: 'e-1', nombre: 'Campo', inicio: '2026-07-01', fin: '2026-07-15' }],
  }],
  macros: [{
    id: 'ma-1', proyectoId: 'p-1', nombre: 'Levantamiento',
    inicio: '2026-07-02', fin: '2026-07-10', estado: 'en_curso',
  }],
  micros: [{
    id: 'mi-1', proyectoId: 'p-1', macroId: 'ma-1', nombre: 'Supervisión',
    fecha: '2026-07-03', dias: 2, estado: 'pendiente',
  }],
});

test('captura una línea base estable de etapas, macros y micros', () => {
  const data = base();
  const baseline = capturarLineaBaseCronograma(data, 'p-1', '2026-07-01T12:00:00.000Z');
  assert.equal(baseline.capturadaEn, '2026-07-01T12:00:00.000Z');
  assert.equal(baseline.items.length, 3);
  assert.equal(baseline.items.find((item) => item.id === 'mi-1').fin, '2026-07-06');
  assert.equal(baseline.fin, '2026-07-30');
  assert.equal(claveCronograma('p-1', 'macro', 'ma-1'), 'p-1:macro:ma-1');
});

test('mide atrasos, adelantos, altas y bajas contra la línea base', () => {
  const data = base();
  data.proyectos[0].cronogramaBaseline = capturarLineaBaseCronograma(data, 'p-1', '2026-07-01T12:00:00.000Z');
  data.proyectos[0].etapas[0].fin = '2026-07-18';
  data.macros[0].inicio = '2026-07-01';
  data.macros[0].fin = '2026-07-08';
  data.micros = [{
    id: 'mi-2', proyectoId: 'p-1', macroId: 'ma-1', nombre: 'Nueva revisión',
    fecha: '2026-07-09', dias: 1, estado: 'pendiente',
  }];

  const analysis = analizarLineaBaseCronograma(data, 'p-1');
  assert.equal(analysis.existe, true);
  // La micro agregada después es interna (manejo del equipo, dueño 1 oct):
  // no es un desvío del plan pactado.
  assert.equal(analysis.desviadas, 3);
  assert.equal(analysis.atrasadas, 1);
  assert.equal(analysis.adelantadas, 1);
  assert.equal(analysis.eliminadas, 1);
  assert.equal(analysis.nuevas, 0);
  assert.equal(analysis.maxAtraso, 3);
  assert.equal(diasEntre('2026-07-10', '2026-07-08'), -2);
  // Marcada como parte del cronograma oficial, sí cuenta como alta.
  data.micros[0].oficial = true;
  const conOficial = analizarLineaBaseCronograma(data, 'p-1');
  assert.equal(conOficial.desviadas, 4);
  assert.equal(conOficial.nuevas, 1);
});

test('aceptar las fechas actuales como nueva referencia elimina los avisos de variación', () => {
  const data = base();
  data.proyectos[0].cronogramaBaseline = capturarLineaBaseCronograma(data, 'p-1', '2026-07-01T12:00:00.000Z');
  data.proyectos[0].etapas[0].fin = '2026-07-18';
  data.macros[0].inicio = '2026-07-05';
  data.macros[0].fin = '2026-07-15';
  assert.equal(analizarLineaBaseCronograma(data, 'p-1').desviadas, 2);

  data.proyectos[0].cronogramaBaseline = capturarLineaBaseCronograma(data, 'p-1', '2026-07-20T12:00:00.000Z');
  const confirmada = analizarLineaBaseCronograma(data, 'p-1');
  assert.equal(confirmada.desviadas, 0);
  assert.equal(confirmada.atrasadas, 0);
  assert.equal(confirmada.adelantadas, 0);
  assert.ok(confirmada.items.every((item) => item.desviada === false));
});

test('acepta cambios de varios proyectos en una sola operación y preserva los demás', () => {
  const data = base();
  data.proyectos.push({
    id: 'p-2', nombre: 'Evaluación', deadline: '2026-08-15',
    etapas: [{ id: 'e-2', nombre: 'Análisis', inicio: '2026-08-01', fin: '2026-08-10' }],
  }, {
    id: 'p-3', nombre: 'Sin referencia', deadline: '2026-09-15', etapas: [],
  });
  data.macros.push({
    id: 'ma-2', proyectoId: 'p-2', nombre: 'Informe',
    inicio: '2026-08-02', fin: '2026-08-08', estado: 'pendiente',
  });
  data.proyectos[0].cronogramaBaseline = capturarLineaBaseCronograma(data, 'p-1', '2026-07-01T12:00:00.000Z');
  data.proyectos[1].cronogramaBaseline = capturarLineaBaseCronograma(data, 'p-2', '2026-07-01T12:00:00.000Z');
  const baselineP3 = data.proyectos[2].cronogramaBaseline;
  data.macros[0].fin = '2026-07-14';
  data.proyectos[1].etapas[0].fin = '2026-08-13';

  const next = aceptarCambiosLineasBaseCronograma(
    data,
    ['p-1', 'p-2', 'p-2', 'p-3'],
    '2026-07-20T12:00:00.000Z',
  );

  assert.notEqual(next, data);
  assert.equal(analizarLineaBaseCronograma(next, 'p-1').desviadas, 0);
  assert.equal(analizarLineaBaseCronograma(next, 'p-2').desviadas, 0);
  assert.equal(next.proyectos[0].cronogramaBaseline.capturadaEn, '2026-07-20T12:00:00.000Z');
  assert.equal(next.proyectos[1].cronogramaBaseline.capturadaEn, '2026-07-20T12:00:00.000Z');
  assert.equal(next.proyectos[2].cronogramaBaseline, baselineP3);
  assert.equal(data.proyectos[0].cronogramaBaseline.capturadaEn, '2026-07-01T12:00:00.000Z');
});

test('no reescribe referencias cuando la selección no contiene variaciones', () => {
  const data = base();
  data.proyectos[0].cronogramaBaseline = capturarLineaBaseCronograma(data, 'p-1', '2026-07-01T12:00:00.000Z');
  assert.equal(aceptarCambiosLineasBaseCronograma(data, ['p-1']), data);
});

test('un proyecto sin línea base reporta un estado neutro', () => {
  const analysis = analizarLineaBaseCronograma(base(), 'p-1');
  assert.equal(analysis.existe, false);
  assert.deepEqual(analysis.items, []);
  assert.equal(analysis.desviadas, 0);
});
