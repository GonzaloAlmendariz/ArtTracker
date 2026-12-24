import test from 'node:test';
import assert from 'node:assert/strict';
import { fechasDeEvento } from './domain.js';
import { cambiarReunion, reunionEnFeriado, reunionQueToca, reunionSinNotas } from './reunion-semanal.js';
import { camposEventoEstatus } from './reunion-estatus.js';

const base = { proyectos: [], macros: [], micros: [], responsables: [], bitacora: [], eventos: [], ajustes: {} };
const conSerie = { ...base, eventos: [{ id: 'ev', ...camposEventoEstatus({ fecha: '2026-12-07' }) }] };
const conReunion = (d, fecha) => ({ ...d, bitacora: [...d.bitacora, { id: `n-${fecha}`, tipo: 'reunion', reunionId: `r-${fecha}`, proyectoId: 'p', fecha, texto: 'x' }] });
const LUNES = '2026-12-28';

test('la reunión que toca es la de hoy o la próxima, según la serie o Ajustes', () => {
  for (const d of [base, conSerie]) {
    assert.equal(reunionQueToca(d, '2026-12-22').fecha, LUNES);
    assert.equal(reunionQueToca(d, LUNES).fecha, LUNES);
    assert.equal(reunionQueToca(d, '2026-12-29').fecha, '2027-01-04');
  }
});

test('una reunión en feriado se pasa al siguiente día de trabajo o se salta', () => {
  for (const d of [base, conSerie].map((x) => ({ ...x, feriados: [{ fecha: LUNES, nombre: 'Feriado' }, { fecha: '2026-12-29', nombre: '' }] }))) {
    const toca = reunionQueToca(d, '2026-12-24');
    assert.deepEqual(reunionEnFeriado(d, toca), { original: LUNES, fecha: LUNES, nombre: 'Feriado', otro: '2026-12-30' });
    const pasada = cambiarReunion({ original: LUNES, fecha: '2026-12-30' })(d);
    for (const hoy of ['2026-12-24', '2026-12-29', '2026-12-30']) assert.equal(reunionQueToca(pasada, hoy).fecha, '2026-12-30', hoy);
    assert.equal(reunionQueToca(pasada, '2026-12-31').fecha, '2027-01-04');
    assert.equal(reunionEnFeriado(pasada, reunionQueToca(pasada, '2026-12-24')), null);
    assert.equal(reunionQueToca(cambiarReunion({ original: LUNES, fecha: null })(d), '2026-12-24').fecha, '2027-01-04');
    assert.equal(reunionQueToca(cambiarReunion({ original: LUNES, fecha: LUNES })(pasada), '2026-12-24').fecha, LUNES);
  }
});

test('el calendario muestra la serie con la semana que se pasó o se saltó', () => {
  const [pasada] = cambiarReunion({ original: LUNES, fecha: '2026-12-30' })(conSerie).eventos;
  assert.deepEqual(fechasDeEvento(pasada).slice(0, 5), ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-30', '2027-01-04']);
  const [saltada] = cambiarReunion({ original: LUNES, fecha: null })(conSerie).eventos;
  assert.deepEqual(fechasDeEvento(saltada).slice(2, 4), ['2026-12-21', '2027-01-04']);
});

test('la reunión del lunes que no se anotó se pregunta hasta el miércoles', () => {
  const d = conReunion(conSerie, '2026-12-21');
  assert.equal(reunionSinNotas(d, LUNES), null);
  assert.equal(reunionSinNotas(d, '2026-12-29').fecha, LUNES);
  assert.equal(reunionSinNotas(d, '2026-12-30').fecha, LUNES);
  assert.equal(reunionSinNotas(d, '2026-12-31'), null);
  assert.equal(reunionSinNotas(conReunion(d, LUNES), '2026-12-29'), null, 'ya tiene notas');
  assert.equal(reunionSinNotas(cambiarReunion({ original: LUNES, fecha: null })(d), '2026-12-29'), null, 'no hubo');
  assert.equal(reunionSinNotas({ ...d, feriados: [{ fecha: LUNES }] }, '2026-12-29'), null, 'fue feriado');
  assert.equal(reunionSinNotas(conSerie, '2026-12-29'), null, 'todavía no se usan las reuniones');
});
