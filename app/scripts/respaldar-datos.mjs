#!/usr/bin/env node
// Respaldo manual e indexado de la data local de ArtTracker.
//
// Copia el estado real de la app (userData) a una carpeta de respaldos con
// fecha, validando integridad y manteniendo un índice legible. La data de la
// app NUNCA vive en el repositorio; esto solo la protege.
//
// Uso:
//   node app/scripts/respaldar-datos.mjs
//   node app/scripts/respaldar-datos.mjs --destino "/ruta/en/la/nube/ArtTracker"
//
// El destino por defecto es ~/Documents/ArtTracker-backups. Para copias offsite,
// apúntalo a una carpeta sincronizada (iCloud/Drive/Dropbox).

import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';

const require = createRequire(import.meta.url);
const { validateData } = require('../electron/persistence.cjs');

const HOME = homedir();

// Ruta del userData de Electron según el sistema, para el appId de ArtTracker.
function rutaDatos() {
  if (process.env.ARTTRACKER_DATA) return process.env.ARTTRACKER_DATA;
  if (platform() === 'darwin') return join(HOME, 'Library', 'Application Support', 'ArtTracker', 'arttracker-data.json');
  if (platform() === 'win32') return join(process.env.APPDATA ?? join(HOME, 'AppData', 'Roaming'), 'ArtTracker', 'arttracker-data.json');
  return join(process.env.XDG_CONFIG_HOME ?? join(HOME, '.config'), 'ArtTracker', 'arttracker-data.json');
}

function argDestino() {
  const i = process.argv.indexOf('--destino');
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  return join(HOME, 'Documents', 'ArtTracker-backups');
}

const ESTADO_LEGACY = { planificado: 'planificacion', activo: 'ejecucion', pausado: 'ejecucion', cerrado: 'finalizado' };
const esFinalizado = (p) => (ESTADO_LEGACY[p.estado] ?? p.estado ?? 'iniciado') === 'finalizado';

function marcaTiempo(d) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
}

function resumen(data, raw, sello) {
  const proyectos = data.proyectos ?? [];
  const finalizados = proyectos.filter(esFinalizado).length;
  return {
    archivo: `arttracker-${sello}.json`,
    fecha: new Date().toISOString(),
    bytes: Buffer.byteLength(raw, 'utf8'),
    sha256: createHash('sha256').update(raw).digest('hex'),
    version: Number(data.version) || 1,
    proyectos: { total: proyectos.length, activos: proyectos.length - finalizados, finalizados },
    personas: (data.responsables ?? []).length,
    bitacora: (data.bitacora ?? []).length,
    eventos: (data.eventos ?? []).length,
  };
}

function tablaMarkdown(indice) {
  const filas = indice.respaldos
    .slice()
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((r) => {
      const f = new Date(r.fecha);
      const kb = (r.bytes / 1024).toFixed(0);
      return `| ${f.toLocaleString('es-PE')} | \`${r.archivo}\` | ${r.proyectos.activos} | ${r.proyectos.finalizados} | ${r.personas} | ${r.bitacora} | ${kb} KB | \`${r.sha256.slice(0, 12)}…\` |`;
    });
  return [
    '# Índice de respaldos de ArtTracker',
    '',
    `Última actualización: ${new Date().toLocaleString('es-PE')} · ${indice.respaldos.length} respaldo(s)`,
    '',
    '| Fecha | Archivo | Activos | Finalizados | Personas | Bitácora | Tamaño | SHA-256 |',
    '|---|---|---|---|---|---|---|---|',
    ...filas,
    '',
  ].join('\n');
}

async function main() {
  const origen = rutaDatos();
  const destino = argDestino();

  let raw;
  try {
    raw = await readFile(origen, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') {
      console.error(`No encontré la data de ArtTracker en:\n  ${origen}\nAbre la app al menos una vez (o exporta desde ella) y vuelve a intentar.`);
      process.exit(1);
    }
    throw error;
  }

  let data;
  try {
    data = validateData(JSON.parse(raw));
  } catch (error) {
    console.error(`La data existe pero no es un estado válido de ArtTracker: ${error.message}`);
    console.error('No se respalda un archivo corrupto. Revisa el archivo o restaura desde un respaldo previo.');
    process.exit(1);
  }

  await mkdir(destino, { recursive: true });
  const sello = marcaTiempo(new Date());
  const meta = resumen(data, raw, sello);
  await copyFile(origen, join(destino, meta.archivo));

  const rutaIndice = join(destino, 'indice.json');
  let indice = { respaldos: [] };
  try {
    indice = JSON.parse(await readFile(rutaIndice, 'utf8'));
    if (!Array.isArray(indice.respaldos)) indice.respaldos = [];
  } catch {
    // Primer respaldo: índice nuevo.
  }
  indice.respaldos.push(meta);
  indice.generadoEn = new Date().toISOString();
  await writeFile(rutaIndice, `${JSON.stringify(indice, null, 2)}\n`, 'utf8');
  await writeFile(join(destino, 'indice.md'), tablaMarkdown(indice), 'utf8');

  console.log('✅ Respaldo creado');
  console.log(`   Carpeta:  ${destino}`);
  console.log(`   Archivo:  ${meta.archivo}`);
  console.log(`   Proyectos: ${meta.proyectos.activos} activos · ${meta.proyectos.finalizados} finalizados`);
  console.log(`   Personas: ${meta.personas} · Bitácora: ${meta.bitacora} · Eventos: ${meta.eventos}`);
  console.log(`   Tamaño:   ${(meta.bytes / 1024).toFixed(0)} KB · SHA-256 ${meta.sha256.slice(0, 12)}…`);
  console.log(`   Índice:   ${join(destino, 'indice.md')} (${indice.respaldos.length} respaldo(s))`);
}

main().catch((error) => {
  console.error(`Error inesperado: ${error.message}`);
  process.exit(1);
});
