// El vidrio de ArtTracker es minimalista, distinto del liquid glass de
// FlowTracker (dueño, 13 dic 2026). Sin brillos radiales ni realce de color.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

const bloqueBarra = (css) => {
  const tokens = {};
  for (const m of css.matchAll(/(--vidrio-barra-[a-z-]+):([^;]+);/g)) tokens[m[1]] = m[2];
  return tokens;
};

for (const [nombre, ruta] of [['claro', '../app/theme.css'], ['oscuro', '../app/dark-theme.css']]) {
  test(`la barra de abajo en ${nombre} no lleva brillos ni realce de color`, () => {
    const t = bloqueBarra(leer(ruta));
    assert.doesNotMatch(t['--vidrio-barra-fondo'], /radial-gradient/);
    assert.doesNotMatch(t['--vidrio-barra-activo'], /radial-gradient/);
    assert.doesNotMatch(t['--vidrio-barra-filtro'], /saturate|brightness/);
    assert.doesNotMatch(t['--vidrio-barra-sombra'], /inset/);
    assert.doesNotMatch(t['--vidrio-barra-borde'], /135deg/);
  });
}

test('la guía dice que cada app tiene su vidrio', () => {
  assert.match(leer('../../../docs/tecnico/guia-diseno.md'), /Cada app tiene su vidrio, a propósito/);
});
