import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

// Barra de abajo en la app instalada del iPhone (13 dic 2026). Con la barra de
// estado «black-translucent», iOS 26 entregaba una ventana más baja que la
// pantalla: la barra flotaba sobre una franja vacía o, al bajarla a mano, se
// cortaba. Se resuelve como FlowTracker: barra de estado «default» y solo CSS.
const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

test('la app instalada usa la barra de estado «default», como FlowTracker', () => {
  const pwa = leer('../../pwa/plugin.js');
  assert.match(pwa, /apple-mobile-web-app-status-bar-style', content: 'default'/);
  assert.doesNotMatch(pwa, /content: 'black-translucent'/);
});

test('la barra de abajo se apoya en el borde con CSS, sin medir con JavaScript', () => {
  const barra = leer('../components/barra-inferior.css');
  assert.match(barra, /\.barra-inferior\s*\{[^}]*bottom:\s*0;/);
  assert.match(barra, /\.barra-inferior\s*\{[^}]*env\(safe-area-inset-bottom\)/);
  assert.equal(existsSync(new URL('../app/hueco-inferior.js', import.meta.url)), false);
  for (const ruta of ['../app/theme.css', '../app/astryx-bridge.css', '../components/barra-inferior.css', '../main.jsx']) {
    assert.doesNotMatch(leer(ruta), /hueco-inferior|vigilarHuecoInferior/, ruta);
  }
});
