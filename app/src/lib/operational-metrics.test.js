import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OPERATIONAL_METRICS_LIMIT,
  OPERATIONAL_METRICS_STORAGE_KEY,
  completarMedicionOperativa,
  iniciarMedicionOperativa,
  registrarMedicionOperativa,
} from './operational-metrics.js';

test('mide abrir a guardar sin capturar contenido ni identificadores de dominio', () => {
  const medicion = iniciarMedicionOperativa('bitacora.registrar', 1_000);
  const buffer = completarMedicionOperativa([], medicion, 30_500);
  assert.equal(buffer[0].duracionMs, 29_500);
  assert.deepEqual(Object.keys(buffer[0]).sort(), ['completadoEn', 'duracionMs', 'inicioMs', 'operacion']);
  assert.doesNotMatch(JSON.stringify(buffer[0]), /texto|proyecto|responsable|autor/i);
});

test('una misma apertura no se registra dos veces y cancelar no requiere escribir', () => {
  const medicion = iniciarMedicionOperativa('bitacora.registrar', 1_000);
  const primera = completarMedicionOperativa([], medicion, 2_000);
  assert.strictEqual(completarMedicionOperativa(primera, medicion, 3_000), primera);
  assert.equal(iniciarMedicionOperativa('operacion.desconocida', 1_000), null);
});

test('el buffer está acotado y la persistencia local tolera almacenamiento no disponible', () => {
  let raw = null;
  const storage = {
    getItem: () => raw,
    setItem: (key, value) => { assert.equal(key, OPERATIONAL_METRICS_STORAGE_KEY); raw = value; },
  };
  for (let index = 0; index < OPERATIONAL_METRICS_LIMIT + 5; index += 1) {
    registrarMedicionOperativa(storage, iniciarMedicionOperativa('bitacora.registrar', index * 10), index * 10 + 5);
  }
  assert.equal(JSON.parse(raw).length, OPERATIONAL_METRICS_LIMIT);
  assert.equal(registrarMedicionOperativa({ getItem: () => { throw new Error('bloqueado'); } }, iniciarMedicionOperativa('bitacora.registrar', 0), 1), false);
});
