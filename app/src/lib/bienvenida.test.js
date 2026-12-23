import test from 'node:test';
import assert from 'node:assert/strict';
import { debeMostrarBienvenida, cifrasBienvenida, fechaLarga, primerNombre, saludoPorHora } from './bienvenida.js';

test('el saludo cambia con la hora', () => {
  assert.equal(saludoPorHora(8), 'Buenos días');
  assert.equal(saludoPorHora(12), 'Buenas tardes');
  assert.equal(saludoPorHora(18), 'Buenas tardes');
  assert.equal(saludoPorHora(19), 'Buenas noches');
  assert.equal(saludoPorHora(2), 'Buenas noches');
});

test('sale solo la primera vez y las pruebas automáticas no la ven', () => {
  assert.equal(debeMostrarBienvenida(), true);
  assert.equal(debeMostrarBienvenida({ vista: true }), false);
  assert.equal(debeMostrarBienvenida({ automatico: true }), false);
  assert.equal(debeMostrarBienvenida({ vista: true, automatico: true, forzada: true }), true);
});

test('lo que toca hoy va en cifras, sin las que están en cero', () => {
  const dia = (a, h, c, total = a + h + c) => ({ grupos: { atrasado: Array(a), hoy: Array(h), curso: Array(c) }, total });
  assert.deepEqual(cifrasBienvenida(dia(1, 2, 3)).map((c) => [c.etiqueta, c.valor]), [['Atrasado', 1], ['Hoy', 2], ['En curso', 3]]);
  assert.deepEqual(cifrasBienvenida(dia(0, 1, 0)).map((c) => c.etiqueta), ['Hoy']);
  assert.deepEqual(cifrasBienvenida(dia(0, 0, 0)), []);
  assert.deepEqual(cifrasBienvenida(null), []);
});

test('nombre y fecha', () => {
  assert.equal(primerNombre('  Ana María Ruiz '), 'Ana');
  assert.equal(primerNombre(null), '');
  assert.match(fechaLarga('2026-12-18'), /^Viernes,? 18 de diciembre$/);
});
