import test from 'node:test';
import assert from 'node:assert/strict';
import { hitoVencido, hitosDelProyecto, recorridoPorSemanas, semanaDeInicio } from './recorrido.js';

const proyecto = {
  id: 'p1', nombre: 'Estudio', etapas: [
    { id: 'e1', nombre: 'Procesamiento', inicio: '2027-01-04', fin: '2027-01-15' },
    { id: 'e2', nombre: 'Informe', inicio: '2027-01-18', fin: '2027-01-29' },
  ],
  entregables: [
    { id: 'd1', nombre: 'Base limpia', microId: 'mi3', fecha: '2027-01-08', estado: 'pendiente' },
    { id: 'd2', nombre: 'Informe final', macroId: 'm2', fecha: '2027-01-29', estado: 'pendiente' },
  ],
};
const data = {
  macros: [
    { id: 'm1', proyectoId: 'p1', etapaId: 'e1', nombre: 'Limpieza', inicio: '2027-01-04', fin: '2027-01-08', estado: 'pendiente', responsableId: 'r1' },
    { id: 'm2', proyectoId: 'p1', etapaId: 'e2', nombre: 'Informe', inicio: '2027-01-18', fin: '2027-01-29', estado: 'pendiente', responsableId: 'r2' },
    { id: 'm3', proyectoId: 'p1', etapaId: 'e2', nombre: 'Envío', inicio: '2027-01-29', fin: '2027-01-29', evento: true, estado: 'pendiente' },
  ],
  micros: [
    { id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Borrador', fecha: '2027-01-06', dias: 1, estado: 'hecha', responsableId: 'r1' },
    { id: 'mi2', proyectoId: 'p1', macroId: 'm1', nombre: 'Revisión', fecha: '2027-01-07', dias: 1, estado: 'pendiente', responsableId: 'r2' },
    { id: 'mi3', proyectoId: 'p1', macroId: 'm1', nombre: 'Final', fecha: '2027-01-08', dias: 1, estado: 'pendiente', responsableId: 'r1' },
  ],
};

test('cada macro empieza, sus micros son pasos y la micro con entregable es una entrega', () => {
  const hitos = hitosDelProyecto(data, proyecto);
  const de = (id) => hitos.filter((h) => h.id === id).map((h) => h.tipo);
  assert.deepEqual(de('m1'), ['empieza']);
  assert.deepEqual(de('mi1'), ['micro']);
  assert.deepEqual(de('d1'), ['entrega']);
  // Sin micros, la macro cierra con su entregable; el evento es un solo hito.
  assert.deepEqual(de('d2'), ['entrega']);
  assert.deepEqual(de('m3'), ['evento']);
});

test('ocultar lo hecho deja fuera las micros terminadas', () => {
  const hitos = hitosDelProyecto(data, proyecto, { ocultarHechas: true });
  assert.ok(!hitos.some((h) => h.id === 'mi1'));
  assert.ok(hitos.some((h) => h.id === 'mi2'));
});

test('las semanas van en orden, con sus fases y lo que empieza antes de lo que se entrega', () => {
  const semanas = recorridoPorSemanas(data, [proyecto]);
  assert.deepEqual(semanas.map((s) => s.lunes), ['2027-01-04', '2027-01-18', '2027-01-25']);
  assert.deepEqual(semanas[0].fases.map((f) => f.nombre), ['Procesamiento']);
  assert.equal(semanas[0].hitos[0].tipo, 'empieza');
  assert.equal(semanas[0].hitos.at(-1).tipo, 'entrega');
  const ultima = semanas.at(-1).hitos.map((h) => h.tipo);
  assert.deepEqual(ultima, ['evento', 'entrega']);
});

test('abre en la semana de hoy salvo que quede algo pendiente antes', () => {
  const semanas = recorridoPorSemanas(data, [proyecto]);
  assert.equal(semanaDeInicio(semanas, '2027-01-20'), '2027-01-04');
  const hechas = recorridoPorSemanas(data, [proyecto], { ocultarHechas: true, filtro: (a) => a.id !== 'mi2' && a.id !== 'mi3' && a.id !== 'm1' });
  assert.equal(semanaDeInicio(hechas, '2027-01-20'), '2027-01-18');
});

test('toda entrega de una actividad aparece y los filtros valen para las sueltas', () => {
  const p = {
    ...proyecto,
    entregables: [
      ...proyecto.entregables,
      { id: 'd3', nombre: 'Libro de códigos', microId: 'mi3', fecha: '2027-01-08', estado: 'pendiente' },
      { id: 'd4', nombre: 'Acta', fecha: '2027-01-20', estado: 'pendiente', responsableId: 'r9' },
    ],
  };
  const todos = hitosDelProyecto(data, p);
  assert.ok(todos.some((h) => h.id === 'd1') && todos.some((h) => h.id === 'd3'));
  assert.ok(todos.some((h) => h.id === 'd4'));
  const deR1 = hitosDelProyecto(data, p, { filtro: (a) => a.responsableId === 'r1' });
  assert.ok(!deR1.some((h) => h.id === 'd4'));
});

test('lo vencido se mide con su último día, y lo que empezó o espera no vence', () => {
  const dosDias = { tipo: 'micro', fecha: '2026-12-22', fin: '2026-12-23', estado: 'pendiente' };
  assert.equal(hitoVencido(dosDias, '2026-12-23'), false);
  assert.equal(hitoVencido(dosDias, '2026-12-24'), true);
  assert.equal(hitoVencido({ ...dosDias, estado: 'hecha' }, '2026-12-24'), false);
  assert.equal(hitoVencido({ ...dosDias, tipo: 'empieza' }, '2026-12-24'), false);
  assert.equal(hitoVencido({ ...dosDias, espera: { de: 'Cliente', que: 'la base' } }, '2026-12-24'), false);
  assert.equal(hitoVencido({ tipo: 'entrega', fecha: '2026-12-22', estado: 'entregado' }, '2026-12-24'), false);
  const micro = hitosDelProyecto({ macros: [], micros: [{ id: 'x', proyectoId: 'p1', nombre: 'Piloto', fecha: '2026-12-22', dias: 2, estado: 'pendiente' }] }, { id: 'p1' })[0];
  assert.equal(micro.fin, '2026-12-23');
});

test('la entrega de una macro se lee aunque la macro tenga micros o sea un evento', () => {
  const p = { id: 'p1', etapas: [], entregables: [
    { id: 'e1', nombre: 'Informe', macroId: 'm1', fecha: '2026-12-22', estado: 'pendiente' },
    { id: 'e2', nombre: 'Acta', macroId: 'm2', fecha: '2026-12-23', estado: 'pendiente' },
  ] };
  const d = {
    macros: [
      { id: 'm1', proyectoId: 'p1', nombre: 'Redacción', inicio: '2026-12-14', fin: '2026-12-22', estado: 'pendiente' },
      { id: 'm2', proyectoId: 'p1', nombre: 'Reunión', inicio: '2026-12-23', fin: '2026-12-23', evento: true, estado: 'pendiente' },
    ],
    micros: [{ id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Borrador', fecha: '2026-12-15', dias: 1, estado: 'pendiente' }],
  };
  assert.deepEqual(hitosDelProyecto(d, p).filter((h) => h.tipo === 'entrega').map((h) => h.id).sort(), ['e1', 'e2']);
});

test('un entregable con fecha por definir no sale con la provisional que guarda', () => {
  const proyecto = { id: 'x', etapas: [], entregables: [{ id: 'd', macroId: 'm', nombre: 'Informe', fecha: '2027-01-08', porDefinir: true, estado: 'pendiente' }] };
  const datos = { macros: [{ id: 'm', proyectoId: 'x', nombre: 'Redacción', inicio: '2027-01-04', fin: '2027-01-08', estado: 'pendiente' }], micros: [] };
  assert.deepEqual(hitosDelProyecto(datos, proyecto).map((h) => [h.tipo, h.nombre]), [['empieza', 'Redacción'], ['termina', 'Redacción']]);
});
