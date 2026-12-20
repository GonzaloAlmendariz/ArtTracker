import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tipoDeMicro } from './tipo-micro.js';

const id = (nombre) => tipoDeMicro(nombre)?.id ?? null;

test('borrador, revisión y versión final no se confunden', () => {
  assert.equal(id('Borrador del reporte de inconsistencias'), 'borrador');
  assert.equal(id('Revisión del reporte de inconsistencias'), 'revision');
  assert.equal(id('Revisión de Gonzalo'), 'revision');
  assert.equal(id('Entrega final del reporte'), 'final');
  assert.equal(id('Versión terminada'), 'final');
  assert.equal(id('Primera versión del informe'), 'borrador');
});

test('envío, corrección y comentarios del cliente', () => {
  assert.equal(id('Entrega: base con la abierta codificada'), 'envio');
  assert.equal(id('Envío a la DAA'), 'envio');
  assert.equal(id('Comentarios de la DAA (hasta el viernes)'), 'revision');
  assert.equal(id('Ajustes con los comentarios'), 'correccion');
  assert.equal(id('Corrección de tablas'), 'correccion');
});

test('un nombre que no dice el paso no lleva tipo', () => {
  assert.equal(id('Tablas de frecuencias'), null);
  assert.equal(id(''), null);
  assert.equal(id(undefined), null);
  assert.equal(id('Pasar la revisión al equipo'), null);
});
