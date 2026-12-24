import test from 'node:test';
import assert from 'node:assert/strict';
import { sugerenciaDeReuniones } from './reunion-anterior.js';

const hoy = '2026-12-10';
const reunion = (id, fecha, extra = {}) => ({ id, tipo: 'reunion', titulo: 'Seguimiento', fecha, horaInicio: '09:00', horaFin: '09:30', responsableIds: ['a'], proyectoId: 'p', estado: 'pendiente', ...extra });
const data = (eventos) => ({ eventos, proyectos: [{ id: 'p' }], responsables: [{ id: 'a' }, { id: 'b' }, { id: 'c', estado: 'retirado' }] });
const form = { titulo: 'seguimiento', fecha: '2026-12-11', horaInicio: '10:00', horaFin: '11:00', responsableIds: [], proyectoId: '' };

test('con una sola reunión anterior no se propone nada', () => {
  assert.equal(sugerenciaDeReuniones(data([reunion('1', '2026-12-01')]), form, { hoy }), null);
});

test('con dos, propone la gente, la duración y el proyecto de la última', () => {
  const s = sugerenciaDeReuniones(data([
    reunion('1', '2026-12-01'),
    reunion('2', '2026-12-08', { responsableIds: ['a', 'b', 'c'], horaFin: '09:45', enlace: 'https://ejemplo.test/sala' }),
  ]), form, { hoy });
  assert.deepEqual(s, { personas: ['a', 'b'], enlace: 'https://ejemplo.test/sala', dura: 45, proyectoId: 'p' });
});

test('no cuentan las canceladas ni las que aún no ocurren', () => {
  const eventos = [reunion('1', '2026-12-01'), reunion('2', '2026-12-02', { estado: 'cancelado' }), reunion('3', '2026-12-20')];
  assert.equal(sugerenciaDeReuniones(data(eventos), form, { hoy }), null);
});

test('al editar una reunión guardada no se propone nada', () => {
  assert.equal(sugerenciaDeReuniones(data([reunion('1', '2026-12-01'), reunion('2', '2026-12-08')]), { ...form, id: 'x' }, { hoy }), null);
});
