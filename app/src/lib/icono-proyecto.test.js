import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Iconos de proyecto con un solo sistema (dueño, 13 dic 2026: «hazle una
// pasada a los bordes, contenedores e iconos de los proyectos»).
const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

test('el icono del proyecto va sin caja, en su color; solo la cara de un canal lleva fondo', () => {
  const css = leer('../components/icono-proyecto.css');
  const base = css.match(/\n\.icono-proyecto \{([^}]*)\}/)[1];
  assert.doesNotMatch(base, /background|box-shadow|border/);
  assert.match(base, /color: var\(--p-color\)/);
  assert.match(css, /\.icono-proyecto\.en-caja \{[^}]*background:/);
  assert.match(leer('../modules/chat/Avatar.jsx'), /<IconoProyecto [^>]*enCaja/);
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
