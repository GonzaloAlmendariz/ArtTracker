import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// En producción el CSS de Astryx (chunk vendor) carga antes que el de la app:
// sin el orden de capas declarado en el HTML, «arttracker» quedaba por encima de
// «astryx-base» y el reset de la app (* { margin: 0 }) pegaba los diálogos
// arriba a la izquierda (revisión del 12 dic). El orden debe vivir en index.html.
test('index.html fija el orden de capas antes de cualquier hoja', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const capas = html.indexOf('@layer reset, arttracker, astryx-base, astryx-theme;');
  assert.ok(capas > 0, 'falta la declaración de capas en index.html');
  assert.ok(capas < html.indexOf('<script'), 'la declaración debe ir antes del script de entrada');
  const identidad = readFileSync(new URL('../app/arttracker-identity.css', import.meta.url), 'utf8');
  assert.ok(identidad.includes('@layer reset, arttracker, astryx-base, astryx-theme;'), 'el orden debe coincidir con arttracker-identity.css');
});

// iPhone (12 dic): un globo anclado al botón se salía por la derecha en
// Safari. En pantallas angostas los globos que se abren con un toque y los
// diálogos son hojas inferiores a todo el ancho. El recorrido real lo mide
// `npm run qa:capas-movil`; esto impide que la regla desaparezca sin aviso.
test('en iPhone los globos y diálogos son hojas inferiores a todo el ancho', () => {
  const puente = readFileSync(new URL('../app/astryx-bridge.css', import.meta.url), 'utf8');
  const movil = puente.slice(puente.indexOf('@media (max-width: 767px)'));
  assert.match(movil, /\[popover="auto"\]:popover-open\s*\{[^}]*inset:\s*auto 0 0 0 !important;[^}]*width:\s*100% !important;/);
  assert.match(movil, /dialog\.astryx-dialog:modal[^{]*\{[^}]*width:\s*100% !important;[^}]*margin:\s*auto 0 0 0 !important;/);
});
