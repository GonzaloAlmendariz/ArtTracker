import test from 'node:test';
import assert from 'node:assert/strict';
import { iconoDeProyecto, sugerirIcono } from './icono-sugerido.js';

test('sugiere por el tema del nombre, lo específico primero', () => {
  assert.equal(sugerirIcono({ nombre: 'UNSA Hostigamiento sexual' }), 'Shield');
  assert.equal(sugerirIcono({ nombre: 'Acreditación institucional' }), 'GraduationCap');
  assert.equal(sugerirIcono({ nombre: 'ACNUR PDM CBI Protección 2026' }), 'HeartHandshake');
  assert.equal(sugerirIcono({ nombre: 'DCI Medios institucionales' }), 'Megaphone');
  assert.equal(sugerirIcono({ nombre: 'Diagnóstico de clima laboral' }), 'Building2');
});

test('sin tema reconocible, uno neutro estable según el nombre', () => {
  const a = sugerirIcono({ nombre: 'Prosecnur' });
  assert.equal(a, sugerirIcono({ nombre: 'Prosecnur' }));
  assert.notEqual(a, 'FolderKanban');
});

test('respeta el icono elegido; la carpeta genérica cuenta como no elegido', () => {
  assert.equal(iconoDeProyecto({ nombre: 'Medios', icono: 'Camera' }), 'Camera');
  assert.equal(iconoDeProyecto({ nombre: 'Medios', icono: 'FolderKanban' }), 'Megaphone');
  assert.equal(iconoDeProyecto({ nombre: 'Medios', icono: null }), null);
  assert.equal(iconoDeProyecto({ icono: 'FolderKanban' }), 'FolderKanban');
});
