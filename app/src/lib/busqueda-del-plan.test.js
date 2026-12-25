import test from 'node:test';
import assert from 'node:assert/strict';
import { crearBusquedaDelPlan, cuandoTermina, porTerminar } from './busqueda-del-plan.js';

const HOY = '2026-12-23'; // miércoles
const data = {
  ajustes: {}, eventos: [], bitacora: [], insumos: [],
  responsables: [{ id: 'b', nombre: 'Bruno Salas' }, { id: 'c', nombre: 'Carla Vega' }, { id: 'd', nombre: 'Carla Ruiz' }],
  proyectos: [
    { id: 'p', codigo: 'SAT-2026', nombre: 'Encuesta de satisfacción', estado: 'en_curso', entregables: [
      { id: 'e1', nombre: 'Informe final', fecha: '2027-01-29', estado: 'pendiente', responsableId: 'c' },
      { id: 'e2', nombre: 'Base de datos', fecha: '2026-12-24', estado: 'entregado', responsableId: 'b' },
    ] },
    { id: 'q', codigo: 'DIG-2026', nombre: 'Hábitos digitales', estado: 'en_curso', entregables: [] },
  ],
  macros: [
    { id: 'm1', proyectoId: 'p', nombre: 'Revisión del instrumento', inicio: '2026-12-01', fin: '2026-12-16', estado: 'pendiente', responsableId: 'c' },
    { id: 'm2', proyectoId: 'p', nombre: 'Trabajo de campo', inicio: '2026-12-10', fin: '2027-01-20', estado: 'en_curso', responsableId: 'b' },
    { id: 'm3', proyectoId: 'q', nombre: 'Diseño', inicio: '2026-12-10', fin: '2026-12-22', estado: 'hecha', responsableId: 'b' },
  ],
  micros: [
    { id: 'x1', proyectoId: 'p', macroId: 'm1', nombre: 'Ajustes del cliente', fecha: '2026-12-15', estado: 'pendiente', responsableId: 'b' },
    { id: 'x2', proyectoId: 'q', nombre: 'Piloto', fecha: '2026-12-24', estado: 'pendiente', responsableIds: ['b', 'c'] },
    { id: 'x3', proyectoId: 'q', nombre: 'Guía', fecha: '2026-12-29', estado: 'pendiente', responsableId: 'd' },
  ],
};
const busca = crearBusquedaDelPlan(data, { hoy: HOY });
const dice = (q) => { const r = busca.preguntar(q); return r && [r.titulo, ...r.filas.map((x) => x.id)]; };

test('lo abierto, por fecha: una macro vencida con su paso vencido es una sola', () => {
  assert.deepEqual(porTerminar(data, HOY).map((x) => x.id), ['x1', 'x2', 'x3', 'm2', 'e1']);
});

test('por persona, atraso, semana, mes y proyecto', () => {
  assert.deepEqual(dice('lo de Bruno'), ['Por terminar de Bruno: 3', 'x1', 'x2', 'm2']);
  assert.deepEqual(dice('atrasado de bruno'), ['Atrasado de Bruno: 1', 'x1']);
  assert.deepEqual(dice('vence esta semana'), ['Por terminar esta semana: 1', 'x2']);
  assert.deepEqual(dice('¿qué vence la próxima semana?'), ['Por terminar la próxima semana: 1', 'x3']);
  assert.deepEqual(dice('enero'), ['Por terminar en enero: 2', 'm2', 'e1']);
  assert.deepEqual(dice('enero SAT'), ['Por terminar en enero: 2', 'm2', 'e1']);
  assert.deepEqual(dice('diciembre dig'), ['Por terminar en diciembre: 2', 'x2', 'x3']);
  assert.deepEqual(dice('Carla Ruiz')?.slice(1), ['x3']);
  assert.deepEqual(dice('mañana')?.slice(1), ['x2']);
});

test('lo que es un nombre, o no da nada, se busca como nombre', () => {
  for (const q of ['informe', 'trabajo de campo', 'reporte enero final', '15 de enero', 'atrasado de Pedro', 'marzo', 'br', 'semana']) assert.equal(busca.preguntar(q), null, q);
});

test('al abrir: lo que venció y lo de esta semana; el equipo, solo lo suyo', () => {
  assert.deepEqual(busca.alAbrir().map((x) => x.id), ['x1', 'x2']);
  assert.deepEqual(busca.alAbrir().map((x) => cuandoTermina(x, HOY)), ['Venció el 15 dic', 'Mañana']);
  const carla = crearBusquedaDelPlan(data, { hoy: HOY, soloDe: 'c' });
  assert.deepEqual(carla.alAbrir().map((x) => x.id), ['x2']);
  assert.equal(carla.preguntar('lo de Bruno'), null);
  assert.deepEqual(carla.preguntar('enero').filas.map((x) => x.id), ['e1']);
});
