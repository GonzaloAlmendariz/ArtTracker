import test from 'node:test';
import assert from 'node:assert/strict';
import { debeMostrarBienvenida, fechaLarga, fraseBienvenida, primerNombre, saludoPorHora } from './bienvenida.js';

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

test('la frase del día se lee de un vistazo', () => {
  const dia = (a, h, c, total = a + h + c) => ({ grupos: { atrasado: Array(a), hoy: Array(h), curso: Array(c) }, total });
  assert.equal(fraseBienvenida(dia(1, 2, 3)), 'Tienes 1 con atraso, 2 para hoy y 3 en curso.');
  assert.equal(fraseBienvenida(dia(0, 1, 0)), 'Tienes 1 para hoy.');
  assert.equal(fraseBienvenida(dia(0, 0, 0, 4)), 'Hoy no vence nada tuyo.');
  assert.equal(fraseBienvenida(dia(0, 0, 0)), 'No tienes pendientes por ahora.');
  assert.equal(fraseBienvenida(null), 'No tienes pendientes por ahora.');
});

test('nombre y fecha', () => {
  assert.equal(primerNombre('  Ana María Ruiz '), 'Ana');
  assert.equal(primerNombre(null), '');
  assert.match(fechaLarga('2026-12-18'), /^Viernes,? 18 de diciembre$/);
});
