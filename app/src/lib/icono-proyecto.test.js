import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Iconos de proyecto con un solo sistema (dueño, 13 dic 2026: «hazle una
// pasada a los bordes, contenedores e iconos de los proyectos»).
const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

test('bajo 24 px el icono del proyecto va sin caja; desde 24 px lleva caja', () => {
  const jsx = leer('../components/IconoProyecto.jsx');
  assert.match(jsx, /TAMANOS_SIN_CAJA = new Set\(\['micro', 'compacto'\]\)/);
  const css = leer('../components/icono-proyecto.css');
  assert.match(css, /\.icono-proyecto\.es-solo\s*\{[^}]*background: none/);
  for (const t of ['estandar', 'proyecto', 'grande', 'hero']) {
    assert.match(css, new RegExp(`\\.icono-proyecto--${t} \\{[^}]*--project-mark-radius: var\\(--radius-`), `${t} sin radio de la escala`);
  }
  // Nada de radios en porcentaje (fuera de la escala 6/8/12/16).
  assert.doesNotMatch(css, /border-radius:\s*\d+%/);
  // El punto sin icono es redondo (D25: círculo para avatar, punto y conteo).
  assert.match(css, /\.es-punto::after\s*\{[^}]*border-radius: var\(--radius-pill\)/);
});

test('el riel solo agranda los glifos de sección, no el del proyecto', () => {
  const css = leer('../components/app-rail.css');
  assert.doesNotMatch(css, /\.riel-c-icono svg/);
  assert.match(css, /\.riel-c-icono > svg \{/);
  assert.match(leer('../components/RielC.jsx'), /<IconoProyecto proyecto=\{p\} size="estandar" \/>/);
  assert.match(leer('../components/CambiarProyecto.jsx'), /<IconoProyecto proyecto=\{proyecto\} size="estandar" \/>/);
});

test('los pies de las tarjetas del Resumen del proyecto van a todo el ancho', () => {
  const css = leer('../modules/proyectos/proyectos.css');
  assert.match(css, /\.ficha-resumen-card \.view-region-body > \.btn-quiet:last-child \{ align-self: stretch; \}/);
  assert.match(css, /\.ficha-resumen-card \.view-region-body \{ scrollbar-gutter: auto; \}/);
});
