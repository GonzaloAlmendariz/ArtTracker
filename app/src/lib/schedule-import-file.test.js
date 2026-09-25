import test from 'node:test';
import assert from 'node:assert/strict';
import { leerArchivoCronograma, MENSAJE_LIBRO_ILEGIBLE } from './schedule-import-file.js';

const archivo = (nombre = 'cronograma.xlsx', bytes = 10) => ({ name: nombre, size: bytes });

test('un libro que la librería no puede leer devuelve un mensaje accionable', async () => {
  const fallaInterna = async () => { throw new TypeError('readFiles(...).then is not a function'); };
  await assert.rejects(
    () => leerArchivoCronograma(archivo(), fallaInterna),
    (error) => error.message === MENSAJE_LIBRO_ILEGIBLE && error.cause instanceof TypeError,
  );
});

test('las validaciones propias conservan su mensaje', async () => {
  await assert.rejects(() => leerArchivoCronograma(archivo('plan.pdf')), /Solo se pueden importar cronogramas de Excel/);
  await assert.rejects(() => leerArchivoCronograma(archivo('plan.xlsx', 0)), /vacío/);
});

test('un libro legible se devuelve tal cual', async () => {
  const hojas = [{ sheet: 'Hoja1', data: [['Actividad']] }];
  assert.deepEqual(await leerArchivoCronograma(archivo(), async () => hojas), hojas);
});
