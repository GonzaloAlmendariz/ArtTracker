import test from 'node:test';
import assert from 'node:assert/strict';
import { proyectoEnMarcha } from './proyecto-en-marcha.js';
import { addProyecto } from './mutators.js';
import { proyectosDelRecorrido } from './reunion-estatus.js';
import { proyectosSinCubrir, resumenReuniones } from './reuniones.js';

const HOY = '2026-12-21';
const vacio = { proyectos: [], responsables: [], macros: [], micros: [], bitacora: [], eventos: [], oportunidades: [] };
// Tal como lo crea la app: «Iniciado» y sin fecha de aprobación.
const nuevo = () => addProyecto({ nombre: 'Encuesta', codigo: 'ENC', cliente: 'Cliente', deadline: '2027-02-12' })(vacio);
const conPlan = (extra) => { const data = nuevo(); return { ...data, ...extra(data.proyectos[0].id) }; };
const enMarcha = (data) => proyectoEnMarcha(data, data.proyectos[0], HOY);

test('un proyecto recién creado, sin plan o con el plan a futuro, aún no está en marcha', () => {
  assert.equal(enMarcha(nuevo()), false);
  assert.equal(enMarcha(conPlan((id) => ({ macros: [{ id: 'm', proyectoId: id, inicio: '2027-01-12', fin: '2027-01-20', estado: 'pendiente' }] }))), false);
});

test('una actividad empezada lo pone en marcha aunque no figure aprobado', () => {
  assert.equal(enMarcha(conPlan((id) => ({ macros: [{ id: 'm', proyectoId: id, inicio: HOY, fin: '2027-01-20', estado: 'pendiente' }] }))), true);
  assert.equal(enMarcha(conPlan((id) => ({ micros: [{ id: 'n', proyectoId: id, fecha: '2027-01-12', estado: 'en_curso' }] }))), true);
  // Lo empezado en otro proyecto no cuenta.
  assert.equal(enMarcha(conPlan(() => ({ micros: [{ id: 'n', proyectoId: 'otro', fecha: '2026-12-01', estado: 'hecha' }] }))), false);
});

test('lo cerrado como «ya no aplica» no cuenta como empezado', () => {
  assert.equal(enMarcha(conPlan((id) => ({ micros: [{ id: 'n', proyectoId: id, fecha: '2026-12-01', estado: 'hecha', noAplica: { en: HOY } }] }))), false);
});

test('también la etapa del estudio, un entregable en curso o la aprobación', () => {
  const con = (campos) => { const data = nuevo(); return { ...data, proyectos: [{ ...data.proyectos[0], ...campos }] }; };
  assert.equal(enMarcha(con({ etapaEstudio: 'campo' })), true);
  assert.equal(enMarcha(con({ etapaEstudio: 'planificacion' })), false);
  assert.equal(enMarcha(con({ entregables: [{ id: 'e', estado: 'en_revision' }] })), true);
  assert.equal(enMarcha(con({ fechaAprobacion: '2026-12-01' })), true);
  assert.equal(enMarcha(con({ fechaAprobacion: '2026-12-01', estado: 'finalizado' })), false);
});

test('la reunión de estatus lo recorre y lo cuenta', () => {
  const data = conPlan((id) => ({ micros: [{ id: 'n', proyectoId: id, fecha: '2026-12-14', estado: 'hecha' }] }));
  assert.equal(proyectosDelRecorrido(data, { hoy: HOY }).enMarcha.length, 1);
  assert.equal(proyectosSinCubrir(data, HOY).length, 1);
  assert.equal(resumenReuniones(data, HOY).proyectosEnMarcha, 1);
});
