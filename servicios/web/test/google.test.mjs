// «Entrar con Google» (tanda 2): comprobante con llaves falsas, como las
// pruebas de Access. Rechaza un correo fuera de la lista, uno sin verificar,
// un comprobante vencido, uno de otra app, otro nonce y otra llave.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { _olvidarLlaves } from '../src/acceso.js';
import {
  abrirSesionGoogle, cerrarSesionesGoogle, CLAVE_SESIONES, LLAVES_GOOGLE, nonceEmitido, nuevoNonce, verificarComprobante,
} from '../src/google.js';
import { r2Falso } from './r2-falso.mjs';
import { carteraFicticia } from '../../../app/src/lib/fixtures/cartera-ficticia.js';
import { migrarDatos } from '../../../app/src/lib/domain.js';

const CLIENTE = '1234-prueba.apps.googleusercontent.com';
const DUENO = 'dueno@ejemplo.com';
const BASE = 'https://arttracker.ejemplo.com';

const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
const par = () => crypto.subtle.generateKey(
  { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
  true, ['sign', 'verify'],
);
const { privateKey, publicKey } = await par();
const ajena = await par();
const jwkPublica = { ...(await crypto.subtle.exportKey('jwk', publicKey)), kid: 'g1', alg: 'RS256', use: 'sig' };
let pedidasLlaves = 0;
const fetchImpl = async (url) => {
  assert.equal(url, LLAVES_GOOGLE);
  pedidasLlaves += 1;
  return new Response(JSON.stringify({ keys: [jwkPublica] }));
};

async function firmar(carga, { llave = privateKey, kid = 'g1' } = {}) {
  const cabecera = b64url(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' }));
  const cuerpo = b64url(JSON.stringify(carga));
  const firma = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', llave, new TextEncoder().encode(`${cabecera}.${cuerpo}`));
  return `${cabecera}.${cuerpo}.${b64url(new Uint8Array(firma))}`;
}
const ahora = () => Math.floor(Date.now() / 1000);
const carga = (email, extra = {}) => ({
  iss: 'https://accounts.google.com', aud: CLIENTE, email, email_verified: true, name: 'Nombre Ficticio',
  iat: ahora(), exp: ahora() + 600, ...extra,
});

const worker = crearWorker({ fetchImpl });
const entorno = (extra = {}) => ({
  GOOGLE_CLIENT_ID: CLIENTE,
  SESION_FIRMA: 'f'.repeat(48),
  EDITORES: DUENO,
  DATOS: r2Falso(),
  ASSETS: { fetch: async () => new Response('<!doctype html>app') },
  ...extra,
});

function pedir(env, ruta, { metodo = 'GET', cuerpo, cookie, cabeceras = {} } = {}) {
  const headers = new Headers({ 'sec-fetch-site': 'same-origin', 'x-arttracker-version': VERSION_SERVIDA, ...cabeceras });
  if (cookie) headers.set('cookie', cookie);
  if (cuerpo !== undefined) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(`${BASE}${ruta}`, {
    method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  }), env);
}
// Un comprobante con un nonce emitido por el servidor de `env`.
async function comprobante(env, email, extra = {}, opciones = {}) {
  const nonce = await nuevoNonce(env);
  return { credential: await firmar(carga(email, { nonce, ...extra }), opciones), nonce };
}
async function entrarGoogle(env, entrada, { nonce = entrada?.nonce } = {}) {
  const credential = typeof entrada === 'string' ? entrada : entrada.credential;
  const r = await pedir(env, '/api/entrar-google', { metodo: 'POST', cuerpo: { credential }, cookie: nonce ? `at_nonce=${nonce}` : undefined });
  const sesion = (r.headers.getSetCookie?.() ?? [r.headers.get('set-cookie') ?? '']).find((c) => c.startsWith('at_sesion=')) ?? '';
  return { r, cookie: sesion.split(';')[0] };
}

const cartera = (retirada = false) => {
  const d = migrarDatos(carteraFicticia());
  d.responsables = d.responsables.map((r) => ({
    ...r,
    correo: { 'r-fic-ana': DUENO, 'r-fic-bruno': 'bruno@ejemplo.com' }[r.id] ?? null,
    ...(retirada && r.id === 'r-fic-bruno' ? { estado: 'retirado' } : {}),
  }));
  return d;
};
async function conDatos(extra) {
  const env = entorno(extra);
  const { cookie: dueno } = await entrarGoogle(env, await comprobante(env, DUENO));
  const subida = await pedir(env, '/api/datos', { metodo: 'PUT', cookie: dueno, cuerpo: cartera(), cabeceras: { 'if-none-match': '*' } });
  assert.equal(subida.status, 200);
  return { env, dueno, etag: subida.headers.get('etag') };
}

test('/entrar muestra el botón de Google con su nonce y la política que lo deja cargar', async () => {
  const r = await pedir(entorno(), '/entrar');
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, new RegExp(`data-cliente="${CLIENTE.replace(/\./g, '\\.')}"`));
  const nonce = html.match(/data-nonce="([0-9a-f]+)"/)?.[1];
  assert.ok(nonce, 'lleva nonce');
  const cookie = r.headers.get('set-cookie');
  assert.match(cookie, new RegExp(`^at_nonce=${nonce};`));
  for (const marca of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/entrar-google']) assert.ok(cookie.includes(marca), marca);
  const csp = r.headers.get('content-security-policy');
  assert.match(csp, /script-src 'unsafe-inline' https:\/\/accounts\.google\.com\/gsi\/client/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(r.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
  assert.doesNotMatch(html, /<input id="enlace"/, 'sin enlaces configurados no se ofrece pegar uno');

  const sinGoogle = await pedir(entorno({ GOOGLE_CLIENT_ID: '' }), '/entrar');
  assert.doesNotMatch(await sinGoogle.text(), /accounts\.google\.com/);
  assert.equal(sinGoogle.headers.get('set-cookie'), null);
  assert.equal((await pedir(entorno({ GOOGLE_CLIENT_ID: 'otra-cosa' }), '/api/entrar-google', { metodo: 'POST', cuerpo: {} })).status, 404);
});

test('coordinación entra con Google y recibe la cookie de sesión con su rol', async () => {
  _olvidarLlaves();
  const env = entorno();
  const { r, cookie } = await entrarGoogle(env, await comprobante(env, 'Dueno@Ejemplo.com'));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, correo: DUENO, editor: true, rol: 'coordinacion' });
  const cookies = r.headers.getSetCookie();
  assert.ok(cookies.some((c) => c.startsWith('at_sesion=') && c.includes('HttpOnly') && c.includes('SameSite=Strict')));
  assert.ok(cookies.some((c) => c.startsWith('at_nonce=;') && c.includes('Max-Age=0')), 'el nonce se borra');
  assert.deepEqual(await (await pedir(env, '/api/yo', { cookie })).json(), { ok: true, correo: DUENO, editor: true, rol: 'coordinacion' });
  // Las llaves de Google se piden una vez y quedan en memoria.
  const antes = pedidasLlaves;
  await entrarGoogle(env, await comprobante(env, DUENO));
  assert.equal(pedidasLlaves, antes);
});

test('rechaza correo fuera de la lista, sin verificar, vencido, de otra app, otro nonce y otra llave', async () => {
  const env = entorno();
  const casos = [
    ['fuera de la lista', await comprobante(env, 'nadie@ejemplo.com'), 403],
    ['sin verificar', await comprobante(env, DUENO, { email_verified: false }), 401],
    ['vencido', await comprobante(env, DUENO, { exp: ahora() - 10 }), 401],
    ['otra app', await comprobante(env, DUENO, { aud: 'otra.apps.googleusercontent.com' }), 401],
    ['otro emisor', await comprobante(env, DUENO, { iss: 'https://otro.ejemplo.com' }), 401],
    ['otra llave', await comprobante(env, DUENO, {}, { llave: ajena.privateKey }), 401],
    ['llave desconocida', await comprobante(env, DUENO, {}, { kid: 'otra' }), 401],
    ['basura', { credential: 'no.es.jwt', nonce: await nuevoNonce(env) }, 401],
  ];
  for (const [caso, entrada, estado] of casos) {
    const { r, cookie } = await entrarGoogle(env, entrada);
    assert.equal(r.status, estado, caso);
    assert.equal(cookie, '', `${caso}: sin cookie`);
  }
  const valido = await comprobante(env, DUENO);
  assert.equal((await entrarGoogle(env, valido, { nonce: await nuevoNonce(env) })).r.status, 401, 'otro nonce del servidor');
  assert.equal((await entrarGoogle(env, valido, { nonce: null })).r.status, 401, 'sin nonce');
  // Un nonce que el servidor no emitió, aunque coincida con el del comprobante.
  const inventado = 'a'.repeat(72);
  const conInventado = { credential: await firmar(carga(DUENO, { nonce: inventado })), nonce: inventado };
  assert.equal((await entrarGoogle(env, conInventado)).r.status, 401, 'nonce inventado');
  // Un nonce vencido.
  const viejo = await nuevoNonce(env, Date.now() - 11 * 60 * 1000);
  assert.equal(await nonceEmitido(env, viejo), false);
  assert.equal((await entrarGoogle(env, { credential: await firmar(carga(DUENO, { nonce: viejo })), nonce: viejo })).r.status, 401, 'nonce vencido');
  const ajenaSitio = await worker.fetch(new Request(`${BASE}/api/entrar-google`, {
    method: 'POST', headers: { 'sec-fetch-site': 'cross-site', 'content-type': 'application/json', cookie: `at_nonce=${valido.nonce}` },
    body: JSON.stringify({ credential: valido.credential }),
  }), env);
  assert.equal(ajenaSitio.status, 403, 'solo desde la propia página');
});

test('un comprobante copiado no sirve dos veces, ni después de cerrar la sesión', async () => {
  const env = entorno();
  const entrada = await comprobante(env, DUENO);
  const primera = await entrarGoogle(env, entrada);
  assert.equal(primera.r.status, 200);
  assert.equal((await pedir(env, '/api/salir', { metodo: 'POST', cookie: primera.cookie })).status, 200);
  const otra = await entrarGoogle(env, entrada);
  assert.equal(otra.r.status, 401);
  assert.equal(otra.cookie, '');
});

test('abrir y cerrar sesiones a la vez no revive una sesión cerrada', async () => {
  const bucket = r2Falso();
  const a = await abrirSesionGoogle(bucket, { correo: 'bruno@ejemplo.com' });
  const [b, cerradas] = await Promise.all([
    abrirSesionGoogle(bucket, { correo: DUENO }),
    cerrarSesionesGoogle(bucket, { correo: 'bruno@ejemplo.com' }),
  ]);
  assert.equal(cerradas, 1);
  const lista = JSON.parse(await (await bucket.get(CLAVE_SESIONES)).text());
  assert.ok(!lista.some((s) => s.id === a.id && !s.cerrada), 'la sesión cerrada no revive');
  assert.ok(lista.some((s) => s.id === b.id && !s.cerrada), 'la nueva queda abierta');
});

test('verificarComprobante acepta email_verified como texto y exige correo', async () => {
  const NONCE = 'abc123';
  const base = { clienteId: CLIENTE, nonce: NONCE, fetchImpl };
  assert.equal((await verificarComprobante(await firmar(carga(DUENO, { email_verified: 'true', nonce: NONCE })), base)).correo, DUENO);
  assert.equal((await verificarComprobante(await firmar(carga('', { nonce: NONCE })), base)).error, 'sin_correo');
  assert.equal((await verificarComprobante(await firmar(carga(DUENO, { iat: ahora() + 3600, nonce: NONCE })), base)).error, 'vencido');
});

test('el equipo solo entra con la entrada del equipo encendida y siendo persona activa', async () => {
  const apagado = await conDatos();
  assert.equal((await entrarGoogle(apagado.env, await comprobante(apagado.env, 'bruno@ejemplo.com'))).r.status, 403, 'apagado hasta la tanda 7');

  const { env, dueno, etag } = await conDatos({ GOOGLE_EQUIPO: 'si' });
  const { r, cookie } = await entrarGoogle(env, await comprobante(env, 'bruno@ejemplo.com'));
  assert.equal(r.status, 200);
  const yo = await (await pedir(env, '/api/yo', { cookie })).json();
  assert.deepEqual([yo.rol, yo.editor, yo.personaId], ['equipo', false, 'r-fic-bruno']);
  assert.equal((await pedir(env, '/api/datos', { cookie })).status, 403, 'el equipo no lee la cartera completa');
  assert.equal((await pedir(env, '/api/sesiones', { cookie })).status, 403, 'ni ve las sesiones');
  assert.equal((await entrarGoogle(env, await comprobante(env, 'carla@ejemplo.com'))).r.status, 403, 'sin correo en su persona no entra');

  // Retirar a la persona corta su acceso en la siguiente petición.
  const retirada = await pedir(env, '/api/datos', { metodo: 'PUT', cookie: dueno, cuerpo: cartera(true), cabeceras: { 'if-match': etag } });
  assert.equal(retirada.status, 200);
  assert.equal((await pedir(env, '/api/yo', { cookie })).status, 401);
  // Y apagar la entrada del equipo también.
  const otra = await conDatos({ GOOGLE_EQUIPO: 'si' });
  const bruno = await entrarGoogle(otra.env, await comprobante(otra.env, 'bruno@ejemplo.com'));
  assert.equal((await pedir({ ...otra.env, GOOGLE_EQUIPO: '' }, '/api/yo', { cookie: bruno.cookie })).status, 401);
});

test('coordinación ve las sesiones abiertas y las cierra todas de una persona', async () => {
  const { env, dueno } = await conDatos({ GOOGLE_EQUIPO: 'si' });
  const telefono = await entrarGoogle(env, await comprobante(env, 'bruno@ejemplo.com'));
  const laptop = await entrarGoogle(env, await comprobante(env, 'bruno@ejemplo.com'));
  const lista = await (await pedir(env, '/api/sesiones', { cookie: dueno })).json();
  const deBruno = lista.sesiones.filter((s) => s.correo === 'bruno@ejemplo.com');
  assert.equal(deBruno.length, 2);
  assert.ok(deBruno.every((s) => s.rol === 'equipo' && s.conAcceso && s.creada && !s.cerrada));

  assert.equal((await pedir(env, '/api/sesiones/cerrar', { metodo: 'POST', cookie: dueno, cuerpo: {} })).status, 400);
  const cerrar = await pedir(env, '/api/sesiones/cerrar', { metodo: 'POST', cookie: dueno, cuerpo: { correo: 'Bruno@ejemplo.com' } });
  assert.deepEqual(await cerrar.json(), { ok: true, cerradas: 2 });
  assert.equal((await pedir(env, '/api/yo', { cookie: telefono.cookie })).status, 401);
  assert.equal((await pedir(env, '/api/yo', { cookie: laptop.cookie })).status, 401);
  assert.equal((await pedir(env, '/api/yo', { cookie: dueno })).status, 200, 'las de otros siguen');
  const despues = await (await pedir(env, '/api/sesiones', { cookie: dueno })).json();
  assert.equal(despues.sesiones.filter((s) => s.correo === 'bruno@ejemplo.com').length, 0);

  const actividad = await (await pedir(env, '/api/actividad', { cookie: dueno })).json();
  const acciones = actividad.actividad.map((e) => e.accion);
  assert.ok(acciones.includes('entrada_google'));
  assert.ok(acciones.includes('sesiones_cerradas'));
});

test('salir cierra la sesión de Google también en el servidor', async () => {
  const env = entorno();
  const { cookie } = await entrarGoogle(env, await comprobante(env, DUENO));
  const salir = await pedir(env, '/api/salir', { metodo: 'POST', cookie });
  assert.equal(salir.status, 200);
  assert.match(salir.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await pedir(env, '/api/yo', { cookie })).status, 401, 'la cookie vieja ya no sirve');
});

test('una cookie de Google no sirve como enlace, ni con otra firma', async () => {
  const env = entorno();
  const { cookie } = await entrarGoogle(env, await comprobante(env, DUENO));
  assert.equal((await pedir({ ...env, SESION_FIRMA: 'g'.repeat(48) }, '/api/yo', { cookie })).status, 401);
  assert.equal((await pedir({ ...env, GOOGLE_CLIENT_ID: '' }, '/api/yo', { cookie })).status, 401, 'sin Google configurado no vale');
});
