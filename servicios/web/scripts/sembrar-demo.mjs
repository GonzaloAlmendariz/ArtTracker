#!/usr/bin/env node
// Carga los datos de la demo en el servidor de prueba (arttracker-prueba).
// Nunca apunta al servidor real: se niega si la dirección no es la de prueba.
//
//   ARTTRACKER_ENLACE='<url>/entrar#<token>' \
//     node servicios/web/scripts/sembrar-demo.mjs https://arttracker-prueba.<cuenta>.workers.dev [--reiniciar]
//
// Sin --reiniciar solo carga la demo si el servidor de prueba está vacío.
// Con --reiniciar la reemplaza por una demo fechada hoy (son datos de prueba:
// lo que se haya cambiado en ella se pierde).
import { demoDataset } from '../../../app/src/lib/demo-dataset.js';
import { readFileSync } from 'node:fs';
import { CABECERA_VERSION } from '../../../app/src/lib/version-app.js';

// El servidor rechaza con 426 lo que no dice su versión (version.js); el
// script se presenta con la de la app de este repositorio.
const VERSION = JSON.parse(readFileSync(new URL('../../../app/package.json', import.meta.url), 'utf8')).version;

const args = process.argv.slice(2);
const base = String(args.find((a) => !a.startsWith('--')) ?? '').replace(/\/+$/, '');
const reiniciar = args.includes('--reiniciar');
const enlace = process.env.ARTTRACKER_ENLACE ?? '';

if (!/^https:\/\/arttracker-prueba\.[a-z0-9-]+\.workers\.dev$/.test(base) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) {
  console.error('Uso: ARTTRACKER_ENLACE=… node servicios/web/scripts/sembrar-demo.mjs https://arttracker-prueba.<cuenta>.workers.dev [--reiniciar]');
  console.error('Solo carga la demo en el servidor de prueba (arttracker-prueba) o en localhost.');
  process.exit(2);
}

const pedir = (ruta, opciones = {}) => fetch(`${base}${ruta}`, { redirect: 'manual', ...opciones });
const cabeceras = { 'content-type': 'application/json', [CABECERA_VERSION]: VERSION };

async function main() {
  // En localhost con `npm run local` (ACCESO_LOCAL) no hace falta enlace.
  const local = /^http:\/\/(localhost|127\.0\.0\.1)/.test(base);
  if (enlace || !local) {
    const token = decodeURIComponent(String(enlace).split('#').pop() ?? '');
    if (!token) { console.error('Falta ARTTRACKER_ENLACE (el enlace del dueño).'); process.exit(2); }
    const r = await pedir('/api/entrar', { method: 'POST', headers: cabeceras, body: JSON.stringify({ token }) });
    const cookie = (r.headers.get('set-cookie') ?? '').split(';')[0];
    if (r.status !== 200 || !cookie.startsWith('at_sesion=')) {
      console.error(`El enlace del dueño no abrió sesión en el servidor de prueba (HTTP ${r.status}).`);
      process.exit(1);
    }
    cabeceras.cookie = cookie;
  }

  const actual = await pedir('/api/datos', { headers: cabeceras });
  if (actual.status === 200 && !reiniciar) {
    console.log('El servidor de prueba ya tiene datos; se dejan como están (usa --reiniciar para cargar la demo de hoy).');
    return;
  }
  if (actual.status !== 200 && actual.status !== 404) {
    console.error(`No se pudo leer el servidor de prueba (HTTP ${actual.status}).`);
    process.exit(1);
  }
  const condicion = actual.status === 404 ? { 'if-none-match': '*' } : { 'if-match': actual.headers.get('etag') ?? '' };
  const guardado = await pedir('/api/datos', {
    method: 'PUT',
    headers: { ...cabeceras, ...condicion },
    body: JSON.stringify(demoDataset()),
  });
  if (guardado.status !== 200) {
    console.error(`No se pudo cargar la demo (HTTP ${guardado.status}): ${await guardado.text()}`);
    process.exit(1);
  }
  console.log(actual.status === 404 ? 'Demo cargada en el servidor de prueba.' : 'Demo de hoy cargada en lugar de la anterior.');
}

main().catch((e) => { console.error(e); process.exit(1); });
