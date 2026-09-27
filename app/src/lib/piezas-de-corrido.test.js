import test from 'node:test';
import assert from 'node:assert/strict';
import { piezaDeFecha, piezaPorNombre, restoDeEtiqueta } from './piezas-de-corrido.js';
import { sugerenciasDeFecha } from './fechas-naturales.js';

const personas = [
  { clase: 'persona', valor: 'r-1', etiqueta: 'Diana Rivas' },
  { clase: 'persona', valor: 'r-2', etiqueta: 'Ana Torres' },
  { clase: 'persona', valor: 'r-3', etiqueta: 'Ana María Paz' },
  { clase: 'responsable', valor: 'equipo', etiqueta: 'Equipo' },
];

test('una persona nombrada entera y sin dudas se pone al teclear espacio', () => {
  assert.equal(piezaPorNombre('Diana', personas)?.valor, 'r-1');
  assert.equal(piezaPorNombre('rivas', personas)?.valor, 'r-1');
  assert.equal(piezaPorNombre('diana rivas', personas)?.valor, 'r-1');
  assert.equal(piezaPorNombre('equipo', personas)?.valor, 'equipo');
  assert.equal(piezaPorNombre('Maria', personas)?.valor, 'r-3');
});

test('a medio escribir o con dos candidatas no se adivina', () => {
  assert.equal(piezaPorNombre('Dia', personas), null);
  assert.equal(piezaPorNombre('Ana', personas), null);
  assert.equal(piezaPorNombre('', personas), null);
  assert.equal(piezaPorNombre('Diana revisa', personas), null);
});

test('una macro del plan nombrada entera se pone; un nombre compartido espera', () => {
  const plan = [
    { clase: 'macro', valor: 'm-1', etiqueta: 'Trabajo de campo' },
    { clase: 'entregable', valor: 'e-1', etiqueta: 'Informe de trabajo de campo' },
  ];
  assert.equal(piezaPorNombre('trabajo de campo', plan)?.valor, 'm-1');
  assert.equal(piezaPorNombre('campo', plan), null);
  assert.equal(piezaPorNombre('informe', plan)?.valor, 'e-1');
});

test('una fecha o un plazo escritos enteros se ponen al teclear espacio', () => {
  const hoy = '2026-08-14';
  const opciones = (consulta) => [
    ...sugerenciasDeFecha(consulta, hoy).map((fecha) => ({ clase: 'fecha', ...fecha })),
    { clase: 'plazo', valor: 'sin-fecha', etiqueta: 'Sin fecha' },
  ];
  assert.equal(piezaDeFecha('viernes', opciones('viernes'), hoy)?.valor, '2026-08-14');
  assert.equal(piezaDeFecha('30/9', opciones('30/9'), hoy)?.valor, '2026-09-30');
  assert.equal(piezaDeFecha('sin fecha', opciones('sin fecha'), hoy)?.valor, 'sin-fecha');
  assert.equal(piezaDeFecha('vier', opciones('vier'), hoy), null);
  assert.equal(piezaDeFecha('5000', opciones('5000'), hoy), null);
});

test('lo que falta del nombre se reconoce para no duplicarlo', () => {
  assert.equal(restoDeEtiqueta('Diana', 'Diana Rivas'), 'rivas');
  assert.equal(restoDeEtiqueta('trabajo', 'Trabajo de campo'), 'de campo');
  assert.equal(restoDeEtiqueta('rivas', 'Diana Rivas'), '');
  assert.equal(restoDeEtiqueta('Diana Rivas', 'Diana Rivas'), '');
});
