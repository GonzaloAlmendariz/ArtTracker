import test from 'node:test';
import assert from 'node:assert/strict';
import { buscarIconos, migrarIcono } from './iconos-proyecto.js';

test('migra iconos legados sin aceptar rutas o valores arbitrarios', () => {
  assert.equal(migrarIcono('📞'), 'Phone');
  assert.equal(migrarIcono('♀️'), 'PersonStanding');
  assert.equal(migrarIcono('FolderKanban'), 'FolderKanban');
  assert.equal(migrarIcono('../folder-kanban'), null);
  assert.equal(migrarIcono(''), null);
});

test('el buscador del catálogo conserva sinónimos en español', () => {
  const catalogo = { Phone: {}, Smartphone: {}, School: {}, MapPin: {} };
  assert.deepEqual(buscarIconos(catalogo, 'teléfono'), ['Phone', 'Smartphone']);
  assert.deepEqual(buscarIconos(catalogo, 'escuela'), ['School']);
  assert.deepEqual(buscarIconos(catalogo, 'mapa'), ['MapPin']);
});

test('nombreDeIcono: en español para la selección curada y por sinónimo', async () => {
  const { nombreDeIcono } = await import('./iconos-proyecto.js');
  assert.equal(nombreDeIcono('ClipboardList'), 'Encuesta');
  assert.equal(nombreDeIcono('Smartphone'), 'Celular');
  assert.equal(nombreDeIcono('Zzzz'), 'zzzz');
});
