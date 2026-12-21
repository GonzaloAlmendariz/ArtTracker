import test from 'node:test';
import assert from 'node:assert/strict';
import { avisoDeEntrega } from './que-te-toca.js';

const hoy = '2026-12-21';
const producto = (extra) => ({ id: 'e1', nombre: 'Base', estado: 'en_curso', fecha: hoy, rondas: [], ...extra });

test('el último día para entregar se dice con todas sus letras', () => {
  assert.equal(avisoDeEntrega(producto(), hoy).texto, 'Hoy es el último día para entregarlo.');
  assert.equal(avisoDeEntrega(producto({ fecha: '2026-12-22' }), hoy).texto, 'Mañana es el último día para entregarlo.');
  assert.match(avisoDeEntrega(producto({ fecha: '2026-12-18' }), hoy).texto, /^El plazo para entregarlo venció el 18 dic\.$/);
  assert.equal(avisoDeEntrega(producto({ fecha: '2026-12-28' }), hoy), null);
});

test('sin aviso si ya lo envió, está aprobado o no tiene fecha', () => {
  assert.equal(avisoDeEntrega(producto({ rondas: [{ n: 1, enviadoEn: '2026-12-21T10:00:00Z' }] }), hoy), null);
  assert.equal(avisoDeEntrega(producto({ estado: 'aprobado' }), hoy), null);
  assert.equal(avisoDeEntrega(producto({ fecha: null }), hoy), null);
});

test('una corrección que vence hoy lo dice como corrección', () => {
  const e = producto({ fecha: '2026-12-30', rondas: [{ n: 1, enviadoEn: '2026-12-18T10:00:00Z', resultado: 'comentarios', plazoCorreccion: hoy, cerradaEn: '2026-12-19' }] });
  assert.equal(avisoDeEntrega(e, hoy).texto, 'Hoy es el último día para entregar la corrección.');
});
