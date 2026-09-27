import test from 'node:test';
import assert from 'node:assert/strict';
import { avisoDeError, errorConPaso } from './mensaje-error.js';

test('un texto suelto conserva el aviso genérico con el texto como detalle', () => {
  assert.deepEqual(avisoDeError('EACCES: permission denied'), {
    mensaje: 'Algo salió mal.',
    paso: 'Vuelve a intentarlo; si se repite, anota este detalle:',
    detalle: 'EACCES: permission denied',
  });
});

test('errorConPaso separa qué pasó, qué hacer y el detalle técnico', () => {
  const aviso = avisoDeError(errorConPaso('No se pudieron exportar los datos.', 'Elige otra carpeta.', new Error('disco lleno')));
  assert.deepEqual(aviso, { mensaje: 'No se pudieron exportar los datos.', paso: 'Elige otra carpeta.', detalle: 'disco lleno' });
});

test('sin error técnico el detalle queda vacío; sin entrada no hay aviso', () => {
  assert.equal(errorConPaso('A.', 'B.').detalle, '');
  assert.equal(avisoDeError(null), null);
  assert.equal(avisoDeError(''), null);
});
