#!/usr/bin/env node
// Publica la Línea de tiempo como visor web estático de solo-lectura.
//
// Lee la data local real de ArtTracker (userData), la valida, RETIRA los campos
// sensibles/innecesarios (redacción), compila el visor con vite.config.web.js
// y escribe el snapshot en dist-web/snapshot.json. La carpeta dist-web/ queda
// lista para subir a Netlify / GitHub Pages.
//
// Uso:
//   node app/scripts/publicar-web.mjs                # build + snapshot
//   node app/scripts/publicar-web.mjs --solo-datos   # solo reescribe snapshot
//   ARTTRACKER_DATA=/ruta/export.json node app/scripts/publicar-web.mjs
//   VIEWER_BASE=/mi-repo/ node app/scripts/publicar-web.mjs   # GitHub Pages
//
// IMPORTANTE: el snapshot embebe datos reales en un sitio público. La redacción
// de abajo deja solo lo que el gráfico necesita; ajústala si publicas más/menos.

import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { homedir, platform } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { redactarSnapshot } from '../src/lib/web-snapshot.js';

const require = createRequire(import.meta.url);
const { validateData } = require('../electron/persistence.cjs');

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOME = homedir();
const soloDatos = process.argv.includes('--solo-datos');

function rutaDatos() {
  if (process.env.ARTTRACKER_DATA) return process.env.ARTTRACKER_DATA;
  if (platform() === 'darwin') return join(HOME, 'Library', 'Application Support', 'ArtTracker', 'arttracker-data.json');
  if (platform() === 'win32') return join(process.env.APPDATA ?? join(HOME, 'AppData', 'Roaming'), 'ArtTracker', 'arttracker-data.json');
  return join(process.env.XDG_CONFIG_HOME ?? join(HOME, '.config'), 'ArtTracker', 'arttracker-data.json');
}

async function main() {
  const origen = rutaDatos();

  let raw;
  try {
    raw = await readFile(origen, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') {
      console.error(`No encontré la data de ArtTracker en:\n  ${origen}\nAbre la app una vez (o exporta un JSON y apunta ARTTRACKER_DATA a él) y reintenta.`);
      process.exit(1);
    }
    throw error;
  }

  let data;
  try {
    data = validateData(JSON.parse(raw));
  } catch (error) {
    console.error(`La data existe pero no es un estado válido de ArtTracker: ${error.message}`);
    process.exit(1);
  }

  const snapshot = redactarSnapshot(data);
  const distDir = resolve(RAIZ, 'dist-web');

  if (!soloDatos) {
    console.log('▸ Compilando el visor (vite.config.web.js)…');
    execFileSync('npx', ['vite', 'build', '--config', 'vite.config.web.js'], { stdio: 'inherit', cwd: RAIZ });
  }

  await mkdir(distDir, { recursive: true });
  const rutaSnapshot = join(distDir, 'snapshot.json');
  await writeFile(rutaSnapshot, JSON.stringify(snapshot), 'utf8');
  // GitHub Pages: sirve los assets de Vite (carpeta assets/) sin pasar por Jekyll.
  await writeFile(join(distDir, '.nojekyll'), '', 'utf8');

  const proyectos = snapshot.proyectos.length;
  console.log('✅ Visor listo para publicar');
  console.log(`   Carpeta:  ${distDir}`);
  console.log(`   Snapshot: ${rutaSnapshot} (${proyectos} proyecto(s), ${(Buffer.byteLength(JSON.stringify(snapshot)) / 1024).toFixed(0)} KB)`);
  console.log('   Deploy:   netlify deploy --dir=dist-web --prod   (o arrastra la carpeta a Netlify Drop)');
  console.log('   Re-datos: node scripts/publicar-web.mjs --solo-datos  y re-sube dist-web/snapshot.json');
}

main().catch((error) => {
  console.error(`Error inesperado: ${error.message}`);
  process.exit(1);
});
