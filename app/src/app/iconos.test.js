import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Cada subpestaña del riel tiene un ícono distinto del de su módulo (dueño,
// 2 oct 2026: la Bitácora repetía el del módulo Gestión del área).
const fuente = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');
const alias = Object.fromEntries([...fuente('../lib/icons.js').matchAll(/(\w+) as (Icon\w+)/g)].map((m) => [m[2], m[1]]));
const app = fuente('./App.jsx');
const bloque = (nombre) => {
  const inicio = app.indexOf(nombre);
  return Object.fromEntries([...app.slice(inicio, app.indexOf('};', inicio)).matchAll(/\s'?([\w:-]+)'?:\s*(Icon\w+),/g)].map((m) => [m[1], m[2]]));
};

test('ninguna subpestaña repite el ícono de su módulo ni el de otra subpestaña', () => {
  const modulos = bloque('const ICONO_MODULO');
  const secciones = bloque('const ICONO_SECCION');
  assert.ok(Object.keys(secciones).length > 20);
  for (const [clave, icono] of Object.entries(secciones)) {
    const modulo = clave.split(':')[0];
    assert.notEqual(alias[icono], alias[modulos[modulo]], `${clave} repite el ícono de su módulo`);
  }
  const usados = Object.values(secciones).map((icono) => alias[icono]);
  assert.equal(new Set(usados).size, usados.length, 'dos subpestañas comparten ícono');
});
