import test from 'node:test';
import assert from 'node:assert/strict';
import { correrBarra, diasDeArrastre, velocidadDeBorde } from './arrastre-cronograma.js';
import { rangoMicro } from './domain.js';

const micro = (fecha, dias) => ({ kind: 'micro', fecha, dias, ...rangoMicro({ fecha, dias }) });

test('la barra va con el puntero: no espera al día siguiente', () => {
  const barra = { modo: 'mover', ini: 10, fin: 11, totalDias: 90, diaW: 40 };
  for (const avance of [0, 7, 60, 79, 81, 100, 133]) {
    assert.deepEqual(correrBarra({ ...barra, avance }), { izq: avance, der: avance });
  }
});

test('la barra se queda en el borde de las fechas que se ven', () => {
  const barra = { ini: 10, fin: 11, totalDias: 90, diaW: 40 };
  assert.deepEqual(correrBarra({ ...barra, modo: 'mover', avance: -900 }), { izq: -400, der: -400 });
  assert.deepEqual(correrBarra({ ...barra, modo: 'mover', avance: 9000 }), { izq: 3120, der: 3120 });
});

test('una barra que empieza antes o termina después de lo que se ve también va con el puntero', () => {
  const barra = { modo: 'mover', totalDias: 90, diaW: 40 };
  assert.deepEqual(correrBarra({ ...barra, ini: -9, fin: 10, avance: -200 }), { izq: -200, der: -200 });
  assert.deepEqual(correrBarra({ ...barra, ini: 70, fin: 89, sigue: true, avance: 200 }), { izq: 200, der: 200 });
});

test('al ajustar un lado no baja de un día ni pasa de su tope', () => {
  const barra = { ini: 10, fin: 12, totalDias: 90, diaW: 40 };
  assert.deepEqual(correrBarra({ ...barra, modo: 'izq', avance: 500 }), { izq: 80, der: 0 });
  assert.deepEqual(correrBarra({ ...barra, modo: 'der', avance: -500 }), { izq: 0, der: -80 });
  assert.deepEqual(correrBarra({ ...barra, modo: 'der', avance: 500, tope: 15 }), { izq: 0, der: 120 });
});

test('mover cuenta días de calendario; alargar una micro, días de trabajo', () => {
  const viernes = micro('2026-12-11', 1);
  assert.equal(diasDeArrastre(viernes, 'mover', 119, 40), 3);
  assert.equal(diasDeArrastre(viernes, 'der', 120, 40), 1); // hasta el lunes 14
  assert.equal(diasDeArrastre(viernes, 'der', 40, 40), 0); // el sábado no suma
  assert.equal(diasDeArrastre(viernes, 'der', 4000, 40), 3); // cuatro días como mucho
  assert.equal(diasDeArrastre(micro('2026-12-08', 3), 'der', -4000, 40), -2);
});

test('el cronograma avanza solo cerca del borde y hacia donde va el gesto', () => {
  const zona = { izquierda: 300, derecha: 1300, desde: 800 };
  assert.equal(velocidadDeBorde({ ...zona, x: 1000 }), 0);
  assert.ok(velocidadDeBorde({ ...zona, x: 1290 }) > velocidadDeBorde({ ...zona, x: 1260 }));
  assert.ok(velocidadDeBorde({ ...zona, x: 310 }) < 0);
  // Una barra que ya estaba junto al borde.
  assert.equal(velocidadDeBorde({ ...zona, desde: 1290, x: 1292 }), 0);
  assert.equal(velocidadDeBorde({ ...zona, desde: 1290, x: 1270 }), 0);
});
