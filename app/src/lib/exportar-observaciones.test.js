import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comoCsv, comoHtml, comoTabulado, rondasConObservaciones, tablaDeObservaciones } from './exportar-observaciones.js';
import { actualizarEspacio } from './espacio.js';

const entregable = {
  nombre: 'Cuestionario',
  rondas: [
    { enviadoEn: '2026-12-01T10:00:00Z', resultado: 'comentarios', cerradaEn: '2026-12-02T10:00:00Z',
      observaciones: [{ id: 'a', texto: 'Vieja', estado: 'resuelta' }] },
    { enviadoEn: '2026-12-09T10:00:00Z', resultado: 'comentarios', cerradaEn: '2026-12-10T15:00:00Z',
      observaciones: [
        { id: 'x', texto: 'Falta salto; revisar', estado: 'pendiente' },
        { id: 'y', texto: 'Tilde en "acción"', estado: 'resuelta', punto: 'ortografia', ubicacion: 'P12' },
        { id: 'z', texto: 'Rango 1 a 5', punto: 'restricciones' },
        { id: 'w', texto: 'Otra de ortografía', punto: 'ortografia' },
      ] },
    { enviadoEn: '2026-12-12T10:00:00Z' },
  ],
};
const proyecto = { nombre: 'Estudio A' };

test('elige la última ronda con observaciones y agrupa por punto', () => {
  assert.deepEqual(rondasConObservaciones(entregable).map((r) => r.n), [2, 1]);
  const tabla = tablaDeObservaciones({}, { proyecto, entregable, nombrePunto: (p) => ({ ortografia: 'Ortografía' })[p] });
  assert.equal(tabla.ronda, 2);
  assert.deepEqual(tabla.encabezado, ['Observaciones a Cuestionario', 'Estudio A, versión 2, 10 dic 2026']);
  assert.deepEqual(tabla.columnas, ['N.°', 'Punto de la pauta', 'Ubicación', 'Observación', 'Estado']);
  assert.deepEqual(tabla.filas.map((f) => f[1]), ['Ortografía', 'Ortografía', 'restricciones', 'Otras observaciones']);
  assert.deepEqual(tabla.filas[0], ['1', 'Ortografía', 'P12', 'Tilde en "acción"', 'Resuelta']);
});

test('usa la plantilla del espacio: columnas en su orden y encabezado propio', () => {
  const data = actualizarEspacio({ plantillaObservaciones: { encabezado: '{organizacion}\nSugerencias a {entregable}', columnas: ['observacion', 'numero'] } })({});
  const tabla = tablaDeObservaciones(data, { proyecto, entregable, ronda: 1 });
  assert.deepEqual(tabla.encabezado, ['Pulso', 'Sugerencias a Cuestionario']);
  assert.deepEqual(tabla.filas, [['Vieja', '1']]);
});

test('sale como tabla para pegar, CSV para Excel y HTML', () => {
  const tabla = tablaDeObservaciones({}, { proyecto, entregable });
  assert.match(comoTabulado(tabla), /\nN\.°\tPunto de la pauta\tUbicación\tObservación\tEstado\n/);
  const csv = comoCsv(tabla);
  assert.ok(csv.startsWith('﻿'));
  assert.match(csv, /"Falta salto; revisar"/);
  assert.match(csv, /"Tilde en ""acción"""/);
  assert.match(comoHtml(tabla), /<th>Observación<\/th>/);
  assert.equal(tablaDeObservaciones({}, { proyecto, entregable: { nombre: 'x' } }).filas.length, 0);
});

test('cuenta el día en la zona de la app y exporta las rondas escritas de corrido', () => {
  const viejo = {
    nombre: 'Base',
    rondas: [{ enviadoEn: '2026-12-08T10:00:00Z', resultado: 'comentarios', cerradaEn: '2026-12-10T01:00:00Z', comentarios: '- Falta etiqueta\n2) Revisar pesos' }],
  };
  assert.deepEqual(rondasConObservaciones(viejo).map((r) => r.n), [1]);
  const tabla = tablaDeObservaciones({}, { proyecto, entregable: viejo });
  assert.match(tabla.encabezado[1], /9 dic 2026/);
  assert.deepEqual(tabla.filas.map((f) => f[3]), ['Falta etiqueta', 'Revisar pesos']);
});
