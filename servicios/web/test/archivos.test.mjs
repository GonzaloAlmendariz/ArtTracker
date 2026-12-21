// Archivos que se entregan por la app (21 dic): POST /api/archivos y GET /api/archivos/<id>.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { _olvidarLlaves } from '../src/acceso.js';
import { aBase64, deBase64 } from '../src/archivos.js';
import { r2Falso } from './r2-falso.mjs';

const EQUIPO = 'equipo-prueba';
const AUD = 'aud-prueba';
const EDITOR = 'editor@ejemplo.com';
const ANA = 'ana@ejemplo.org';
const BETO = 'beto@ejemplo.org';

const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
const { privateKey, publicKey } = await crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify'],
);
const jwkPublica = { ...(await crypto.subtle.exportKey('jwk', publicKey)), kid: 'k1', alg: 'RS256' };
const worker = crearWorker({ fetchImpl: async () => new Response(JSON.stringify({ keys: [jwkPublica] })) });

async function firmar(email) {
  const cabecera = b64url(JSON.stringify({ alg: 'RS256', kid: 'k1', typ: 'JWT' }));
  const cuerpo = b64url(JSON.stringify({ aud: [AUD], email, iss: `https://${EQUIPO}.cloudflareaccess.com`, exp: Math.floor(Date.now() / 1000) + 600 }));
  const firma = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, new TextEncoder().encode(`${cabecera}.${cuerpo}`));
  return `${cabecera}.${cuerpo}.${b64url(new Uint8Array(firma))}`;
}
async function pedir(env, ruta, { correo = EDITOR, metodo = 'GET', cuerpo, cabeceras = {} } = {}) {
  const headers = new Headers({ 'x-arttracker-version': VERSION_SERVIDA, ...cabeceras });
  headers.set('cf-access-jwt-assertion', await firmar(correo));
  const body = cuerpo === undefined ? undefined : (cuerpo instanceof Uint8Array ? cuerpo : JSON.stringify(cuerpo));
  if (cuerpo !== undefined && !(cuerpo instanceof Uint8Array)) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(`https://arttracker.ejemplo.com${ruta}`, { method: metodo, headers, body }), env);
}
const subir = (env, correo, bytes, { nombre = 'base_limpia.xlsx', proyecto = 'p1', entregable = 'e1', cabeceras = {} } = {}) => pedir(env, `/api/archivos?proyecto=${proyecto}&entregable=${entregable}`, {
  metodo: 'POST', correo, cuerpo: bytes,
  cabeceras: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'x-nombre': encodeURIComponent(nombre), ...cabeceras },
});

const datos = (equipoAbierto = true) => ({
  version: 8,
  proyectos: [
    { id: 'p1', nombre: 'Estudio Alfa', estado: 'en_curso', entregables: [{ id: 'e1', nombre: 'Base', fecha: '2027-01-20', estado: 'en_curso', responsableIds: ['r-ana'] }] },
    { id: 'p2', nombre: 'Estudio Beta', estado: 'en_curso', entregables: [{ id: 'e2', nombre: 'Informe', fecha: '2027-01-25', estado: 'en_curso', responsableIds: ['r-beto'] }] },
  ],
  responsables: [
    { id: 'r-ana', nombre: 'Ana', correo: ANA, estado: 'activo' },
    { id: 'r-beto', nombre: 'Beto', correo: BETO, estado: 'activo' },
  ],
  ajustes: { espacio: { equipoAbierto } },
});
async function preparar(equipoAbierto = true) {
  _olvidarLlaves();
  const env = { ACCESS_EQUIPO: EQUIPO, ACCESS_AUD: AUD, EDITORES: EDITOR, DATOS: r2Falso() };
  const r = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos(equipoAbierto), cabeceras: { 'if-none-match': '*' } });
  assert.ok(r.ok, await r.text());
  return env;
}

test('base64 de ida y vuelta, también con bytes altos y archivos largos', () => {
  const bytes = new Uint8Array(100_000).map((_, i) => (i * 7919) % 256);
  assert.deepEqual(deBase64(aBase64(bytes)), bytes);
});

test('quien participa sube un archivo, lo envía con la versión y coordinación lo descarga igual', async () => {
  const env = await preparar();
  const bytes = new Uint8Array(5000).map((_, i) => i % 251);
  const r = await subir(env, ANA, bytes, { nombre: 'Limpieza «V2».qmd' });
  assert.equal(r.status, 200, await r.clone().text());
  const { archivo } = await r.json();
  assert.match(archivo.id, /^ad-/);
  assert.equal(archivo.nombre, 'Limpieza «V2».qmd');
  assert.equal(archivo.bytes, 5000);
  assert.equal(archivo.subidoPor, 'r-ana');

  const op = await pedir(env, '/api/equipo/operaciones', {
    metodo: 'POST', correo: ANA,
    cuerpo: { operaciones: [{ op: 'equipo.enviar_version', args: { proyectoId: 'p1', entregableId: 'e1', adjuntos: [archivo], cambios: 'Base y script' } }] },
  });
  assert.equal(op.status, 200, await op.clone().text());
  const leidos = await (await pedir(env, '/api/datos')).json();
  const ronda = leidos.proyectos[0].entregables[0].rondas[0];
  assert.equal(ronda.adjuntos[0].id, archivo.id);
  assert.equal(ronda.cambios, 'Base y script');

  const d = await pedir(env, `/api/archivos/${archivo.id}`);
  assert.equal(d.status, 200);
  assert.equal(d.headers.get('content-type'), 'application/octet-stream');
  assert.match(d.headers.get('content-disposition'), /^attachment; filename="Limpieza _V2_.qmd"; filename\*=UTF-8''Limpieza%20%C2%ABV2%C2%BB\.qmd$/);
  assert.deepEqual(new Uint8Array(await d.arrayBuffer()), bytes);
  // Quien la envió también la vuelve a bajar.
  assert.equal((await pedir(env, `/api/archivos/${archivo.id}`, { correo: ANA })).status, 200);
});

test('nadie sube ni baja en proyectos en que no participa', async () => {
  const env = await preparar();
  assert.equal((await subir(env, BETO, new Uint8Array([1, 2, 3]))).status, 403);
  const { archivo } = await (await subir(env, ANA, new Uint8Array([1, 2, 3]))).json();
  assert.equal((await pedir(env, `/api/archivos/${archivo.id}`, { correo: BETO })).status, 403);
});

test('con la app cerrada al equipo, el equipo no sube; coordinación sí', async () => {
  const env = await preparar(false);
  const r = await subir(env, ANA, new Uint8Array([1]));
  assert.equal(r.status, 403);
  assert.equal((await r.json()).codigo, 'equipo_cerrado');
  assert.equal((await subir(env, EDITOR, new Uint8Array([1]))).status, 200);
});

test('rechaza lo vacío, lo muy grande, sin nombre, de otro sitio o a un producto que no existe', async () => {
  const env = await preparar();
  assert.equal((await subir(env, ANA, new Uint8Array(0))).status, 400);
  assert.equal((await subir(env, ANA, new Uint8Array([1]), { nombre: '' })).status, 400);
  assert.equal((await subir(env, ANA, new Uint8Array([1]), { entregable: 'no-existe' })).status, 404);
  assert.equal((await subir(env, ANA, new Uint8Array([1]), { cabeceras: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  const grande = await subir(env, ANA, new Uint8Array(20 * 1024 * 1024 + 1));
  assert.equal(grande.status, 413);
  assert.equal((await grande.json()).codigo, 'muy_grande');
  assert.equal((await pedir(env, '/api/archivos/ad-noexiste000')).status, 404);
});

test('enviar con un archivo que no se reconoce falla y no abre la ronda', async () => {
  const env = await preparar();
  const op = await pedir(env, '/api/equipo/operaciones', {
    metodo: 'POST', correo: ANA,
    cuerpo: { operaciones: [{ op: 'equipo.enviar_version', args: { proyectoId: 'p1', entregableId: 'e1', adjuntos: [{ id: 'otro', nombre: 'x' }] } }] },
  });
  assert.equal(op.status, 422);
  const leidos = await (await pedir(env, '/api/datos')).json();
  assert.equal(leidos.proyectos[0].entregables[0].rondas, undefined);
});
