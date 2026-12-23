import test from 'node:test';
import assert from 'node:assert/strict';
import { columnaDe, diasDeLaSemana, esDeEstaSemana, funcionesDePersona, proximaEntregaDe, resumenCarga, semanasDePersona } from './equipo-semanas.js';

const hoy = '2026-12-23'; // miércoles; la semana empieza el 21
const data = {
  feriados: [],
  proyectos: [
    { id: 'p1', nombre: 'Norte', estado: 'en_curso', entregables: [{ id: 'e1', nombre: 'Informe', fecha: '2026-12-30', responsableIds: ['u1'] }, { id: 'e2', nombre: 'Base', fecha: '2026-12-22', responsableIds: ['u1'] }] },
    { id: 'p2', nombre: 'Sur', estado: 'en_curso' },
    { id: 'p3', nombre: 'Cerrado', estado: 'finalizado' },
  ],
  macros: [
    { id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-12-14', fin: '2026-12-25', responsableIds: ['u1'] },
    { id: 'm2', proyectoId: 'p1', nombre: 'Cierre', inicio: '2026-12-28', fin: '2026-12-29', responsableIds: ['u1'] },
    { id: 'm3', proyectoId: 'p2', nombre: 'Diseño', inicio: '2027-01-11', fin: '2027-02-20', responsableIds: ['u1'] },
    { id: 'm4', proyectoId: 'p1', nombre: 'Vieja', inicio: '2026-12-01', fin: '2026-12-10', responsableIds: ['u1'] },
    { id: 'm5', proyectoId: 'p1', nombre: 'Hecha', inicio: '2026-12-21', fin: '2026-12-25', estado: 'hecha', responsableIds: ['u1'] },
    { id: 'm6', proyectoId: 'p3', nombre: 'De otro tiempo', inicio: '2026-12-21', fin: '2026-12-25', responsableIds: ['u1'] },
    { id: 'm7', proyectoId: 'p2', nombre: 'Lejos', inicio: '2027-03-01', fin: '2027-03-05', responsableIds: ['u1'] },
  ],
  micros: [],
};

test('columnas de lunes a viernes; el fin de semana cae en el borde', () => {
  assert.equal(columnaDe('2026-12-21', '2026-12-21'), 0);
  assert.equal(columnaDe('2026-12-26', '2026-12-21'), 5);
  assert.equal(columnaDe('2026-12-26', '2026-12-21', 'fin'), 4);
  assert.equal(columnaDe('2026-12-28', '2026-12-21'), 5);
});

test('una fila por proyecto, con lo que se sigue junto', () => {
  const r = semanasDePersona(data, 'u1', { hoy });
  assert.deepEqual(r.filas.map((f) => f.proyecto.id), ['p1', 'p2']);
  assert.deepEqual(r.filas[0].tramos, [{ desde: 0, hasta: 6, viene: true, sigue: false }], 'viernes y lunes se siguen');
  assert.deepEqual(r.filas[0].entregas.map((e) => [e.id, e.columna]), [['e1', 7]]);
  assert.deepEqual(r.filas[1].tramos, [{ desde: 15, hasta: 19, viene: false, sigue: true }]);
  assert.deepEqual([r.abiertas, r.atrasadas, r.despues], [5, 2, 1], 'la entrega pasada también es atraso');
  assert.deepEqual(semanasDePersona(data, 'u2', { hoy }).filas, []);
});

test('la semana día por día', () => {
  const dias = diasDeLaSemana(data, 'u1', hoy);
  assert.equal(dias.length, 5);
  assert.deepEqual(dias.map((d) => d.actividades.length), dias.map((d) => (d.feriado ? 0 : 1)));
  assert.equal(dias.find((d) => d.esHoy).dia, hoy);
});

test('qué es de esta semana', () => {
  assert.equal(esDeEstaSemana({ inicio: '2026-12-01', fin: '2026-12-10' }, hoy), true, 'lo atrasado sigue pidiendo atención');
  assert.equal(esDeEstaSemana({ inicio: '2026-12-28', fin: '2026-12-29' }, hoy), false);
});

test('las cifras de la semana cuentan una vez lo compartido', () => {
  const compartida = { kind: 'macro', a: { id: 'x' }, fin: '2026-12-10' };
  const r = resumenCarga([{ dias: 9, capacidad: 5 }, { dias: 5, capacidad: 5 }, { dias: 0, capacidad: 3 }], [compartida, compartida, { kind: 'micro', a: { id: 'x' }, fin: hoy }], hoy);
  assert.deepEqual(r, { sobre: 1, conEspacio: 1, vencidas: 1 });
});

test('lo enviado a revisión no cuenta como atraso', () => {
  const d = { feriados: [], macros: [], micros: [], proyectos: [{ id: 'p', nombre: 'P', estado: 'en_curso', entregables: [{ id: 'e', nombre: 'Base', fecha: '2026-12-21', estado: 'en_revision', responsableIds: ['u1'] }] }] };
  assert.equal(semanasDePersona(d, 'u1', { hoy }).atrasadas, 0);
});

test('la próxima entrega salta la vencida y llega más allá de las cuatro semanas', () => {
  assert.equal(proximaEntregaDe(data, 'u1', hoy).id, 'e1');
  assert.equal(proximaEntregaDe(data, 'u1', '2026-12-31'), null);
  const lejos = { ...data, proyectos: [{ ...data.proyectos[0], entregables: [{ id: 'e9', nombre: 'Final', fecha: '2027-03-30', responsableIds: ['u1'] }] }] };
  assert.equal(proximaEntregaDe(lejos, 'u1', hoy).id, 'e9');
});

test('las funciones de una persona, solo de proyectos en marcha y sin repetir', () => {
  const con = { ...data, proyectos: data.proyectos.map((p) => ({ ...p, asignaciones: [{ responsableId: 'u1', responsabilidad: 'ejecuta' }, { responsableId: 'u1', responsabilidad: 'ejecuta' }, { responsableId: 'u2', responsabilidad: 'coordina' }] })) };
  assert.deepEqual(funcionesDePersona(con, 'u1').map((f) => [f.proyecto.id, f.funciones]), [['p1', ['ejecuta']], ['p2', ['ejecuta']]]);
  assert.deepEqual(funcionesDePersona(data, 'u1'), []);
});
