import test from 'node:test';
import assert from 'node:assert/strict';
import { coincideConBusqueda, indiceDeEventos, resultadosPorFecha } from './calendario-busqueda.js';

const eventos = [
  { id: 'a', titulo: 'Capacitación de encuestadores', proyectoId: 'p1', responsableIds: ['r1'], macroNombre: 'Trabajo de campo', fechaInicio: '2026-12-21', fechaFin: '2026-12-21' },
  { id: 'b', titulo: 'Informe', proyectoId: 'p2', responsableIds: [], quienesIds: ['r2'], fechaInicio: '2027-01-10', fechaFin: '2027-01-12' },
  { id: 'c', titulo: 'Reunión', responsableIds: [], fechaInicio: '2026-12-10', fechaFin: '2026-12-10' },
];
const indice = indiceDeEventos(eventos, {
  proyectos: [{ id: 'p1', codigo: 'SAT-2026', nombre: 'Satisfacción' }, { id: 'p2', codigo: 'CEN', nombre: 'Censo' }],
  responsables: [{ id: 'r1', nombre: 'Persona Uno' }, { id: 'r2', nombre: 'Otra Dos' }],
});
const buscar = (q) => eventos.filter((e) => coincideConBusqueda(indice.get(e.id), q)).map((e) => e.id);

test('encuentra sin tildes, por proyecto, macro y persona', () => {
  assert.deepEqual(buscar('capacitacion'), ['a']);
  assert.deepEqual(buscar('sat-2026'), ['a']);
  assert.deepEqual(buscar('campo'), ['a']);
  assert.deepEqual(buscar('otra'), ['b']);
  assert.deepEqual(buscar('informe censo'), ['b']);
  assert.deepEqual(buscar('informe satisfaccion'), []);
});

test('los resultados empiezan por lo que viene', () => {
  const { proximos, pasados } = resultadosPorFecha(eventos, '2026-12-23');
  assert.deepEqual(proximos.map((e) => e.id), ['b']);
  assert.deepEqual(pasados.map((e) => e.id), ['a', 'c']);
});
