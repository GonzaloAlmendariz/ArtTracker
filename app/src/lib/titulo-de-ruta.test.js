import test from 'node:test';
import assert from 'node:assert/strict';
import { tituloDeVista } from './titulo-de-ruta.js';

test('la pestaña dice la vista y el proyecto, sin repetir', () => {
  assert.equal(tituloDeVista('Plan', 'Encuesta de satisfacción ciudadana'), 'Plan, Encuesta de satisfacción ciudadana');
  assert.equal(tituloDeVista('Hoy', null), 'Hoy');
  assert.equal(tituloDeVista('Encuesta', 'Encuesta'), 'Encuesta');
  assert.equal(tituloDeVista('', null), '');
});
