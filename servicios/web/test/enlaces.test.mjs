import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { hashToken, generarToken } from '../src/enlaces.js';
import { r2Falso } from './r2-falso.mjs';

const TOKEN_DUENO = generarToken();
const entorno = async () => ({
  ENLACE_DUENO_HASH: await hashToken(TOKEN_DUENO),
  SESION_FIRMA: 'f'.repeat(48),
  EDITORES: 'dueno@ejemplo.com',
  DATOS: r2Falso(),
  ASSETS: { fetch: async () => new Response('<!doctype html>app') },
});
const worker = crearWorker();
const BASE = 'https://arttracker.ejemplo.com';

function pedir(env, ruta, { metodo = 'GET', cuerpo, cookie, ip = '1.1.1.1', cabeceras = {} } = {}) {
  const headers = new Headers({ 'sec-fetch-site': 'same-origin', 'cf-connecting-ip': ip, 'x-arttracker-version': VERSION_SERVIDA, ...cabeceras });
  if (cookie) headers.set('cookie', cookie);
  if (cuerpo !== undefined) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(`${BASE}${ruta}`, {
    method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  }), env);
}
const entrar = async (env, token, opciones = {}) => {
  const r = await pedir(env, '/api/entrar', { metodo: 'POST', cuerpo: { token }, ...opciones });
  return { r, cookie: (r.headers.get('set-cookie') ?? '').split(';')[0] };
};

test('la página /entrar se sirve sin sesión y sin datos', async () => {
  const r = await pedir(await entorno(), '/entrar');
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /enlace personal/);
  assert.match(html, /<input id="enlace"/, 'se puede pegar el enlace (app instalada en iPhone)');
  assert.match(r.headers.get('content-security-policy'), /default-src 'none'/);
});

test('con Access configurado, /entrar no pide enlace y lleva a la app', async () => {
  const env = { ...(await entorno()), ACCESS_EQUIPO: 'equipo', ACCESS_AUD: 'aud' };
  const r = await pedir(env, '/entrar', { cabeceras: { 'cf-access-jwt-assertion': 'x.y.z' } });
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), `${BASE}/`);
  const sinAccessDelante = await pedir(env, '/entrar');
  assert.equal(sinAccessDelante.status, 200, 'sin el JWT de Access se sigue pidiendo el enlace (sin bucles)');
});

test('el enlace del dueño abre una sesión de editor con cookie estricta', async () => {
  const env = await entorno();
  assert.equal((await pedir(env, '/api/yo')).status, 401);
  const { r, cookie } = await entrar(env, TOKEN_DUENO);
  assert.equal(r.status, 200);
  const setCookie = r.headers.get('set-cookie');
  for (const marca of ['HttpOnly', 'Secure', 'SameSite=Strict']) assert.ok(setCookie.includes(marca), marca);
  const yo = await (await pedir(env, '/api/yo', { cookie })).json();
  assert.deepEqual(yo, { ok: true, correo: 'dueno@ejemplo.com', editor: true, rol: 'coordinacion' });
  const salir = await pedir(env, '/api/salir', { metodo: 'POST', cookie });
  assert.match(salir.headers.get('set-cookie'), /Max-Age=0/);
});

test('una cookie alterada o de otra firma no sirve', async () => {
  const env = await entorno();
  const { cookie } = await entrar(env, TOKEN_DUENO);
  const [nombre, valor] = cookie.split('=');
  const [carga, firma] = valor.split('.');
  const otraCarga = Buffer.from(JSON.stringify({ id: 'dueno', correo: 'x', editor: true, exp: 9e9 })).toString('base64url');
  assert.equal((await pedir(env, '/api/yo', { cookie: `${nombre}=${otraCarga}.${firma}` })).status, 401);
  assert.equal((await pedir({ ...env, SESION_FIRMA: 'g'.repeat(48) }, '/api/yo', { cookie: `${nombre}=${carga}.${firma}` })).status, 401);
});

test('los enlaces del equipo consultan, se guardan solo como hash y se revocan al instante', async () => {
  const env = await entorno();
  const { cookie } = await entrar(env, TOKEN_DUENO);
  const creado = await (await pedir(env, '/api/enlaces', { metodo: 'POST', cookie, cuerpo: { nombre: 'Persona Ficticia', correo: 'persona@ejemplo.com' } })).json();
  assert.ok(creado.url.startsWith(`${BASE}/entrar#`));
  const token = creado.url.split('#')[1];
  const guardado = await (await env.DATOS.get('accesos/enlaces.json')).text();
  assert.ok(!guardado.includes(token), 'el token no se guarda');
  assert.ok(guardado.includes(await hashToken(token)));
  const lista = await (await pedir(env, '/api/enlaces', { cookie })).json();
  assert.equal(lista.enlaces[0].hash, undefined);

  const equipo = await entrar(env, token);
  const yo = await (await pedir(env, '/api/yo', { cookie: equipo.cookie })).json();
  assert.deepEqual(yo, { ok: true, correo: 'persona@ejemplo.com', editor: false, rol: 'equipo' });
  assert.equal((await pedir(env, '/api/datos', { cookie: equipo.cookie })).status, 403, 'consulta no edita');
  assert.equal((await pedir(env, '/api/enlaces', { cookie: equipo.cookie })).status, 403);

  await pedir(env, `/api/enlaces/${creado.enlace.id}/revocar`, { metodo: 'POST', cookie });
  assert.equal((await pedir(env, '/api/yo', { cookie: equipo.cookie })).status, 401, 'revocado: la sesión cae');
  assert.equal((await entrar(env, token)).r.status, 401);
});

test('crear enlaces exige la propia app', async () => {
  const env = await entorno();
  const { cookie } = await entrar(env, TOKEN_DUENO);
  const ajeno = await pedir(env, '/api/enlaces', { metodo: 'POST', cookie, cuerpo: { nombre: 'X' }, cabeceras: { 'sec-fetch-site': 'cross-site' } });
  assert.equal(ajeno.status, 403);
  const entrarAjeno = await pedir(env, '/api/entrar', { metodo: 'POST', cuerpo: { token: TOKEN_DUENO }, cabeceras: { 'sec-fetch-site': 'cross-site' } });
  assert.equal(entrarAjeno.status, 403);
});

test('tras 10 intentos fallidos por hora, esa IP queda bloqueada (aun con el enlace bueno)', async () => {
  const env = await entorno();
  for (let i = 0; i < 10; i += 1) assert.equal((await entrar(env, generarToken())).r.status, 401);
  assert.equal((await entrar(env, TOKEN_DUENO)).r.status, 429);
  assert.equal((await entrar(env, TOKEN_DUENO, { ip: '2.2.2.2' })).r.status, 200, 'otra IP sigue entrando');
});

test('muchos intentos desde muchas IP no bloquean la entrada del dueño', async () => {
  const env = await entorno();
  for (let i = 0; i < 150; i += 1) await entrar(env, generarToken(), { ip: `10.0.${Math.floor(i / 9)}.${i % 9}` });
  assert.equal((await entrar(env, TOKEN_DUENO, { ip: '3.3.3.3' })).r.status, 200);
});

test('sin los secretos de enlaces, entrar no existe', async () => {
  const env = await entorno();
  delete env.SESION_FIRMA;
  assert.equal((await entrar(env, TOKEN_DUENO)).r.status, 404);
});

test('acceso abierto (temporal): edita sin sesión y lo declara en /api/yo', async () => {
  const env = { ...(await entorno()), ACCESO_ABIERTO: 'si' };
  const yo = await pedir(env, '/api/yo');
  assert.equal(yo.status, 200);
  const cuerpo = await yo.json();
  assert.equal(cuerpo.editor, true);
  assert.equal(cuerpo.abierto, true);
  const entrar = await pedir(env, '/entrar');
  assert.equal(entrar.status, 302);
  const cerrado = await pedir(await entorno(), '/api/yo');
  assert.equal(cerrado.status, 401, 'sin la variable, vuelve a pedir sesión');
});
