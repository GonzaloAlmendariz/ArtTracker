import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { rolDeUsuario } from '../src/equipo.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { _olvidarLlaves } from '../src/acceso.js';
import { r2Falso } from './r2-falso.mjs';

const EQUIPO = 'equipo-prueba';
const AUD = 'aud-prueba';
const EDITOR = 'editor@ejemplo.com';
const LECTOR = 'lector@ejemplo.com';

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
const entorno = () => ({ ACCESS_EQUIPO: EQUIPO, ACCESS_AUD: AUD, EDITORES: EDITOR, DATOS: r2Falso() });
async function pedir(env, ruta, { correo = EDITOR, metodo = 'GET', cuerpo, cabeceras = {} } = {}) {
  const headers = new Headers({ 'x-arttracker-version': VERSION_SERVIDA, ...cabeceras });
  headers.set('cf-access-jwt-assertion', await firmar(correo));
  if (cuerpo !== undefined) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(`https://arttracker.ejemplo.com${ruta}`, {
    method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  }), env);
}
const datos = (equipoAbierto) => ({
  version: 8,
  proyectos: [{ id: 'p1', nombre: 'Estudio Alfa', presupuesto: { montoTotal: 123456 }, riesgos: [{ id: 'r', descripcion: 'secreto' }] }],
  responsables: [{ id: 'r1', nombre: 'Ana', correo: 'ana@ejemplo.org', rol: 'analista' }],
  bitacora: [{ id: 'n1', texto: 'nota del dueño' }],
  ajustes: { calendarioExternoUrl: 'https://calendar.google.com/x.ics', espacio: { organizacion: 'Org', equipoAbierto } },
});

test.beforeEach(() => _olvidarLlaves());

test('coordinación ve la vista del equipo, sin gestión ni secretos', async () => {
  const env = entorno();
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos(false), cabeceras: { 'if-none-match': '*' } });
  const r = await pedir(env, '/api/equipo/vista');
  assert.equal(r.status, 200);
  const cuerpo = await r.json();
  assert.equal(cuerpo.rol, 'coordinacion');
  assert.equal(cuerpo.datos.vista, 'equipo');
  assert.equal(cuerpo.datos.proyectos[0].nombre, 'Estudio Alfa');
  assert.equal(cuerpo.datos.ajustes.espacio.organizacion, 'Org');
  const texto = JSON.stringify(cuerpo);
  for (const fuera of ['123456', 'secreto', 'nota del dueño', 'calendar.google.com', 'ana@ejemplo.org', 'equipoAbierto']) {
    assert.equal(texto.includes(fuera), false, fuera);
  }
});

test('el equipo solo la abre si coordinación la encendió', async () => {
  const env = entorno();
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos(false), cabeceras: { 'if-none-match': '*' } });
  const cerrada = await pedir(env, '/api/equipo/vista', { correo: LECTOR });
  assert.equal(cerrada.status, 403);
  assert.equal((await cerrada.json()).codigo, 'equipo_cerrado');
  const abierto = entorno();
  await pedir(abierto, '/api/datos', { metodo: 'PUT', cuerpo: datos(true), cabeceras: { 'if-none-match': '*' } });
  const r = await pedir(abierto, '/api/equipo/vista', { correo: LECTOR });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).rol, 'equipo');
  // La lectura completa sigue siendo solo de coordinación.
  assert.equal((await pedir(abierto, '/api/datos', { correo: LECTOR })).status, 403);
});

test('otras rutas y métodos de /api/equipo responden sin tocar datos', async () => {
  const env = entorno();
  assert.equal((await pedir(env, '/api/equipo/otra')).status, 404);
  assert.equal((await pedir(env, '/api/equipo/vista', { metodo: 'POST', cuerpo: {} })).status, 405);
  // Sin datos todavía: vista vacía.
  assert.equal((await (await pedir(env, '/api/equipo/vista')).json()).datos, null);
});

test('el rol sale de la sesión; sin rol, quien edita es coordinación', () => {
  assert.equal(rolDeUsuario({ rol: 'equipo', editor: true }), 'equipo');
  assert.equal(rolDeUsuario({ editor: true }), 'coordinacion');
  assert.equal(rolDeUsuario({ editor: false }), 'equipo');
});
