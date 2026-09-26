import test from 'node:test';
import assert from 'node:assert/strict';
import { urgentesDeMiEquipo } from './bandeja.js';
import { calcularAtenciones } from './attention.js';
import { demoDataset } from './demo-dataset.js';

test('urgentesDeMiEquipo cuenta solo lo crítico y usa Mi equipo si hay perfil', () => {
  const data = demoDataset();
  const hoy = '2026-09-26';
  const todas = calcularAtenciones(data, hoy).filter((item) => item.prioridad === 'critica').length;
  const sinPerfil = urgentesDeMiEquipo({ ...data, ajustes: {} }, hoy);
  assert.equal(sinPerfil.alcance, 'todo');
  assert.equal(sinPerfil.total, todas);
  const conPerfil = urgentesDeMiEquipo(data, hoy);
  assert.ok(conPerfil.total <= todas);
});
