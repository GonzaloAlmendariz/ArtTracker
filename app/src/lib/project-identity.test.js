import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarCodigoProyecto, normalizarNombreProyecto, validarIdentidadProyecto,
} from './project-identity.js';

test('normaliza la identidad visible sin convertir el nombre en identificador', () => {
  assert.equal(normalizarNombreProyecto('  Línea   base  '), 'Línea base');
  assert.equal(normalizarCodigoProyecto('  proy - 01  '), 'PROY - 01');
});

test('exige nombre y código y reserva el código sin distinguir caja o espacios', () => {
  const data = { proyectos: [{ id: 'p-1', nombre: 'Primero', codigo: 'QA-01' }] };
  assert.deepEqual(Object.keys(validarIdentidadProyecto(data, { nombre: ' ', codigo: '' }).errores), ['nombre', 'codigo']);
  assert.equal(validarIdentidadProyecto(data, { id: 'p-2', nombre: 'Otro', codigo: ' qa-01 ' }).valido, false);
  assert.equal(validarIdentidadProyecto(data, { id: 'p-1', nombre: 'Primero', codigo: 'qa-01' }).valido, true);
});

test('permite nombres repetidos cuando el código humano distingue los proyectos', () => {
  const data = { proyectos: [{ id: 'p-1', nombre: 'Pulso anual', codigo: 'P-2025' }] };
  assert.equal(validarIdentidadProyecto(data, { id: 'p-2', nombre: 'Pulso anual', codigo: 'P-2026' }).valido, true);
});
