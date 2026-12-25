import test from 'node:test';
import assert from 'node:assert/strict';
import { carrilesQueCaben, construirLayoutMes, renglonesDe } from './calendar-month-layout.js';
import { addDays } from './domain.js';

const dias = Array.from({ length: 14 }, (_, indice) => addDays('2026-07-13', indice));
const evento = (id, fechaInicio, fechaFin) => ({ id, titulo: id, fechaInicio, fechaFin });

test('extiende un intervalo dentro de la semana en vez de repetirlo por día', () => {
  const layout = construirLayoutMes([evento('campo', '2026-07-14', '2026-07-17')], dias);

  assert.equal(layout.segmentos.length, 1);
  assert.equal(layout.carriles, 1);
  const { semana, columnaInicio, dias: duracion, carril, continuaAntes, continuaDespues } = layout.segmentos[0];
  assert.deepEqual({ semana, columnaInicio, duracion, carril, continuaAntes, continuaDespues }, {
    semana: 0,
    columnaInicio: 2,
    duracion: 4,
    carril: 0,
    continuaAntes: false,
    continuaDespues: false,
  });
});

test('divide un intervalo únicamente cuando cruza de semana y conserva su carril', () => {
  const layout = construirLayoutMes([evento('campo', '2026-07-17', '2026-07-21')], dias);

  assert.equal(layout.segmentos.length, 2);
  assert.deepEqual(layout.segmentos.map(({ semana, columnaInicio, dias: duracion, carril, continuaAntes, continuaDespues }) => ({
    semana, columnaInicio, duracion, carril, continuaAntes, continuaDespues,
  })), [
    { semana: 0, columnaInicio: 5, duracion: 3, carril: 0, continuaAntes: false, continuaDespues: true },
    { semana: 1, columnaInicio: 1, duracion: 2, carril: 0, continuaAntes: true, continuaDespues: false },
  ]);
});

test('mantiene eventos simultáneos en carriles distintos y contabiliza el exceso por día', () => {
  const eventos = ['a', 'b', 'c', 'd'].map((id) => evento(id, '2026-07-14', '2026-07-15'));
  const layout = construirLayoutMes(eventos, dias, { maxCarriles: 3 });

  assert.deepEqual(layout.segmentos.map((item) => item.carril), [0, 1, 2]);
  assert.equal(layout.carriles, 3);
  assert.deepEqual(layout.ocultos, [
    { fecha: '2026-07-14', semana: 0, columna: 2, cantidad: 1 },
    { fecha: '2026-07-15', semana: 0, columna: 3, cantidad: 1 },
  ]);
});

test('un compromiso de un día conserva una sola columna', () => {
  const layout = construirLayoutMes([evento('hito', '2026-07-20', '2026-07-20')], dias);
  const { semana, columnaInicio, dias: duracion } = layout.segmentos[0];
  assert.deepEqual({ semana, columnaInicio, duracion }, { semana: 1, columnaInicio: 1, duracion: 1 });
});

test('el mes muestra solo los carriles que caben junto al «+N más»', () => {
  const medidas = { altoCabecera: 28, altoCarril: 24, altoMas: 20 };
  // Fila de 113 px: 28 + 3×24 + 20 = 120 no entra; con dos carriles sí.
  assert.equal(carrilesQueCaben({ ...medidas, altoFila: 113 }), 2);
  assert.equal(carrilesQueCaben({ ...medidas, altoFila: 120 }), 3);
  // Nunca más del máximo, y al menos uno aunque la fila sea muy baja.
  assert.equal(carrilesQueCaben({ ...medidas, altoFila: 400 }), 3);
  assert.equal(carrilesQueCaben({ ...medidas, altoFila: 40 }), 1);
  // Sin medida todavía (primer render), el máximo de siempre.
  assert.equal(carrilesQueCaben({ ...medidas, altoFila: undefined }), 3);
});

test('altosDeSemanasMes da más alto a las semanas con eventos cuando con filas iguales cabe un solo carril', async () => {
  const { altosDeSemanasMes } = await import('./calendar-month-layout.js');
  const medidas = { altoTotal: 488, altoCabecera: 28, altoCarril: 24, altoMas: 20, altoMinimo: 34 };
  const { pesos, carriles } = altosDeSemanasMes({ demanda: [1, 0, 3, 4, 3, 2], ...medidas });
  assert.ok(Math.abs(pesos.reduce((a, b) => a + b, 0) - 488) < 1);
  assert.ok(pesos[1] < pesos[3]);
  assert.ok(carriles[3] >= 2);
  assert.ok(pesos.every((alto) => alto >= 34));
});

test('altosDeSemanasMes deja filas iguales si a todas les alcanza', async () => {
  const { altosDeSemanasMes } = await import('./calendar-month-layout.js');
  const { pesos, carriles } = altosDeSemanasMes({ demanda: [1, 0, 3, 2, 3, 2], altoTotal: 660, altoCabecera: 28, altoCarril: 24, altoMas: 20 });
  assert.ok(Math.max(...pesos) - Math.min(...pesos) < 0.1);
  assert.deepEqual(carriles, [1, 1, 3, 2, 3, 2]);
});

test('altosDeSemanasMes encoge las semanas vacías para que la semana llena muestre todo', async () => {
  const { altosDeSemanasMes } = await import('./calendar-month-layout.js');
  const { pesos, carriles } = altosDeSemanasMes({ demanda: [0, 0, 3, 9, 7], altoTotal: 736, altoCabecera: 28, altoCarril: 24, altoMas: 20, altoMinimo: 48 });
  assert.deepEqual(carriles, [1, 1, 3, 9, 7]);
  assert.ok(pesos[0] < pesos[2] && pesos[2] < pesos[3]);
});

test('altosDeSemanasMes no deja una semana con eventos más baja que su cabecera y un carril', async () => {
  const { altosDeSemanasMes } = await import('./calendar-month-layout.js');
  const { pesos } = altosDeSemanasMes({ demanda: [1, 3, 3, 3, 3, 3], altoTotal: 460, altoCabecera: 28, altoCarril: 24, altoMas: 20, altoMinimo: Number.NaN });
  assert.ok(pesos[0] >= 52);
  assert.ok(Math.abs(pesos.reduce((a, b) => a + b, 0) - 460) < 1);
});

test('cuenta los renglones que pide un nombre, sin pasar del máximo', () => {
  const medir = (texto) => texto.length;
  assert.equal(renglonesDe('Piloto', 10, medir), 1);
  assert.equal(renglonesDe('Control de calidad', 10, medir), 2);
  assert.equal(renglonesDe('Retroalimentación', 10, medir), 2);
  assert.equal(renglonesDe('Control de calidad de la primera semana de campo', 10, medir), 3);
  assert.equal(renglonesDe('Piloto', 0, medir), 1);
});
