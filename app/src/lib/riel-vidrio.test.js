import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Riel lateral de iPad y PC con vidrio sobrio (dueño, 13 dic 2026: «glossy
// pero elegante», «cuando es tablet o PC»). Sin desenfoque: el riel no flota.
const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

test('el riel pinta brillo, pieza activa y canto con los tokens --vidrio-riel-*', () => {
  const riel = leer('../components/RielC.jsx');
  for (const id of ['riel-brillo', 'riel-activo', 'riel-canto']) assert.match(riel, new RegExp(`id="${id}"`));
  const css = leer('../components/app-rail.css');
  assert.match(css, /\.riel-superficie-brillo\s*\{\s*fill: url\(#riel-brillo\)/);
  assert.match(css, /\.riel-superficie-activa\s*\{\s*fill: url\(#riel-activo\)/);
  assert.match(css, /\.riel-superficie-borde\s*\{[^}]*stroke: url\(#riel-canto\)/);
  assert.doesNotMatch(css, /\.app-rail[^{]*\{[^}]*backdrop-filter/);
});

test('el vidrio del riel tiene valores para claro y para oscuro, y la guía lo anota', () => {
  const claro = leer('../app/theme.css');
  const oscuro = leer('../app/dark-theme.css');
  for (const token of ['brillo-a', 'brillo-b', 'brillo-c', 'activo-luz', 'canto', 'burbuja']) {
    assert.match(claro, new RegExp(`--vidrio-riel-${token}:`));
    assert.match(oscuro, new RegExp(`--vidrio-riel-${token}:`));
  }
  const guia = leer('../../../docs/tecnico/guia-diseno.md');
  assert.match(guia, /riel lateral de ArtTracker en iPad y PC lleva un vidrio/);
});
