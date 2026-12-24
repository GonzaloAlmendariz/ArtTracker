import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoDeActividad, estaVencida } from './estado-actividad.js';

const hoy = '2026-12-23';
const espera = { de: 'Lucía (CCSS)', que: 'la autorización', desde: '2026-12-15' };

test('lo que espera a alguien de fuera no está vencido', () => {
  const a = { estado: 'pendiente', espera };
  assert.equal(estaVencida(a, '2026-12-21', hoy), false);
  assert.equal(estadoDeActividad(a, { fin: '2026-12-21', hoy }).texto, 'En espera de Lucía (CCSS)');
  const tarde = { ...a, espera: { ...espera, hasta: '2026-12-20' } };
  assert.equal(estadoDeActividad(tarde, { fin: '2026-12-21', hoy }).texto, 'Sin respuesta de Lucía');
});

test('se vence después de su último día, y deja de esperar al llegar la respuesta', () => {
  assert.equal(estadoDeActividad({ estado: 'pendiente' }, { fin: hoy, hoy }).texto, 'Pendiente');
  assert.equal(estadoDeActividad({ estado: 'en_curso' }, { fin: '2026-12-22', hoy }).texto, 'Vencida');
  assert.equal(estadoDeActividad({ estado: 'hecha' }, { fin: '2026-12-22', hoy }).clave, 'hecha');
  assert.equal(estaVencida({ estado: 'pendiente', espera: { ...espera, llegoEn: '2026-12-20' } }, '2026-12-21', hoy), true);
});
