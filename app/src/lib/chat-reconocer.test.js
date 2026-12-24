import test from 'node:test';
import assert from 'node:assert/strict';
import { reconocer } from './chat-reconocer.js';
import { ponerPieza, textoConPiezas } from './chat-piezas.js';

const hoy = '2026-12-23'; // miércoles
const personas = [{ id: 'u1', nombre: 'Andrea Torres' }, { id: 'u2', nombre: 'Bruno Vidal' }, { id: 'u3', nombre: 'Bruno Salas' }, { id: 'u4', nombre: 'Marco Ríos' }];
const proyectos = [
  { id: 'p1', nombre: 'Estudio Norte', entregables: [{ id: 'e1', nombre: 'Informe final' }, { id: 'e2', nombre: 'Base codificada' }, { id: 'e3', nombre: 'Informe de avance' }, { id: 'e9', nombre: 'Tabulados', estado: 'entregado' }] },
  { id: 'p2', nombre: 'Estudio Sur', entregables: [{ id: 'e4', nombre: 'Informe final' }, { id: 'e5', nombre: 'Libro de códigos' }] },
];
const leer = (texto, extra = {}) => reconocer(texto, texto.length, { personas, proyectos, hoy, ...extra });

test('una persona por su nombre de pila, solo si es una', () => {
  assert.deepEqual(leer('Hola Andrea').opcion, { clase: 'persona', valor: 'u1', etiqueta: 'Andrea', completa: 'Andrea Torres' });
  assert.equal(leer('hola andrea').opcion.etiqueta, 'Andrea');
  assert.equal(leer('Hola Bruno'), null, 'hay dos');
  assert.equal(leer('Hola Bruno Vidal').opcion.valor, 'u2');
  assert.equal(leer('Hola And'), null, 'todavía no es el nombre');
  assert.equal(leer('Hola Andrea', { yo: 'u1' }), null, 'no se nombra a quien escribe');
});

test('fechas dichas: el día por su nombre lleva la fecha al lado', () => {
  assert.deepEqual(leer('para el viernes').opcion, { clase: 'fecha', valor: '2026-12-25', etiqueta: 'viernes 25 dic', completa: 'viernes 25 dic' });
  assert.equal(leer('para el 30 ').opcion.valor, '2026-12-30');
  assert.equal('para el 30 '.slice(leer('para el 30 ').desde), '30 ', 'el artículo se queda');
  assert.equal(leer('para el 30/12 ').opcion.valor, '2026-12-30');
  assert.equal(leer('para el 2'), null, 'puede ser 28: se espera');
  assert.equal(leer('para el 30'), null);
  assert.equal(leer('para el 30', { enPausa: true }).opcion.valor, '2026-12-30', 'tras una pausa ya está completa');
  assert.equal(leer('son 30'), null, 'un número suelto no es una fecha');
  assert.equal(leer('lo vimos ayer'), null, 'lo que ya pasó no se ofrece');
});

test('una entrega: dos palabras de su nombre, o el nombre entero', () => {
  assert.equal(leer('falta la base codificada').opcion.valor, 'p1/e2');
  assert.equal(leer('falta la codificada', { proyectoId: 'p1' }), null, 'una sola palabra puede ser cualquier cosa');
  assert.equal(leer('falta la codificada'), null);
  assert.equal(leer('informe de avance', { proyectoId: 'p1' }).opcion.valor, 'p1/e3');
  assert.equal(leer('el informe', { proyectoId: 'p1' }), null, 'hay dos informes');
  assert.equal(leer('el informe final', { proyectoId: 'p1' }).opcion.valor, 'p1/e1');
  assert.equal(leer('el informe final'), null, 'dos proyectos lo tienen');
  assert.equal(leer('los tabulados', { proyectoId: 'p1' }), null, 'ya se entregó');
});

test('no se ofrece a mitad de palabra, tras un signo ni lo ya puesto', () => {
  assert.equal(reconocer('Andreas', 6, { personas, proyectos, hoy }), null);
  assert.equal(leer('Andrea,'), null);
  const r = leer('Hola Andrea');
  const puesto = ponerPieza('Hola Andrea', r, r.opcion);
  assert.equal(puesto.texto, 'Hola Andrea ');
  assert.equal(textoConPiezas(puesto.texto, [puesto.pieza]), 'Hola @[Andrea](persona:u1) ');
  assert.equal(leer(`${puesto.texto}y Andrea`, { piezas: [puesto.pieza] }), null);
});

test('un espacio después sigue ofreciéndolo y no lo duplica', () => {
  const r = leer('para el viernes ');
  assert.equal(ponerPieza('para el viernes ', r, r.opcion).texto, 'para el viernes 25 dic ');
});
