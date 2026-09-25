import test from 'node:test';
import assert from 'node:assert/strict';
import { lineaEconomica, normalizarPropuestaEconomica, propuestaEconomicaDeProyecto } from './propuesta-economica.js';

const oportunidad = {
  id: 'op-1', nombre: 'Evaluación regional', valorEstimado: '185000',
  fechaPresentacion: '2026-06-12', fechaLimitePropuesta: '2026-06-10',
};

test('normaliza montos y fechas: lo inválido queda vacío', () => {
  assert.deepEqual(normalizarPropuestaEconomica({ montoOfertado: '-5', fechaPresentacion: '12/06/2026' }), {
    montoOfertado: null, fechaPresentacion: '', fechaLimitePropuesta: '',
  });
  assert.equal(normalizarPropuestaEconomica({ montoOfertado: '0' }).montoOfertado, 0);
  assert.deepEqual(normalizarPropuestaEconomica(null), { montoOfertado: null, fechaPresentacion: '', fechaLimitePropuesta: '' });
});

test('un proyecto convertido antes lee su propuesta de la oportunidad enlazada', () => {
  const data = { oportunidades: [oportunidad] };
  const propuesta = propuestaEconomicaDeProyecto(data, { id: 'p-1', oportunidadId: 'op-1' });
  assert.equal(propuesta.montoOfertado, 185000);
  assert.equal(propuesta.fechaPresentacion, '2026-06-12');
  assert.equal(propuesta.desdeOportunidad, true);
  assert.equal(propuesta.oportunidadNombre, 'Evaluación regional');
});

test('lo registrado en el proyecto manda, campo por campo', () => {
  const data = { oportunidades: [oportunidad] };
  const proyecto = { id: 'p-1', oportunidadId: 'op-1', propuestaEconomica: { montoOfertado: 170000 } };
  const propuesta = propuestaEconomicaDeProyecto(data, proyecto);
  assert.equal(propuesta.montoOfertado, 170000);
  assert.equal(propuesta.fechaPresentacion, '2026-06-12');
  const propio = propuestaEconomicaDeProyecto({ oportunidades: [] }, { id: 'p-2', propuestaEconomica: { montoOfertado: 90000 } });
  assert.equal(propio.desdeOportunidad, false);
  assert.equal(propio.montoOfertado, 90000);
});

test('la línea económica pone en fila ofertado, asignado, ejecutado y facturado', () => {
  const data = { oportunidades: [oportunidad] };
  const proyecto = {
    id: 'p-1', oportunidadId: 'op-1',
    presupuesto: { moneda: 'PEN', asignado: 160000, partidas: [{ id: 'a', categoria: 'campo', concepto: 'Campo', planificado: 100000, ejecutado: 42000 }] },
    desempeno: { facturaTotal: '80000', facturaCobrada: '50000' },
  };
  const linea = lineaEconomica(data, proyecto);
  assert.equal(linea.moneda, 'PEN');
  assert.deepEqual(linea.pasos.map((paso) => [paso.id, paso.monto]), [
    ['ofertado', 185000], ['asignado', 160000], ['ejecutado', 42000], ['facturado', 80000],
  ]);
  assert.equal(linea.pasos[3].cobrado, 50000);
});

test('sin datos, cada paso queda vacío en lugar de mostrar cero', () => {
  const linea = lineaEconomica({ oportunidades: [] }, { id: 'p-3' });
  assert.deepEqual(linea.pasos.map((paso) => paso.monto), [null, null, null, null]);
});
