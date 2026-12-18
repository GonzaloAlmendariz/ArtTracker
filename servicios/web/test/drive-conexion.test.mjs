// «Conectar Drive» desde Ajustes: ida a Google, vuelta, uso y desconexión,
// con un Google falso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { generarToken, hashToken } from '../src/enlaces.js';
import { _olvidarToken, ALCANCE, URL_ARCHIVOS, URL_TOKEN } from '../src/drive.js';
import { CLAVE_DRIVE_DUENO, URL_AUTORIZAR, URL_REVOCAR } from '../src/drive-conexion.js';
import { r2Falso } from './r2-falso.mjs';
import { carteraFicticia } from '../../../app/src/lib/fixtures/cartera-ficticia.js';
import { migrarDatos } from '../../../app/src/lib/domain.js';

const TOKEN_DUENO = generarToken();
const BASE = 'https://arttracker.ejemplo.com';
const CLIENTE = '1234-prueba.apps.googleusercontent.com';
const RAIZ = 'raizProyecto001';
const CARPETA = 'application/vnd.google-apps.folder';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const idToken = (email) => `${b64({ alg: 'RS256' })}.${b64({ email, email_verified: true })}.firma`;

function googleFalso({ alcance = `openid email ${ALCANCE}`, sinRefresco = false } = {}) {
  const g = { canjes: [], revocados: [], refrescos: [] };
  g.fetchImpl = async (url, opciones = {}) => {
    if (url === URL_TOKEN) {
      const cuerpo = Object.fromEntries(new URLSearchParams(opciones.body));
      if (cuerpo.grant_type === 'authorization_code') {
        g.canjes.push(cuerpo);
        if (cuerpo.code !== 'codigo-bueno' || cuerpo.client_secret !== 'secreto-cliente') return Response.json({ error: 'invalid_grant' }, { status: 400 });
        return Response.json({
          access_token: 'tok-inicial', expires_in: 3600, scope: alcance, id_token: idToken('Dueno@Ejemplo.com'),
          ...(sinRefresco ? {} : { refresh_token: 'refresco-app' }),
        });
      }
      g.refrescos.push(cuerpo);
      if (cuerpo.refresh_token === 'refresco-app' && cuerpo.client_id === CLIENTE && cuerpo.client_secret === 'secreto-cliente') {
        return Response.json({ access_token: 'tok-app', expires_in: 3600 });
      }
      return Response.json({ error: 'invalid_grant' }, { status: 400 });
    }
    if (url === URL_REVOCAR) {
      g.revocados.push(new URLSearchParams(opciones.body).get('token'));
      return new Response('', { status: 200 });
    }
    if (url.startsWith(URL_ARCHIVOS)) {
      if (opciones.headers?.authorization !== 'Bearer tok-app') return new Response('', { status: 401 });
      if (new URL(url).pathname.endsWith(`/files/${RAIZ}`)) return Response.json({ id: RAIZ, mimeType: CARPETA });
      return Response.json({ files: [] });
    }
    throw new Error(`URL inesperada: ${url}`);
  };
  return g;
}

async function preparar(extra = {}, opcionesGoogle = {}) {
  _olvidarToken();
  const google = googleFalso(opcionesGoogle);
  const worker = crearWorker({ fetchImpl: google.fetchImpl });
  const env = {
    ENLACE_DUENO_HASH: await hashToken(TOKEN_DUENO), SESION_FIRMA: 'f'.repeat(48), EDITORES: 'dueno@ejemplo.com',
    GOOGLE_CLIENT_ID: CLIENTE, GOOGLE_CLIENT_SECRET: 'secreto-cliente',
    DATOS: r2Falso(), ASSETS: { fetch: async () => new Response('app') }, ...extra,
  };
  const pedir = (ruta, { metodo = 'GET', cuerpo, cookie, cabeceras = {} } = {}) => {
    const headers = new Headers({ 'sec-fetch-site': 'same-origin', 'x-arttracker-version': VERSION_SERVIDA, ...cabeceras });
    if (cookie) headers.set('cookie', cookie);
    if (cuerpo !== undefined) headers.set('content-type', 'application/json');
    return worker.fetch(new Request(`${BASE}${ruta}`, { method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) }), env);
  };
  const entrada = await pedir('/api/entrar', { metodo: 'POST', cuerpo: { token: TOKEN_DUENO } });
  const cookie = entrada.headers.get('set-cookie').split(';')[0];
  const datos = migrarDatos(carteraFicticia());
  datos.proyectos[0].driveUrl = `https://drive.google.com/drive/folders/${RAIZ}`;
  assert.equal((await pedir('/api/datos', { metodo: 'PUT', cookie, cuerpo: datos, cabeceras: { 'if-none-match': '*' } })).status, 200);
  return { env, pedir, cookie, google, proyectoId: datos.proyectos[0].id };
}

// Pide la ida y devuelve { url, cookieDrive } como la vería el navegador.
async function ida(pedir, cookie) {
  const r = await pedir('/api/drive/conectar', { metodo: 'POST', cookie, cuerpo: {} });
  assert.equal(r.status, 200);
  const { url } = await r.json();
  const cookieDrive = r.headers.get('set-cookie').split(';')[0];
  assert.match(r.headers.get('set-cookie'), /Path=\/api\/drive\/conectar\/vuelta; HttpOnly; Secure; SameSite=Lax/);
  return { url: new URL(url), cookieDrive };
}
// La vuelta llega desde Google: sin la cookie de sesión (SameSite=Strict).
const vuelta = (pedir, { state, code = 'codigo-bueno', cookieDrive, extra = '' }) => pedir(
  `/api/drive/conectar/vuelta?state=${state}&code=${code}${extra}`,
  { cookie: cookieDrive, cabeceras: { 'sec-fetch-site': 'cross-site' } },
);

test('sin el secreto del cliente no se ofrece conectar', async () => {
  const { pedir, cookie } = await preparar({ GOOGLE_CLIENT_SECRET: '' });
  assert.deepEqual(await (await pedir('/api/drive', { cookie })).json(), { ok: true, conectado: false, modo: null, puedeConectar: false });
  assert.equal((await pedir('/api/drive/conectar', { metodo: 'POST', cookie, cuerpo: {} })).status, 409);
});

test('conectar Drive: ida con el permiso justo, vuelta, y la app lee con esa cuenta', async () => {
  const { pedir, cookie, google, proyectoId, env } = await preparar();
  assert.deepEqual(await (await pedir('/api/drive', { cookie })).json(), { ok: true, conectado: false, modo: null, puedeConectar: true });

  const { url, cookieDrive } = await ida(pedir, cookie);
  assert.equal(`${url.origin}${url.pathname}`, URL_AUTORIZAR);
  assert.equal(url.searchParams.get('client_id'), CLIENTE);
  assert.equal(url.searchParams.get('redirect_uri'), `${BASE}/api/drive/conectar/vuelta`);
  assert.equal(url.searchParams.get('scope'), `openid email ${ALCANCE}`);
  assert.equal(url.searchParams.get('access_type'), 'offline');
  assert.equal(url.searchParams.get('prompt'), 'consent');
  const state = url.searchParams.get('state');
  assert.equal(cookieDrive, `at_drive=${state}`);

  const r = await vuelta(pedir, { state, cookieDrive });
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Drive conectado[\s\S]*dueno@ejemplo\.com/);
  assert.match(r.headers.get('set-cookie'), /at_drive=; .*Max-Age=0/);
  assert.equal(google.canjes[0].redirect_uri, `${BASE}/api/drive/conectar/vuelta`);

  const estado = await (await pedir('/api/drive', { cookie })).json();
  assert.equal(estado.conectado, true);
  assert.equal(estado.modo, 'dueno');
  assert.equal(estado.cuenta, 'dueno@ejemplo.com');
  assert.equal(estado.desdeLaApp, true);
  assert.ok(!JSON.stringify(estado).includes('refresco-app'), 'el token nunca sale por la API');

  const lectura = await pedir(`/api/drive/proyectos/${proyectoId}`, { cookie });
  assert.equal(lectura.status, 200);
  assert.equal(google.refrescos.at(-1).refresh_token, 'refresco-app');

  // La misma vuelta no sirve dos veces.
  const repetida = await vuelta(pedir, { state, cookieDrive });
  assert.equal(repetida.status, 400);
  assert.ok(env.DATOS.objetos.has(CLAVE_DRIVE_DUENO));
});

test('la vuelta exige la cookie del mismo navegador y un state emitido por el servidor', async () => {
  const { pedir, cookie, google } = await preparar();
  const { url, cookieDrive } = await ida(pedir, cookie);
  const state = url.searchParams.get('state');
  assert.equal((await vuelta(pedir, { state, cookieDrive: undefined })).status, 400, 'sin cookie');
  assert.equal((await vuelta(pedir, { state, cookieDrive: 'at_drive=otro' })).status, 400, 'cookie distinta');
  const inventado = 'a'.repeat(72);
  assert.equal((await vuelta(pedir, { state: inventado, cookieDrive: `at_drive=${inventado}` })).status, 400, 'state falso');
  assert.equal(google.canjes.length, 0, 'no se canjea nada sin pasar las comprobaciones');
  // Quien no está conectado no puede pedir la ida.
  assert.equal((await pedir('/api/drive/conectar', { metodo: 'POST', cuerpo: {} })).status, 401);
  // Desde otro sitio tampoco.
  assert.equal((await pedir('/api/drive/conectar', { metodo: 'POST', cookie, cuerpo: {}, cabeceras: { 'sec-fetch-site': 'cross-site' } })).status, 403);
});

test('si la persona quita la casilla de Drive o niega el permiso, lo dice y no guarda nada', async () => {
  const sinCasilla = await preparar({}, { alcance: 'openid email' });
  const a = await ida(sinCasilla.pedir, sinCasilla.cookie);
  const r = await vuelta(sinCasilla.pedir, { state: a.url.searchParams.get('state'), cookieDrive: a.cookieDrive });
  assert.equal(r.status, 400);
  assert.match(await r.text(), /Falta el permiso de Drive/);
  assert.equal((await (await sinCasilla.pedir('/api/drive', { cookie: sinCasilla.cookie })).json()).conectado, false);

  const negado = await preparar();
  const b = await ida(negado.pedir, negado.cookie);
  const n = await negado.pedir(`/api/drive/conectar/vuelta?state=${b.url.searchParams.get('state')}&error=access_denied`, { cookie: b.cookieDrive });
  assert.equal(n.status, 400);
  assert.match(await n.text(), /No diste el permiso/);
});

test('desconectar revoca en Google y deja Drive sin conectar', async () => {
  const { pedir, cookie, google } = await preparar();
  const { url, cookieDrive } = await ida(pedir, cookie);
  await vuelta(pedir, { state: url.searchParams.get('state'), cookieDrive });
  const r = await pedir('/api/drive/desconectar', { metodo: 'POST', cookie, cuerpo: {} });
  assert.equal(r.status, 200);
  assert.deepEqual(google.revocados, ['refresco-app']);
  assert.equal((await (await pedir('/api/drive', { cookie })).json()).conectado, false);
});

test('una conexión por variables del servidor manda sobre la de la app', async () => {
  const { pedir, cookie } = await preparar({ DRIVE_MODO: 'dueno', DRIVE_CLIENT_ID: 'x', DRIVE_CLIENT_SECRET: 'y', DRIVE_REFRESH_TOKEN: 'z' });
  const estado = await (await pedir('/api/drive', { cookie })).json();
  assert.equal(estado.modo, 'dueno');
  assert.equal(estado.puedeConectar, false);
  assert.equal(estado.desdeLaApp, undefined);
});

test('cambiar de cuenta no reusa el token de acceso de la cuenta anterior aunque el isolate no lo olvide', async () => {
  const { tokenDrive } = await import('../src/drive.js');
  _olvidarToken();
  const pedidos = [];
  const fetchImpl = async (_url, opciones) => {
    const t = new URLSearchParams(opciones.body).get('refresh_token');
    pedidos.push(t);
    return Response.json({ access_token: `tok-${t}`, expires_in: 3600 });
  };
  const base = { DRIVE_MODO: 'dueno', DRIVE_CLIENT_ID: CLIENTE, DRIVE_CLIENT_SECRET: 's' };
  assert.equal(await tokenDrive({ ...base, DRIVE_REFRESH_TOKEN: 'cuenta-a' }, { fetchImpl }), 'tok-cuenta-a');
  assert.equal(await tokenDrive({ ...base, DRIVE_REFRESH_TOKEN: 'cuenta-b' }, { fetchImpl }), 'tok-cuenta-b');
  assert.deepEqual(pedidos, ['cuenta-a', 'cuenta-b']);
});
