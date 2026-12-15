import test from 'node:test';
import assert from 'node:assert/strict';
import { anotarPautaEnRonda, guardarPauta, pautaDeEntregable, pautaMarcada, pautasDe, textoPauta } from './pautas-revision.js';
import { normalizarRondas } from './revision.js';

const datos = (extra = {}) => ({
  proyectos: [{ id: 'p-1', entregables: [{ id: 'e-1', nombre: 'Informe', tipo: 'informe', rondas: [{ n: 1, enviadoEn: '2026-12-10T15:00:00Z' }, { n: 2, enviadoEn: '2026-12-12T15:00:00Z' }] }] }],
  ...extra,
});

test('sin nada guardado vale la pauta de partida de cada tipo', () => {
  const pautas = pautasDe(datos());
  assert.ok(pautas.informe.length >= 3);
  assert.deepEqual(pautas.otro, []);
  assert.equal(pautaDeEntregable(datos(), { tipo: null }).length, 0);
});

test('guardar reemplaza la pauta de un tipo; vacía la quita', () => {
  let d = guardarPauta({ tipoId: 'informe', puntos: ['  Revisar cifras ', 'Revisar cifras', ''] })(datos());
  assert.deepEqual(pautasDe(d).informe, ['Revisar cifras']);
  assert.equal(guardarPauta({ tipoId: 'informe', puntos: ['Revisar cifras'] })(d), d, 'sin cambios no toca nada');
  d = guardarPauta({ tipoId: 'informe', puntos: [] })(d);
  assert.deepEqual(pautasDe(d).informe, []);
});

test('lo marcado queda en la última versión y se resume', () => {
  const pauta = pautaMarcada(['A', 'B', 'C'], ['A', 'C']);
  const d = anotarPautaEnRonda({ proyectoId: 'p-1', entregableId: 'e-1', pauta })(datos());
  const rondas = normalizarRondas(d.proyectos[0].entregables[0].rondas);
  assert.equal(rondas[0].pauta, undefined);
  assert.deepEqual(rondas[1].pauta, [{ texto: 'A', ok: true }, { texto: 'B', ok: false }, { texto: 'C', ok: true }]);
  assert.equal(textoPauta(rondas[1]), '2 de 3 puntos de la pauta');
  assert.equal(textoPauta({ pauta: pautaMarcada(['A'], ['A']) }), 'Pauta revisada completa');
});
