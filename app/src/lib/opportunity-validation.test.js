import test from 'node:test';
import assert from 'node:assert/strict';
import { validarOportunidad } from './opportunity-validation.js';

test('normaliza nombre, cliente y monto de una oportunidad válida', () => {
  const resultado = validarOportunidad({
    nombre: '  Pulso   anual ', cliente: '  Cliente ', valorEstimado: ' 1200 ',
    fechaIdentificada: '2026-07-01', fechaPresentacion: '2026-07-10', fechaEntregaEstimada: '2026-08-01',
  });
  assert.equal(resultado.valido, true);
  assert.equal(resultado.valor.nombre, 'Pulso anual');
  assert.equal(resultado.valor.cliente, 'Cliente');
  assert.equal(resultado.valor.valorEstimado, '1200');
});

test('rechaza identidad vacía, fechas imposibles o invertidas y monto negativo', () => {
  const resultado = validarOportunidad({
    nombre: '', cliente: ' ', valorEstimado: '-1', fechaIdentificada: '2026-02-30',
    fechaPresentacion: '2026-08-02', fechaEntregaEstimada: '2026-08-01',
  });
  assert.equal(resultado.valido, false);
  assert.deepEqual(new Set(Object.keys(resultado.errores)), new Set([
    'nombre', 'cliente', 'fechaIdentificada', 'fechaEntregaEstimada', 'valorEstimado',
  ]));
});
