import test from 'node:test';
import assert from 'node:assert/strict';
import { feriadosPeru, feriadosPeruEntre } from './feriados-peru.js';

test('calcula Semana Santa y los feriados fijos de 2026', () => {
  const feriados = feriadosPeru(2026);
  const nombre = (fecha) => feriados.find((item) => item.fecha === fecha)?.nombre;
  assert.equal(nombre('2026-04-02'), 'Jueves Santo');
  assert.equal(nombre('2026-04-03'), 'Viernes Santo');
  assert.equal(nombre('2026-10-08'), 'Combate de Angamos');
  assert.equal(nombre('2026-12-09'), 'Batalla de Ayacucho');
  assert.equal(feriados.length, 16);
  assert.equal(feriadosPeru(2025).find((item) => item.nombre === 'Viernes Santo').fecha, '2025-04-18');
});

test('respeta el año en que un feriado empezó a regir', () => {
  assert.ok(!feriadosPeru(2021).some((item) => item.nombre === 'Batalla de Ayacucho'));
  assert.ok(!feriadosPeru(2023).some((item) => item.nombre === 'Batalla de Junín'));
});

test('filtra los feriados dentro de un periodo, incluso entre dos años', () => {
  assert.deepEqual(feriadosPeruEntre('2026-09-01', '2026-12-04').map((item) => item.fecha), ['2026-10-08', '2026-11-01']);
  assert.deepEqual(feriadosPeruEntre('2026-12-20', '2027-01-02').map((item) => item.fecha), ['2026-12-25', '2027-01-01']);
  assert.deepEqual(feriadosPeruEntre('2026-05-02', '2026-05-01'), []);
});
