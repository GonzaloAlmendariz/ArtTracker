import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { huecoInferior, altoDePantalla, hayVaiven, HUECO_MAXIMO, VAIVEN_MS } from './hueco-inferior.js';

// Captura del dueño (12 dic, iPhone, app instalada): la pantalla mide 852 px,
// la ventana 793 y la barra de estado 59. Faltan 59 px abajo.
test('en la app instalada mide lo que falta hasta el borde de abajo', () => {
  assert.equal(huecoInferior({ instalada: true, pantallaAlto: 852, ventanaAlto: 793, margenSuperior: 59 }), 59);
});

test('sin la falla, en Safari o sin margen arriba no toca nada', () => {
  assert.equal(huecoInferior({ instalada: true, pantallaAlto: 852, ventanaAlto: 852, margenSuperior: 59 }), 0);
  assert.equal(huecoInferior({ instalada: false, pantallaAlto: 852, ventanaAlto: 700, margenSuperior: 59 }), 0);
  assert.equal(huecoInferior({ instalada: true, pantallaAlto: 852, ventanaAlto: 793, margenSuperior: 0 }), 0);
});

test('una diferencia grande no es esta falla (teclado, ventana partida)', () => {
  assert.equal(huecoInferior({ instalada: true, pantallaAlto: 852, ventanaAlto: 852 - HUECO_MAXIMO - 1, margenSuperior: 59 }), 0);
  assert.equal(huecoInferior({ instalada: true, pantallaAlto: undefined, ventanaAlto: 793, margenSuperior: 59 }), 0);
});

test('en horizontal el alto de la pantalla es el lado corto', () => {
  assert.equal(altoDePantalla({ ancho: 393, alto: 852, horizontal: false }), 852);
  assert.equal(altoDePantalla({ ancho: 393, alto: 852, horizontal: true }), 393);
});

test('la barra de abajo y las hojas usan el hueco medido; el documento no se estira', () => {
  const tema = readFileSync(new URL('../app/theme.css', import.meta.url), 'utf8');
  // Estirar el documento cambiaba la ventana de iOS y la medida (13 dic).
  assert.doesNotMatch(tema, /html\s*\{[^}]*--hueco-inferior/);
  const barra = readFileSync(new URL('../components/barra-inferior.css', import.meta.url), 'utf8');
  assert.match(barra, /\.barra-inferior\s*\{[^}]*bottom:\s*calc\(-1 \* var\(--hueco-inferior, 0px\)\)/);
  const main = readFileSync(new URL('../main.jsx', import.meta.url), 'utf8');
  assert.match(main, /vigilarHuecoInferior\(\)/);
});

// Parpadeo del 13 dic: medir la caja de lo fijo hacía que la corrección se
// persiguiera a sí misma y la barra saltaba sin parar.
test('tres cambios seguidos del hueco son vaivén; cambios espaciados no', () => {
  assert.equal(hayVaiven([1000, 1200], 1300), false);
  assert.equal(hayVaiven([1000, 1200, 1400], 1400), true);
  assert.equal(hayVaiven([0, VAIVEN_MS + 500, 2 * VAIVEN_MS + 1000], 2 * VAIVEN_MS + 1000), false);
});

test('el hueco se mide con la ventana, no con la caja de lo fijo', () => {
  const app = readFileSync(new URL('../app/hueco-inferior.js', import.meta.url), 'utf8');
  assert.match(app, /ventanaAlto: window\.innerHeight/);
  assert.doesNotMatch(app, /function altoDeLoFijo/);
  assert.match(app, /hayVaiven\(cambios, ahora\)/);
});

// Captura del dueño del 13 dic tras el PR 70: sin parpadeo, pero la barra
// flotaba 59 pt sobre el borde. El freno del vaivén dejaba el hueco en 0.
test('si el hueco va y viene, se queda con la primera medida y no con 0', () => {
  const app = readFileSync(new URL('../app/hueco-inferior.js', import.meta.url), 'utf8');
  assert.match(app, /poner\(sinCorregir\)/);
  assert.doesNotMatch(app, /quieto = true;\s*poner\(0\)/);
});
