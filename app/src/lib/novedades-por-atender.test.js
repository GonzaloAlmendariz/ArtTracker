import assert from 'node:assert/strict';
import test from 'node:test';
import { repartirNovedades } from './novedades-por-atender.js';

const ronda = (resultado) => ({ n: 1, enviadoEn: '2026-12-21T15:00:00Z', resultado, comentarios: 'Falta un cuadro' });
const conEntrega = (rondas) => ({ proyectos: [{ id: 'p', nombre: 'Proyecto', entregables: [{ id: 'e', nombre: 'Informe', estado: 'en_curso', rondas }] }] });
const de = (tipo, extra = {}) => ({ id: `${tipo}-1`, en: '2026-12-21T16:00:00Z', para: 'r1', tipo, texto: 'x', objetivo: { tipo: 'entregable', id: 'e' }, ...extra });
const ids = (r) => [r.porAtender.map((n) => n.id), r.paraSaber.map((n) => n.id)];

test('sale de por atender cuando se resuelve, no cuando se lee', () => {
  const n = [de('observaciones', { leida: true }), de('visto_bueno')];
  assert.deepEqual(ids(repartirNovedades(n, conEntrega([ronda('comentarios')]))), [['observaciones-1'], ['visto_bueno-1']]);
  const reenviada = conEntrega([ronda('comentarios'), { n: 2, enviadoEn: '2026-12-22T15:00:00Z', resultado: null }]);
  assert.deepEqual(ids(repartirNovedades(n, reenviada))[0], []);
  assert.deepEqual(ids(repartirNovedades([de('para_revisar')], reenviada))[0], ['para_revisar-1']);
  assert.deepEqual(ids(repartirNovedades([de('para_revisar')], conEntrega([ronda('visto_bueno')])))[0], []);
});

test('de lo mismo se atiende una vez, y lo que ya no existe queda para saber', () => {
  const data = conEntrega([ronda('comentarios')]);
  const vieja = de('observaciones', { id: 'vieja', en: '2026-12-20T16:00:00Z' });
  assert.deepEqual(ids(repartirNovedades([vieja, de('observaciones')], data)), [['observaciones-1'], ['vieja']]);
  assert.deepEqual(ids(repartirNovedades([de('observaciones')], { proyectos: [] }))[0], []);
});

test('lo terminado por cerrar, lo propuesto y lo que se confirma', () => {
  const data = { macros: [{ id: 'm', avisoListo: { por: 'r2' }, estado: 'pendiente' }], propuestas: [{ id: 'pr', estado: 'pendiente' }] };
  const n = [
    de('terminada', { objetivo: { tipo: 'macro', id: 'm' } }), de('propuesta', { objetivo: { tipo: 'propuesta', id: 'pr' } }),
    de('recordatorio', { objetivo: { tipo: 'mensaje', id: 'x' }, leida: true }),
  ];
  assert.equal(repartirNovedades(n, data).porAtender.length, 3);
  const resuelto = { macros: [{ id: 'm', estado: 'hecha' }], propuestas: [{ id: 'pr', estado: 'aplicada' }] };
  assert.equal(repartirNovedades(n.map((x) => (x.tipo === 'recordatorio' ? { ...x, confirmada: x.en } : x)), resuelto).porAtender.length, 0);
});
