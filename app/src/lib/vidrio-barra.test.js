// Vidrio en la barra de abajo del teléfono (dueño, 13 dic 2026): es el
// único vidrio de ArtTracker y sale de tokens, uno para claro y otro para oscuro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => readFileSync(path.join(SRC, rel), 'utf8');
const TOKENS = ['--vidrio-barra-fondo', '--vidrio-barra-sombra', '--vidrio-barra-filtro', '--vidrio-barra-activo', '--vidrio-barra-activo-sombra'];

test('los tokens del vidrio existen en claro y en oscuro', () => {
  const claro = leer('app/theme.css');
  const oscuro = leer('app/dark-theme.css');
  for (const token of TOKENS) {
    assert.match(claro, new RegExp(`${token}:`), `${token} falta en theme.css`);
    assert.match(oscuro, new RegExp(`${token}:`), `${token} falta en dark-theme.css`);
  }
});

test('la cápsula y el círculo de Buscar usan el vidrio, y el activo es una gota clara', () => {
  const css = leer('components/barra-inferior.css');
  assert.match(css, /\.barra-inferior-pestanas,\s*\n\s*\.barra-inferior-buscar \{[^}]*background: var\(--vidrio-barra-fondo\);[^}]*backdrop-filter: var\(--vidrio-barra-filtro\);[^}]*box-shadow: var\(--vidrio-barra-sombra\);/s);
  assert.match(css, /\.barra-inferior-celda\.is-activo \.barra-inferior-item \{[^}]*background: var\(--vidrio-barra-activo\);/s);
});

test('ninguna otra parte de la app usa el vidrio de la barra', () => {
  const archivos = [];
  const recorrer = (dir) => {
    for (const nombre of readdirSync(dir)) {
      const ruta = path.join(dir, nombre);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else if (/\.(css|jsx?)$/.test(nombre) && !nombre.endsWith('.test.js')) archivos.push(ruta);
    }
  };
  recorrer(SRC);
  const permitidos = new Set(['app/theme.css', 'app/dark-theme.css', 'components/barra-inferior.css']);
  const fuera = archivos
    .map((ruta) => path.relative(SRC, ruta).split(path.sep).join('/'))
    .filter((rel) => !permitidos.has(rel) && /var\(--vidrio-barra-/.test(readFileSync(path.join(SRC, rel), 'utf8')));
  assert.deepEqual(fuera, []);
});
