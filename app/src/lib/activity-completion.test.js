import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EJECUTORES_REALIZACION,
  leerRealizacionActividad,
  normalizarRealizacion,
} from './activity-completion.js';
import { migrarDatos } from './domain.js';

const confirmadoEn = '2026-07-20T18:30:00.000Z';

test('normaliza una realización de Pulso con responsables únicos y permitidos', () => {
  assert.deepEqual(normalizarRealizacion({
    ejecutor: EJECUTORES_REALIZACION.PULSO,
    responsableIds: ['r-1', 'r-1', 'r-2', 'r-ajeno'],
    confirmadoEn,
  }, { responsablesPermitidos: new Set(['r-1', 'r-2']) }), {
    ejecutor: 'pulso',
    responsableIds: ['r-1', 'r-2'],
    confirmadoEn,
  });
});

test('una realización del cliente no conserva responsables internos', () => {
  assert.deepEqual(normalizarRealizacion({
    ejecutor: EJECUTORES_REALIZACION.CLIENTE,
    responsableIds: ['r-1'],
    confirmadoEn,
  }), {
    ejecutor: 'cliente',
    responsableIds: [],
    confirmadoEn,
  });
});

test('rechaza realizaciones incompletas y no proyecta metadata en actividades abiertas', () => {
  assert.equal(normalizarRealizacion({ ejecutor: 'pulso', responsableIds: [], confirmadoEn }), null);
  assert.equal(normalizarRealizacion({ ejecutor: 'otro', responsableIds: ['r-1'], confirmadoEn }), null);
  assert.equal(normalizarRealizacion({ ejecutor: 'cliente', responsableIds: [], confirmadoEn: '20/07/2026' }), null);
  assert.equal(leerRealizacionActividad({
    estado: 'pendiente', realizacion: { ejecutor: 'cliente', responsableIds: [], confirmadoEn },
  }), null);
});

test('la migración de datos conserva la autoría persistida de una actividad realizada', () => {
  const realizacion = { ejecutor: 'pulso', responsableIds: ['r-1'], confirmadoEn };
  const migrado = migrarDatos({
    version: 6,
    responsables: [{ id: 'r-1', nombre: 'Ana', estado: 'activo' }],
    proyectos: [{ id: 'p-1', estado: 'activo' }],
    macros: [{ id: 'm-1', proyectoId: 'p-1', estado: 'hecha', realizacion }],
  });
  assert.deepEqual(migrado.macros[0].realizacion, realizacion);
});
