import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { huecoInferior, altoDePantalla, HUECO_MAXIMO } from './hueco-inferior.js';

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

test('el documento, la barra de abajo y las hojas usan el hueco medido', () => {
  const tema = readFileSync(new URL('../app/theme.css', import.meta.url), 'utf8');
  assert.match(tema, /html\s*\{[^}]*height:\s*calc\(100% \+ var\(--hueco-inferior, 0px\)\)/);
  const barra = readFileSync(new URL('../components/barra-inferior.css', import.meta.url), 'utf8');
  assert.match(barra, /\.barra-inferior\s*\{[^}]*bottom:\s*calc\(-1 \* var\(--hueco-inferior, 0px\)\)/);
  const main = readFileSync(new URL('../main.jsx', import.meta.url), 'utf8');
  assert.match(main, /vigilarHuecoInferior\(\)/);
});
