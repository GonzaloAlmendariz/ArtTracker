import test from 'node:test';
import assert from 'node:assert/strict';
import { textoDeApoyo } from './pedir-apoyo.js';

const base = { coordinacion: { id: 'c', nombre: 'Eva Ríos' }, texto: '  falta la base  ' };
const tarea = { actividad: { nombre: 'Borrador' }, proyecto: { id: 'p1', nombre: 'Estudio' }, producto: null };

test('pedir apoyo nombra a coordinación, la tarea y dónde está', () => {
  const sin = textoDeApoyo({ ...base, tarea });
  assert.match(sin, /Eva Ríos.*necesito apoyo con "Borrador", de .*Estudio.*: falta la base$/);
  assert.match(sin, /persona:c/);
  assert.match(sin, /proyecto:p1/);
  const con = textoDeApoyo({ ...base, tarea: { ...tarea, producto: { id: 'e1', nombre: 'Informe' } } });
  assert.match(con, /entregable:p1\/e1/);
  assert.match(con, /Informe/);
});
