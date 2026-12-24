import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { deIso } from './notas-plan/dias.js';
import { crearTaller, leerNota } from './notas-plan/nota.js';
import { crearFechas } from './notas-plan/fechas-dichas.js';
import { aIso as comoIso, deIso as desdeIso } from './notas-plan/dias.js';

const HOY = '2026-12-24';
const con = (cambia) => {
  const data = demoDataset({ hoy: HOY });
  cambia?.(data);
  return { data, taller: crearTaller(data, { hoy: deIso(HOY) }) };
};

test('una frase que mezcla actividades de dos proyectos se lee sin quedarse dando vueltas', () => {
  const { data, taller } = con();
  const nombres = Object.fromEntries(data.proyectos.map((p) => [p.id, [...data.macros, ...data.micros].filter((a) => a.proyectoId === p.id).map((a) => a.nombre)]));
  for (const base of data.proyectos) for (const uno of data.proyectos) for (const otro of data.proyectos) {
    const texto = `${nombres[uno.id][0]} termina el 5 de enero, ${otro.nombre}: ${nombres[uno.id].at(-1)} mañana`;
    assert.ok(Array.isArray(leerNota(taller, texto, { base: base.id }).lecturas), texto);
  }
});

test('un nombre con paréntesis sin cerrar no impide leer la nota', () => {
  const { data, taller } = con((d) => {
    d.responsables.find((r) => r.nombre === 'Bruno').nombre = 'Bruno (apoyo';
    d.responsables.find((r) => r.nombre === 'Carla').nombre = 'Carla (';
  });
  const { id } = data.proyectos.find((p) => p.codigo === 'SAT-2026');
  for (const texto of ['Bruno (apoyo: Revisión del instrumento para el jueves', 'Bruno (apoyo, Revisión del instrumento', 'Revisión del instrumento: Bruno (apoyo', 'Carla ( envió la Revisión del instrumento']) {
    assert.ok(Array.isArray(leerNota(taller, texto, { base: id }).lecturas), texto);
  }
});

test('una fecha en cifras con el año delante y "el primero de marzo" se leen enteras', () => {
  const { fechas } = crearFechas({ hoy: desdeIso('2026-12-24'), esHabil: () => true });
  const dia = (texto) => fechas(texto).map((f) => comoIso(f.v));
  assert.deepEqual(dia('el 2027-01-05'), ['2027-01-05']);
  assert.deepEqual(dia('el primero de marzo'), ['2027-03-01']);
  assert.deepEqual(dia('el 1.º de marzo'), ['2027-03-01']);
});
