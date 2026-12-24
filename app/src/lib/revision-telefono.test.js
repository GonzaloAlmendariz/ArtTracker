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

test('el buscador del teléfono ocupa la pantalla sobre el teclado, con Cancelar y foco tranquilo', () => {
  const paleta = leer('../components/Paleta.jsx');
  assert.match(paleta, /paleta-cancelar/);
  assert.match(paleta, /visualViewport/);
  assert.match(paleta, /--paleta-alto/);
  const css = leer('../components/paleta.css');
  assert.match(css, /\.paleta-cancelar/);
  assert.match(css, /height: var\(--paleta-alto, 100dvh\) !important/);
  assert.match(css, /@layer arttracker \{[\s\S]*outline: 0 !important/);
});

test('en el teléfono el Calendario es Agenda y Día, con filtros en un botón', () => {
  const cal = leer('../modules/calendario/Calendario.jsx');
  assert.match(cal, /const VISTAS_TELEFONO = \['agenda', 'dia'\]/);
  assert.match(cal, /className=\{`btn-ghost cal-filtros-boton/);
});

// Dueño, 13 dic: «la barra inferior de ArtTracker no tiene por qué tener un
// más». Cada pantalla crea con su propio botón, también en el teléfono.
test('la barra de abajo no lleva «+» y cada pantalla conserva su botón de crear', () => {
  const barra = leer('../components/BarraInferior.jsx');
  assert.doesNotMatch(barra, /barra-inferior-nueva|IconAgregar/);
  assert.doesNotMatch(leer('../components/barra-inferior.css'), /\.barra-inferior-nueva/);
  const cal = leer('../modules/calendario/Calendario.jsx');
  assert.doesNotMatch(cal, /barra-inferior-nueva/);
  assert.match(cal, /action=\{!soloLectura && <button ref=\{nuevoEventoRef\} className="btn-cta cal-nuevo-evento"/);
  assert.match(leer('../modules/bitacora/Bitacora.jsx'), /className="btn-cta" onClick=\{\(\) => setRegistrandoLeccion\(true\)\}/);
  assert.doesNotMatch(leer('../app/App.jsx'), /puedeEscribir/);
});

test('lo pesado no aparece en el buscador del teléfono', () => {
  const paleta = leer('../components/Paleta.jsx');
  assert.match(paleta, /\.\.\.\(enTelefono \? \[\] : \[\{ id: 'act:respaldos'/);
  assert.match(paleta, /\.\.\.\(enTelefono \? \[\] : \[\n\s*\{ id: 'act:exportar'/);
});

test('en el teléfono las barras de vista son planas y los selectores en píldora', () => {
  const css = leer('../components/barra-inferior.css');
  assert.match(css, /\.app-shell \.view-toolbar,\s*\n\s*\.app-shell \.gantt-toolbar\.gantt-barra \{\s*\n\s*border: 0;/);
  assert.match(css, /\.app-shell \.seg-switch-pildora \{ border-radius: var\(--radius-pill\); \}|\.app-shell \.seg-switch-pildora \{ display: none; \}/);
  assert.match(css, /\.app-shell \.seg-switch\.con-pildora button\.is-active \{\s*\n\s*background: var\(--surface\);/);
});

test('Carga de la semana: en el teléfono la semana va bajo la persona, a todo el ancho', () => {
  const css = leer('../modules/equipo/carga-semana.css');
  const angosto = css.slice(css.indexOf('@container cs (max-width: 640px)'));
  assert.match(angosto, /\.cs-persona \{ grid-template-columns: minmax\(0, 1fr\); \}/);
});

test('en el teléfono los botones de control son píldora y los campos no', () => {
  const css = leer('../app/theme.css');
  const bloque = css.slice(css.indexOf('Forma según función en el teléfono'));
  assert.match(bloque, /@media \(max-width: 767px\)/);
  for (const clase of ['btn-cta', 'btn-ghost', 'btn-quiet', 'icon-btn', 'astryx-button', 'cal-arrow-group']) {
    assert.match(bloque.slice(0, 900), new RegExp(`\\.${clase}\\b`));
  }
  assert.match(bloque, /--_button-radius: var\(--radius-pill\)/);
  assert.doesNotMatch(bloque.slice(0, 900), /sf-disparador|input|textarea/);
  const guia = leer('../../../docs/tecnico/guia-diseno.md');
  assert.match(guia, /La forma sale de lo que hace cada cosa/);
});
