import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoDeSerie, fechasDeSerie, nombreDeEntrega, nombreDeSerie, seriesDeMicros } from './serie-entregas.js';
import { crearSerieDeEntregas } from './mutators.js';

test('las fechas de una serie repiten el día de la semana de la primera', () => {
  assert.deepEqual(fechasDeSerie({ desde: '2026-09-11', hasta: '2026-10-02' }), ['2026-09-11', '2026-09-18', '2026-09-25', '2026-10-02']);
  assert.deepEqual(fechasDeSerie({ desde: '2026-09-11', hasta: '2026-10-02', cadaSemanas: 2 }), ['2026-09-11', '2026-09-25']);
  assert.deepEqual(fechasDeSerie({ desde: '2026-09-11', hasta: '2026-09-10' }), []);
  assert.equal(fechasDeSerie({ desde: '2026-01-02', hasta: '2027-12-31' }).length, 26, 'tope de entregas');
  assert.equal(nombreDeEntrega(' Reporte de avance ', 2), 'Reporte de avance, semana 2');
});

const base = () => ({
  responsables: [{ id: 'r-1', nombre: 'Kamila', estado: 'activo' }],
  proyectos: [{ id: 'p1', nombre: 'Uno', estado: 'ejecucion', entregables: [] }],
  macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Trabajo de campo', inicio: '2026-09-07', fin: '2026-10-02', estado: 'en_curso' }],
  micros: [],
});

test('una serie crea en un solo cambio una micro de un día y un entregable por entrega', () => {
  const d = crearSerieDeEntregas({
    proyectoId: 'p1', macroId: 'm1', nombre: 'Reporte de avance', responsableIds: ['r-1'],
    fechas: ['2026-09-18', '2026-09-11', '2026-09-25', '2026-09-11'],
  })(base());
  assert.deepEqual(d.micros.map((mi) => [mi.nombre, mi.fecha, mi.dias, mi.macroId]), [
    ['Reporte de avance, semana 1', '2026-09-11', 1, 'm1'],
    ['Reporte de avance, semana 2', '2026-09-18', 1, 'm1'],
    ['Reporte de avance, semana 3', '2026-09-25', 1, 'm1'],
  ]);
  const entregables = d.proyectos[0].entregables;
  assert.deepEqual(entregables.map((e) => [e.nombre, e.fecha, d.micros.find((mi) => mi.id === e.microId)?.fecha]), [
    ['Reporte de avance, semana 1', '2026-09-11', '2026-09-11'],
    ['Reporte de avance, semana 2', '2026-09-18', '2026-09-18'],
    ['Reporte de avance, semana 3', '2026-09-25', '2026-09-25'],
  ]);
  assert.deepEqual(entregables[0].responsableIds, ['r-1']);
});

test('sin entregables, sin nombre o sin macro no se crea nada de más', () => {
  const sinEntregables = crearSerieDeEntregas({ proyectoId: 'p1', macroId: 'm1', nombre: 'Reporte', fechas: ['2026-09-11'], conEntregable: false })(base());
  assert.equal(sinEntregables.micros.length, 1);
  assert.equal(sinEntregables.proyectos[0].entregables.length, 0);
  const d = base();
  assert.equal(crearSerieDeEntregas({ proyectoId: 'p1', macroId: 'm1', nombre: '  ', fechas: ['2026-09-11'] })(d), d);
  assert.equal(crearSerieDeEntregas({ proyectoId: 'p1', macroId: 'otra', nombre: 'Reporte', fechas: ['2026-09-11'] })(d), d);
});

test('las micros «…, semana n» de una macro forman una serie; una sola o de otra macro, no', () => {
  const micros = [
    { id: 'a2', macroId: 'm1', nombre: 'Reporte de avance, semana 2', fecha: '2026-09-18', estado: 'pendiente' },
    { id: 'a1', macroId: 'm1', nombre: 'Reporte de avance, semana 1', fecha: '2026-09-11', estado: 'hecha' },
    { id: 'a3', macroId: 'm1', nombre: 'Reporte de avance, semana 3', fecha: '2026-09-25', estado: 'pendiente' },
    { id: 'b1', macroId: 'm2', nombre: 'Reporte de avance, semana 1', fecha: '2026-09-11', estado: 'pendiente' },
    { id: 'c1', macroId: 'm1', nombre: 'Base limpia', fecha: '2026-09-15', estado: 'pendiente' },
    { id: 'd1', macroId: 'm1', nombre: 'Informe, entrega 1', fecha: '2026-09-04', estado: 'pendiente' },
    { id: 'd2', macroId: 'm1', nombre: 'Informe, entrega 2', fecha: '2026-09-18', estado: 'pendiente' },
  ];
  const series = seriesDeMicros(micros);
  assert.deepEqual(series.map((s) => [s.base, s.macroId, s.micros.map((m) => m.id)]), [
    ['Reporte de avance', 'm1', ['a1', 'a2', 'a3']],
    ['Informe', 'm1', ['d1', 'd2']],
  ]);
  assert.deepEqual(series.map(nombreDeSerie), ['Reporte de avance, cada semana', 'Informe, cada dos semanas']);
  assert.equal(estadoDeSerie(series[0].micros), 'en_curso');
  assert.equal(estadoDeSerie(series[1].micros), 'pendiente');
});
