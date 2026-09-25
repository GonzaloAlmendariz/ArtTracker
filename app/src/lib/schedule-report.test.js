import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { generarCronogramaEjecutivo, nombreCronogramaEjecutivo } from './schedule-report.js';

const require = createRequire(import.meta.url);
const { validatePortfolioReport } = require('../../electron/portfolio-report.cjs');

const data = {
  responsables: [
    { id: 'r-1', nombre: 'Ana Coordinadora' },
    { id: 'r-2', nombre: 'Luis Analista' },
  ],
  proyectos: [{
    id: 'p-1', codigo: 'QA-01', nombre: 'Estudio principal', cliente: 'Cliente QA',
    estado: 'activo', deadline: '2026-07-24',
    etapas: [{ id: 'e-1', nombre: 'Procesamiento', inicio: '2026-07-01', fin: '2026-07-22' }],
  }, {
    id: 'p-2', codigo: 'EX-02', nombre: 'Proyecto excluido', cliente: 'Otro cliente',
    estado: 'activo', deadline: '2026-08-15', etapas: [],
  }],
  macros: [{
    id: 'm-1', proyectoId: 'p-1', etapaId: 'e-1', nombre: 'Validar base',
    inicio: '2026-07-10', fin: '2026-07-15', estado: 'en_curso', responsableId: 'r-1',
  }, {
    id: 'm-2', proyectoId: 'p-1', etapaId: 'e-1', nombre: 'Actividad de Luis',
    inicio: '2026-07-16', fin: '2026-07-22', estado: 'pendiente', responsableId: 'r-2',
    predecesoraClave: 'macro:m-1',
  }, {
    id: 'm-3', proyectoId: 'p-2', nombre: 'No debe aparecer',
    inicio: '2026-08-01', fin: '2026-08-10', estado: 'pendiente', responsableId: 'r-1',
  }],
  micros: [],
};

test('genera un cronograma ejecutivo inerte con el alcance y el foco visibles', () => {
  const html = generarCronogramaEjecutivo(data, {
    proyectoIds: ['p-1'],
    responsableId: 'r-1',
    soloFueraDeFecha: true,
    nivel: 'detalle',
    hoy: '2026-07-18',
    generadoEn: new Date('2026-07-18T15:30:00-05:00'),
  });

  assert.match(html, /^<!doctype html>/);
  assert.match(html, /data-arttracker-report="v1"/);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /Cronograma ejecutivo/);
  assert.match(html, /QA-01/);
  assert.match(html, /Procesamiento/);
  assert.match(html, /Validar base/);
  assert.match(html, /Ana Coordinadora/);
  assert.match(html, /Fuera de fecha/);
  assert.doesNotMatch(html, /Actividad de Luis/);
  assert.doesNotMatch(html, /Proyecto excluido/);
  assert.doesNotMatch(html, /<script/i);
  assert.equal(validatePortfolioReport(html), html);
});

test('escapa contenido operativo y conserva un nombre de archivo estable', () => {
  const alterado = structuredClone(data);
  alterado.proyectos[0].nombre = '<img src=x onerror=alert(1)>';
  alterado.macros[0].nombre = '=IMPORTXML("malicioso")';
  const html = generarCronogramaEjecutivo(alterado, {
    proyectoIds: ['p-1'], nivel: 'etapas', hoy: '2026-07-18',
  });

  assert.doesNotMatch(html, /<img src=x/i);
  assert.match(html, /&lt;img src&#61;x onerror&#61;alert\(1\)&gt;/);
  assert.doesNotMatch(html, /=IMPORTXML/);
  assert.equal(validatePortfolioReport(html), html);
  assert.equal(
    nombreCronogramaEjecutivo('QA 01 · Estudio Ágil', '2026-07-18'),
    'arttracker-cronograma-qa-01-estudio-agil-2026-07-18.pdf',
  );
});

test('la vista por fases respeta macros y micros hechos ocultos y muestra el criterio', () => {
  const alterado = structuredClone(data);
  alterado.macros[0].estado = 'hecha';
  const html = generarCronogramaEjecutivo(alterado, {
    proyectoIds: ['p-1'], incluirHechas: false, nivel: 'etapas', hoy: '2026-07-18',
  });

  assert.match(html, /Fases de trabajo/);
  assert.match(html, /oculta macros y micros hechos/);
  assert.match(html, /1<\/strong><small>macro o micro/);
  assert.equal(validatePortfolioReport(html), html);
});

test('la exportación respeta la ventana visible definida en la barra superior', () => {
  const html = generarCronogramaEjecutivo(data, {
    proyectoIds: ['p-1'],
    nivel: 'detalle',
    hoy: '2026-07-18',
    fechaInicio: '2026-07-09',
    fechaFin: '2026-07-15',
  });

  assert.match(html, /Ventana visible/);
  assert.match(html, /9 jul 2026/);
  assert.match(html, /15 jul 2026/);
  assert.match(html, /Validar base/);
  assert.doesNotMatch(html, /Actividad de Luis/);
  assert.match(html, /ventana 9 jul 2026 — 15 jul 2026/);
  assert.equal(validatePortfolioReport(html), html);
});
