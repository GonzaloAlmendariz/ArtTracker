import test from 'node:test';
import assert from 'node:assert/strict';
import { filaDeTexto, filaVacia, filasDePegado, leerFila } from './filas-por-anotar.js';
import { leerLineasEntregables } from './lo-que-entregamos.js';

const leer = (t) => leerLineasEntregables(t, { hoy: '2026-12-25', fechaFinal: '2027-06-30' });

test('lo entendido pasa a la fila y el texto queda con el nombre', () => {
  const fila = filaDeTexto(filaVacia('Producto 2: Informe final (interno), 15/03'), leer);
  assert.deepEqual([fila.texto, fila.referencia, fila.paraQuien, fila.fecha], ['Informe final', 'Producto 2', 'interno', '2027-03-15']);
  // Volver a leerla no pierde nada, y lo corregido a mano manda.
  assert.deepEqual(filaDeTexto(fila, leer), fila);
  assert.equal(leerFila({ ...fila, fecha: null, paraQuien: 'cliente' }, leer).fecha, null);
});

test('una lista pegada se reparte, sin filas vacías', () => {
  assert.deepEqual(filasDePegado('1. Base de datos 20/03\n\n2. Presentación de resultados\n', leer).map((f) => [f.texto, f.fecha]), [['Base de datos', '2027-03-20'], ['Presentación de resultados', null]]);
  assert.equal(leerFila(filaVacia('   '), leer), null);
});
