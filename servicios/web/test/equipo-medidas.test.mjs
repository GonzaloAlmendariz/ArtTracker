// Medidas de la prueba y lista para abrir (tanda 7): visitas, /api/yo y acceso abierto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { _olvidarLlaves } from '../src/acceso.js';
import { r2Falso } from './r2-falso.mjs';

const EQUIPO = 'equipo-prueba';
const AUD = 'aud-prueba';
const EDITOR = 'editor@ejemplo.com';
const ANA = 'ana@ejemplo.org';
const BETO = 'beto@ejemplo.org';
const AJENO = 'ajeno@ejemplo.org';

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
  if (cuerpo !== undefined) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(`https://arttracker.ejemplo.com${ruta}`, {
    method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  }), env);
}
const datos = (equipoAbierto = true) => ({
  version: 8,
  proyectos: [{ id: 'p1', nombre: 'Estudio Alfa', estado: 'en_curso', entregables: [] }],
  responsables: [{ id: 'r-ana', nombre: 'Ana', correo: ANA, estado: 'activo' }],
  ajustes: { espacio: { equipoAbierto } },
});
async function preparar(extra = {}) {
  _olvidarLlaves();
  const env = { ACCESS_EQUIPO: EQUIPO, ACCESS_AUD: AUD, EDITORES: EDITOR, DATOS: r2Falso(), ...extra };
  const r = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos(), cabeceras: { 'if-none-match': '*' } });
  assert.ok(r.ok, await r.text());
  return env;
}
const visitas = async (env) => (await (await pedir(env, '/api/actividad')).json()).actividad.filter((e) => e.accion === 'visita');

test('la primera vista del día de alguien del equipo deja una sola visita', async () => {
  const env = await preparar();
  assert.equal((await pedir(env, '/api/equipo/vista', { correo: ANA })).status, 200);
  assert.equal((await pedir(env, '/api/equipo/vista', { correo: ANA })).status, 200);
  const lista = await visitas(env);
  assert.equal(lista.length, 1);
  assert.equal(lista[0].quien.personaId, 'r-ana');
  // Coordinación («Ver como equipo») no cuenta como visita; alguien sin persona tampoco.
  await pedir(env, '/api/equipo/vista');
  await pedir(env, '/api/equipo/vista', { correo: AJENO });
  assert.equal((await visitas(env)).length, 1);
});

test('/api/equipo/preparacion dice a coordinación si Google está listo, sin valores; al equipo, nada', async () => {
  const env = await preparar({ GOOGLE_CLIENT_ID: 'abc.apps.googleusercontent.com', GOOGLE_EQUIPO: 'si', SESION_FIRMA: 'x'.repeat(40) });
  const r = await (await pedir(env, '/api/equipo/preparacion')).json();
  assert.equal(r.accesoAbierto, false);
  assert.equal(typeof r.google, 'boolean');
  assert.equal(r.googleEquipo, true);
  assert.equal(JSON.stringify(r).includes('googleusercontent'), false);
  assert.equal((await pedir(env, '/api/equipo/preparacion', { correo: ANA })).status, 403);
});

test('con el acceso abierto coordinación sigue entrando y nadie firma como equipo', async () => {
  _olvidarLlaves();
  const env = { ACCESO_ABIERTO: 'si', EDITORES: EDITOR, DATOS: r2Falso() };
  const pedirAbierto = (ruta, opciones = {}) => worker.fetch(new Request(`https://arttracker.ejemplo.com${ruta}`, {
    method: opciones.metodo ?? 'GET',
    headers: { 'x-arttracker-version': VERSION_SERVIDA, ...(opciones.cuerpo ? { 'content-type': 'application/json' } : {}) },
    body: opciones.cuerpo ? JSON.stringify(opciones.cuerpo) : undefined,
  }), env);
  await pedirAbierto('/api/datos', { metodo: 'PUT', cuerpo: datos() });
  const yo = await (await pedirAbierto('/api/yo')).json();
  assert.equal(yo.abierto, true);
  assert.equal(yo.rol, 'coordinacion');
  assert.equal((await (await pedirAbierto('/api/equipo/preparacion')).json()).accesoAbierto, true);
  assert.equal((await pedirAbierto('/api/equipo/vista')).status, 200, 'Ver como equipo sigue');
  const op = await pedirAbierto('/api/equipo/operaciones', { metodo: 'POST', cuerpo: { operaciones: [{ op: 'entregable.comentar', args: { proyectoId: 'p1', entregableId: 'e1', texto: 'x' } }] } });
  assert.equal(op.status, 403, 'sin persona no se firma');
});
