import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { responsablesDeActividad } from './domain.js';
import { resumenEnTexto, resumenPorPersona } from './resumen-de-reunion.js';

const HOY = '2026-12-28';
const base = demoDataset({ hoy: HOY });
const SAT = base.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const campo = base.macros.find((m) => m.proyectoId === SAT && m.nombre === 'Trabajo de campo');
const [llevaElCampo] = responsablesDeActividad(campo);
const persona = base.responsables.find((r) => r.id === llevaElCampo);
const otra = base.responsables.find((r) => r.id !== llevaElCampo && r.estado !== 'retirado');
const corto = (r) => r.nombre.split(' ')[0];
const nota = (id, plan) => ({ id, tipo: 'reunion', reunionId: 'r1', proyectoId: SAT, fecha: HOY, autorId: null, texto: 'x', plan });
const sesionDe = (...notas) => ({ data: { ...base, bitacora: notas }, sesion: { id: 'r1', fecha: HOY, proyectoIds: [SAT], notas } });

test('cada persona se lleva sus encargos y sus fechas, y lo que nadie tiene queda aparte', () => {
  const { data, sesion } = sesionDe(nota('n1', [
    { que: 'pendiente', nombre: 'Enviar las tablas', de: corto(otra) },
    { que: 'pendiente', nombre: 'Reservar la sala' },
    { que: 'fecha', kind: 'macro', id: campo.id, nombre: campo.nombre, de: '2027-01-20', a: '2027-01-22' },
  ]), nota('n2', [{ que: 'fecha', kind: 'macro', id: campo.id, nombre: campo.nombre, de: '2027-01-22', a: '2027-01-27', arrastre: true }]));
  const resumen = resumenPorPersona(data, sesion);
  const de = (id) => resumen.find((p) => (p.persona?.id ?? null) === id);
  assert.deepEqual(de(otra.id).encargos.map((x) => [x.texto, x.fecha, x.punto.entradaId]), [['Enviar las tablas', null, 'n1']]);
  assert.deepEqual(de(persona.id).fechas.map((x) => [x.nombre, x.de, x.a]), [['Trabajo de campo', '2027-01-20', '2027-01-27']], 'lo que se movió dos veces se dice una');
  assert.deepEqual(de(null).encargos.map((x) => x.texto), ['Reservar la sala']);
  const texto = resumenEnTexto(de(otra.id), sesion);
  assert.match(texto, /Enviar las tablas, sin fecha/);
  assert.doesNotMatch(texto, /Reservar la sala|Trabajo de campo/, 'se copia solo lo suyo');
});

test('una fecha que volvió a la que era no se cuenta, y sin nada que llevarse no hay resumen', () => {
  const { data, sesion } = sesionDe(nota('n1', [{ que: 'fecha', kind: 'macro', id: campo.id, nombre: campo.nombre, de: '2027-01-20', a: '2027-01-22' }]), nota('n2', [{ que: 'fecha', kind: 'macro', id: campo.id, nombre: campo.nombre, de: '2027-01-22', a: '2027-01-20' }]));
  assert.deepEqual(resumenPorPersona(data, sesion), []);
  assert.deepEqual(resumenPorPersona(data, undefined), []);
});
