// Criterios generales para cualquier cambio de diseño (dueño, 13 dic 2026),
// en la guía de diseño común.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const guia = readFileSync(new URL('../../../docs/tecnico/guia-diseno.md', import.meta.url), 'utf8');

test('la guía trae los cuatro grupos de criterios para cada cambio de diseño', () => {
  assert.match(guia, /## 10\. Criterios para cada cambio de diseño/);
  for (const titulo of [
    '### Antes de tocar código',
    '### Qué se puede comprobar en el entorno de trabajo y qué no',
    '### Cuántos intentos antes de parar',
    '### Antes de unir un PR',
  ]) assert.ok(guia.includes(titulo), `falta «${titulo}»`);
  assert.match(guia, /Al segundo intento fallido, parar/);
  assert.match(guia, /Quitar la causa antes que compensarla/);
});
