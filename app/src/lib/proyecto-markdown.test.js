import test from 'node:test';
import assert from 'node:assert/strict';
import { nombreArchivoMarkdown, proyectoComoMarkdown } from './proyecto-markdown.js';

const data = () => ({
  responsables: [{ id: 'r1', nombre: 'Ana' }, { id: 'r2', nombre: 'Luis' }],
  proyectos: [{
    id: 'p1', nombre: 'Encuesta de clima', codigo: 'CLI-2026', cliente: 'Corporación Volar', etapaEstudio: 'campo', deadline: '2026-12-15',
    etapas: [{ id: 'f1', nombre: 'Campo', inicio: '2026-10-01', fin: '2026-10-31' }],
    entregables: [
      { id: 'e2', nombre: 'Informe final', fecha: '2026-12-10', estado: 'pendiente' },
      { id: 'e1', nombre: 'Base limpia', fecha: '2026-11-05', estado: 'entregado' },
    ],
  }],
  macros: [{ id: 'm1', proyectoId: 'p1', etapaId: 'f1', nombre: 'Trabajo de campo', inicio: '2026-10-01', fin: '2026-10-20', estado: 'en_curso', responsableIds: ['r1', 'r2'] }],
  micros: [{ id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Piloto', fecha: '2026-10-02', dias: 1, estado: 'hecha' }],
  bitacora: [
    { id: 'b1', proyectoId: 'p1', tipo: 'decision', fecha: '2026-09-20', texto: 'Se amplía la muestra con @[Ana](persona:r1)\nsegunda línea' },
    { id: 'b2', proyectoId: 'otro', tipo: 'avance', fecha: '2026-09-21', texto: 'No va' },
  ],
});

test('proyectoComoMarkdown: ficha, plan con casillas, entregables y bitácora', () => {
  const md = proyectoComoMarkdown(data(), 'p1', '2026-09-29');
  assert.match(md, /^# Encuesta de clima\n/);
  assert.match(md, /- \*\*Código:\*\* CLI-2026/);
  assert.match(md, /- \*\*Fecha final:\*\* 15 dic 2026/);
  assert.match(md, /### Campo \(del 1 oct 2026 al 31 oct 2026\)/);
  assert.match(md, /- \[ \] \*\*Trabajo de campo\*\*: del 1 oct 2026 al 20 oct 2026 \(Ana, Luis\)/);
  assert.match(md, /\n {2}- \[x\] Piloto: 2 oct 2026/);
  // Entregables por fecha, el entregado marcado.
  assert.ok(md.indexOf('Base limpia') < md.indexOf('Informe final'));
  assert.match(md, /- \[x\] \*\*Base limpia\*\*/);
  // Bitácora: piezas como texto, renglones siguientes anidados, solo del proyecto.
  assert.match(md, /- \*\*20 set 2026, Decisión:\*\* Se amplía la muestra con Ana\n {2}- segunda línea/);
  assert.equal(md.includes('No va'), false);
  assert.equal(md.includes('persona:'), false);
  assert.match(md, /_Exportado desde ArtTracker el 29 set 2026\._/);
});

test('proyectoComoMarkdown: proyecto inexistente o vacío', () => {
  assert.equal(proyectoComoMarkdown(data(), 'nada', '2026-09-29'), '');
  const vacio = proyectoComoMarkdown({ proyectos: [{ id: 'x', nombre: 'Solo nombre' }] }, 'x', '2026-09-29');
  assert.match(vacio, /^# Solo nombre/);
  assert.equal(vacio.includes('## Plan de trabajo'), false);
});

test('nombreArchivoMarkdown: sin tildes ni espacios', () => {
  assert.equal(nombreArchivoMarkdown({ codigo: 'CLI-2026' }), 'cli-2026.md');
  assert.equal(nombreArchivoMarkdown({ nombre: 'Diagnóstico de clima' }), 'diagnostico-de-clima.md');
});

test('proyectoComoMarkdown: con cronograma oficial, lo interno sale marcado (dueño, 1 oct)', () => {
  const datos = {
    proyectos: [{ id: 'p1', nombre: 'Uno', etapas: [], entregables: [{ id: 'e1', nombre: 'Avance interno', fecha: '2026-10-05', estado: 'pendiente', macroId: 'm2' }, { id: 'e2', nombre: 'Informe final', fecha: '2026-10-20', estado: 'pendiente', clase: 'cliente' }] }],
    macros: [
      { id: 'm1', proyectoId: 'p1', nombre: 'Trabajo de campo', inicio: '2026-10-01', fin: '2026-10-10', estado: 'pendiente', importSource: { importId: 'i1' } },
      { id: 'm2', proyectoId: 'p1', nombre: 'Primer avance', inicio: '2026-10-01', fin: '2026-10-05', estado: 'pendiente' },
    ],
    micros: [], bitacora: [], responsables: [],
  };
  const md = proyectoComoMarkdown(datos, 'p1', '2026-10-01');
  assert.match(md, /\*\*Primer avance\*\* _\(interna\)_/);
  assert.doesNotMatch(md, /\*\*Trabajo de campo\*\* _\(interna\)_/);
  assert.match(md, /\*\*Avance interno\*\* _\(interno\)_/);
  assert.doesNotMatch(md, /\*\*Informe final\*\* _\(interno\)_/);
});

test('proyectoComoMarkdown: lo que está por definir no lleva su fecha provisional', () => {
  const datos = { proyectos: [{ id: 'p1', nombre: 'Uno', entregables: [{ id: 'e1', nombre: 'Informe', fecha: '2026-12-30', porDefinir: true, estado: 'pendiente' }] }] };
  assert.match(proyectoComoMarkdown(datos, 'p1', '2026-12-24'), /\*\*Informe\*\*[^\n]*: fecha por definir/);
});
