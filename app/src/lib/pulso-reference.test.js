import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { pulsoReferenceData } from './pulso-reference.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const hash = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const unique = (items) => new Set(items.map((item) => item.id)).size === items.length;

test('el dataset canónico conserva procedencia verificable y referencias íntegras', () => {
  const data = pulsoReferenceData();
  const people = new Set(data.responsables.map((person) => person.id));
  const projects = new Map(data.proyectos.map((project) => [project.id, project]));
  const stages = new Set(data.proyectos.flatMap((project) => project.etapas.map((stage) => stage.id)));

  assert.equal(data.version, 3);
  assert.ok(unique(data.responsables));
  assert.ok(unique(data.proyectos));
  assert.ok(unique(data.macros));
  assert.ok(unique(data.bitacora));
  assert.deepEqual(data.proyectos.map((project) => project.codigo), [
    '02_2026', '03_2026', '04_2026', '05_2026', '06_2026',
    '07_2026', '09_2026', '10_2026', '11_2026',
  ]);

  for (const project of data.proyectos) {
    assert.equal(project.deadline, project.fuente.horizonte.end);
    assert.equal(project.fuente.tipo, 'cronograma_real');
    assert.ok(project.fuente.ruta.startsWith('referencias/'));
    assert.equal(hash(path.join(ROOT, project.fuente.ruta)), project.fuente.sha256);
    for (const assignment of project.asignaciones) assert.ok(people.has(assignment.responsableId));
    for (const stage of project.etapas) assert.ok(stage.inicio <= stage.fin);
  }

  for (const macro of data.macros) {
    assert.ok(projects.has(macro.proyectoId));
    assert.ok(stages.has(macro.etapaId));
    assert.ok(macro.inicio <= macro.fin);
    assert.ok(macro.responsableId === null || people.has(macro.responsableId));
    assert.ok(macro.fuente?.archivo?.startsWith('referencias/'));
  }

  for (const entry of data.bitacora) {
    assert.ok(projects.has(entry.proyectoId));
    assert.ok(people.has(entry.autorId));
    assert.equal(entry.fuente.hoja, 'ACNUR PDM');
  }
});

test('no reintroduce fixtures narrativos, personas inferidas ni eventos manuales', () => {
  const data = pulsoReferenceData();
  const serialized = JSON.stringify(data);
  const forbidden = [
    'Valeria Núñez', 'Diego Paredes', 'Marco Salas',
    'Encuesta de Percepción Ciudadana', 'Estudio de Clima Laboral',
    'Programa de Lectura', 'Monitoreo semanal de proyectos',
  ];

  assert.ok(data.responsables.every((person) => person.rol === 'sin_definir'));
  assert.deepEqual(data.eventos, []);
  assert.deepEqual(data.oportunidades, []);
  assert.deepEqual(data.micros, []);
  for (const value of forbidden) assert.equal(serialized.includes(value), false, value);
});

test('la copia pública no permite mutar el artefacto canónico entre lecturas', () => {
  const first = pulsoReferenceData();
  first.proyectos[0].nombre = 'Mutado';
  first.responsables.length = 0;

  const second = pulsoReferenceData();
  assert.equal(second.proyectos[0].nombre, 'GIZ — Línea de base');
  assert.equal(second.responsables.length, 8);
});
