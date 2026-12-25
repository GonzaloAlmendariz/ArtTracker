import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from './demo-dataset.js';
import { fechasDeEvento } from './domain.js';
import { omitirFechaDeEvento, pasarFechaDeEvento, updEvento } from './mutators.js';
import { reunionQueToca } from './insumo-reunion.js';
import { cambiarReunion, reunionDeHoy, reunionEnSuDia, reunionSinNotas } from './reunion-semanal.js';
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
    assert.deepEqual(toca.sinTrabajo, { motivo: 'Feriado', propuesta: '2026-12-30' });
    const pasada = cambiarReunion({ original: LUNES, fecha: '2026-12-30' })(d);
    for (const hoy of ['2026-12-24', '2026-12-29', '2026-12-30']) assert.equal(reunionQueToca(pasada, hoy).fecha, '2026-12-30', hoy);
    assert.equal(reunionQueToca(pasada, '2026-12-31').fecha, '2027-01-04');
    assert.equal(reunionQueToca(pasada, '2026-12-24').sinTrabajo, undefined);
    assert.equal(reunionQueToca(cambiarReunion({ original: LUNES, fecha: null })(d), '2026-12-24').fecha, '2027-01-04');
    assert.equal(reunionQueToca(reunionEnSuDia(LUNES)(pasada), '2026-12-24').fecha, LUNES);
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

test('la semana que se pasó a otro día sigue con la serie si esta se corre, y se puede eliminar en su día nuevo', () => {
  const serie = { id: 'e1', titulo: 'Reunión', proyectoId: null, fecha: '2026-12-07', horaInicio: '10:00', horaFin: '11:00', recurrencia: 'semanal', recurrenciaHasta: '2026-12-28', excepciones: { '2026-12-14': '2026-12-15' } };
  const de = (d) => d.eventos.map((e) => fechasDeEvento(e));
  const data = { ...base, eventos: [serie] };
  assert.deepEqual(de(data), [['2026-12-07', '2026-12-15', '2026-12-21', '2026-12-28']]);
  assert.deepEqual(de(updEvento('e1', { fecha: '2026-12-08', recurrenciaHasta: '2026-12-29' })(data)), [['2026-12-08', '2026-12-16', '2026-12-22', '2026-12-29']]);
  assert.deepEqual(de(omitirFechaDeEvento('e1', '2026-12-15')(data)), [['2026-12-07', '2026-12-21', '2026-12-28']]);
  assert.deepEqual(de(pasarFechaDeEvento('e1', '2026-12-21', { fecha: '2026-12-22' })(data)).flat().sort(), ['2026-12-07', '2026-12-15', '2026-12-22', '2026-12-28']);
});

test('mover la única fecha que queda de una serie no trae de vuelta las que se quitaron', () => {
  const serie = { id: 'e1', titulo: 'Taller', proyectoId: null, fecha: '2026-12-07', recurrencia: 'semanal', recurrenciaHasta: '2026-12-21', fechasOmitidas: ['2026-12-14', '2026-12-21'] };
  for (const alcance of ['esta', 'siguientes']) {
    const d = pasarFechaDeEvento('e1', '2026-12-07', { fecha: '2026-11-30', alcance })({ ...base, eventos: [serie] });
    assert.deepEqual(d.eventos.map((e) => fechasDeEvento(e)), [['2026-11-30']]);
  }
  const quedaLaUltima = { ...serie, fechasOmitidas: ['2026-12-07', '2026-12-14'] };
  const d = pasarFechaDeEvento('e1', '2026-12-21', { fecha: '2026-12-16' })({ ...base, eventos: [quedaLaUltima] });
  assert.deepEqual(d.eventos.map((e) => fechasDeEvento(e)), [['2026-12-16']]);
});

test('la reunión sale en Hoy solo su día, con lo que hay por conversar, hasta que tiene notas o se salta', () => {
  const d = demoDataset({ hoy: LUNES });
  const sinLasDeHoy = { ...d, bitacora: d.bitacora.filter((n) => n.fecha < LUNES) };
  const r = reunionDeHoy(sinLasDeHoy, LUNES);
  assert.equal(r.original, LUNES);
  assert.ok(r.porConversar > 0);
  assert.equal(reunionDeHoy(sinLasDeHoy, '2026-12-29'), null);
  assert.equal(reunionDeHoy(cambiarReunion({ original: LUNES, fecha: null })(sinLasDeHoy), LUNES), null);
  assert.equal(reunionDeHoy({ ...sinLasDeHoy, feriados: [{ fecha: LUNES }] }, LUNES), null);
  assert.equal(reunionDeHoy(conReunion(sinLasDeHoy, LUNES), LUNES), null);
});
