// Revisión del teléfono a 390 px (dueño, 12 dic): guardas de lo corregido.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

test('el aviso de Acceso abierto vive en Ajustes y no arriba de Hoy', () => {
  const app = leer('../app/App.jsx');
  assert.doesNotMatch(app, /app-solo-consulta">[^<]*<[^>]*>\s*Acceso abierto/);
  assert.match(app, /accesoAbierto=\{accesoAbierto\}/);
  const ajustes = leer('../components/AjustesModulos.jsx');
  assert.match(ajustes, /ajustes-acceso-abierto/);
  assert.match(ajustes, /Acceso abierto/);
});

test('el buscador del teléfono es una hoja alta con Cancelar', () => {
  const paleta = leer('../components/Paleta.jsx');
  assert.match(paleta, /paleta-cancelar/);
  assert.match(paleta, /88dvh/);
  const css = leer('../components/paleta.css');
  assert.match(css, /\.paleta-cancelar/);
});

test('en el teléfono las barras de vista son planas y los selectores en píldora', () => {
  const css = leer('../components/barra-inferior.css');
  assert.match(css, /\.app-shell \.view-toolbar,\s*\n\s*\.app-shell \.gantt-toolbar\.gantt-barra \{\s*\n\s*border: 0;/);
  assert.match(css, /\.app-shell \.seg-switch-pildora \{ border-radius: var\(--radius-pill\); \}|\.app-shell \.seg-switch-pildora \{ display: none; \}/);
  assert.match(css, /\.app-shell \.seg-switch\.con-pildora button\.is-active \{\s*\n\s*background: var\(--surface\);/);
});

test('Carga actual: el proyecto baja a su propia línea en el teléfono', () => {
  const css = leer('../components/barra-inferior.css');
  assert.match(css, /\.app-shell \.equipo-tarea-proy \{ grid-column: 2 \/ -1; \}/);
});
