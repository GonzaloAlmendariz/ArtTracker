// Catálogos no está a un toque (dueño, 13 dic 2026): vive dentro de Ajustes,
// solo en iPad y PC, y el color de cada fila es una muestra que abre la paleta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

test('Catálogos ya no está en el panel del teléfono, el menú «Más» ni la paleta', () => {
  assert.doesNotMatch(leer('../components/BarraSuperior.jsx'), /onCatalogos|IconCatalogos/);
  assert.doesNotMatch(leer('../components/AppSidebar.jsx'), /Catálogos…|onCatalogos/);
  assert.doesNotMatch(leer('../components/Paleta.jsx'), /act:catalogos|abrirCatalogos/);
});

test('Ajustes abre Catálogos con un botón que el teléfono oculta', () => {
  const ajustes = leer('../components/AjustesModulos.jsx');
  assert.match(ajustes, /onCatalogos/);
  assert.match(ajustes, /ajustes-catalogos-boton/);
  const css = leer('../components/ajustes-modulos.css');
  assert.match(css, /@media \(max-width: 767px\)\s*\{[^}]*\.ajustes-catalogos-boton\s*\{\s*display:\s*none/);
});

test('cada fila muestra una sola muestra de color y la paleta va a lo ancho', () => {
  const jsx = leer('../components/Catalogos.jsx');
  assert.match(jsx, /className="cat-color"/);
  assert.match(jsx, /aria-expanded=\{paleta\}/);
  assert.match(leer('../components/catalogos.css'), /\.cat-fila-paleta\s*\{\s*grid-column:\s*1 \/ -1/);
});
