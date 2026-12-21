// Recordatorios por correo desde Gmail: conectar, enviar al mandar /recordar,
// fallar sin perder el recordatorio y desconectar, con un Google falso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { crearWorker } from '../src/worker.js';
import { ChatArtTracker } from '../src/chat-do.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { crearEnlace, generarToken, hashToken } from '../src/enlaces.js';
import { URL_TOKEN } from '../src/drive.js';
import { CLAVE_DRIVE_DUENO, URL_REVOCAR } from '../src/drive-conexion.js';
import { ALCANCE_GMAIL, CLAVE_GMAIL_DUENO, encabezado, mensajeMime, olvidarTokenGmail, URL_ENVIAR } from '../src/gmail.js';
import { CLAVE_CALENDARIO_DUENO } from '../src/calendario-google.js';
import { CLAVE_DATOS } from '../src/datos.js';
import { r2Falso } from './r2-falso.mjs';

const TOKEN_DUENO = generarToken();
const BASE = 'https://arttracker.ejemplo.com';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

const chatFalso = () => {
  const db = new DatabaseSync(':memory:');
  const objeto = new ChatArtTracker({ storage: { sql: { exec: (q, ...v) => { const filas = db.prepare(q).all(...v); return { toArray: () => filas }; } } } });
  return { idFromName: (n) => n, get: () => ({ fetch: (url, init) => objeto.fetch(url instanceof Request ? url : new Request(url, init)) }) };
};

const DATOS = {
  ajustes: { espacio: { equipoAbierto: true } },
  responsables: [
    { id: 'r0', nombre: 'Dueño', correo: 'dueno@ejemplo.com' },
    { id: 'r1', nombre: 'Ana Rojas', correo: 'ana@ejemplo.com' },
    { id: 'r2', nombre: 'Luis Paz' },
  ],
  proyectos: [{ id: 'p1', nombre: 'Estudio Alfa', entregables: [{ id: 'e1', nombre: 'Base codificada ñandú', fecha: '2026-12-23', responsableId: 'r1' }] }],
};
const RECORDAR = '/recordar Se debe tener la base para revisarla.\nPara @[23 dic](fecha:2026-12-23): @[Ana](persona:r1) @[Base](entregable:p1/e1)';

async function preparar({ alcance = `openid email ${ALCANCE_GMAIL}`, respuestaEnvio = () => Response.json({ id: 'x' }), refresco = true } = {}) {
  olvidarTokenGmail();
  const g = { enviados: [], revocados: [] };
  const fetchImpl = async (url, opciones = {}) => {
    if (url === URL_TOKEN) {
      const c = new URLSearchParams(opciones.body);
      if (c.get('grant_type') === 'authorization_code') {
        return Response.json({ access_token: 't', expires_in: 3600, scope: alcance, id_token: `a.${b64({ email: 'Dueno@Ejemplo.com' })}.f`, refresh_token: 'refresco-gmail' });
      }
      return refresco ? Response.json({ access_token: 'tok-gmail', expires_in: 3600 }) : Response.json({ error: 'invalid_grant' }, { status: 400 });
    }
    if (url === URL_REVOCAR) { g.revocados.push(new URLSearchParams(opciones.body).get('token')); return new Response(''); }
    if (url === URL_ENVIAR) {
      assert.equal(opciones.headers.authorization, 'Bearer tok-gmail');
      g.enviados.push(Buffer.from(JSON.parse(opciones.body).raw, 'base64url').toString('utf8'));
      return respuestaEnvio();
    }
    throw new Error(`URL inesperada: ${url}`);
  };
  const worker = crearWorker({ fetchImpl });
  const env = {
    ENLACE_DUENO_HASH: await hashToken(TOKEN_DUENO), SESION_FIRMA: 'f'.repeat(48), EDITORES: 'dueno@ejemplo.com',
    GOOGLE_CLIENT_ID: '1234-prueba.apps.googleusercontent.com', GOOGLE_CLIENT_SECRET: 'secreto',
    DATOS: r2Falso(), CHAT: chatFalso(), ASSETS: { fetch: async () => new Response('app') },
  };
  const pedir = (ruta, { metodo = 'GET', cuerpo, cookie, cabeceras = {} } = {}) => {
    const headers = new Headers({ 'sec-fetch-site': 'same-origin', 'x-arttracker-version': VERSION_SERVIDA, ...cabeceras });
    if (cookie) headers.set('cookie', cookie);
    return worker.fetch(new Request(`${BASE}${ruta}`, { method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) }), env);
  };
  const entrar = async (token) => (await pedir('/api/entrar', { metodo: 'POST', cuerpo: { token } })).headers.get('set-cookie').split(';')[0];
  const cookie = await entrar(TOKEN_DUENO);
  await env.DATOS.put(CLAVE_DATOS, JSON.stringify(DATOS));
  const conectar = async () => {
    const r = await pedir('/api/gmail/conectar', { metodo: 'POST', cookie, cuerpo: {} });
    const url = new URL((await r.json()).url);
    const c = r.headers.get('set-cookie').split(';')[0];
    return { url, vuelta: await pedir(`/api/gmail/conectar/vuelta?state=${url.searchParams.get('state')}&code=c`, { cookie: c, cabeceras: { 'sec-fetch-site': 'cross-site' } }) };
  };
  const recordar = async (texto = RECORDAR, con = cookie) => {
    const r = await pedir('/api/chat/recordar', { metodo: 'POST', cookie: con, cuerpo: { canal: 'general', texto } });
    const cuerpo = await r.json();
    assert.equal(r.status, 200, JSON.stringify(cuerpo));
    return cuerpo;
  };
  return { env, g, pedir, entrar, cookie, conectar, recordar };
}
const parte = (mime, tipo) => Buffer.from(mime.split(`Content-Type: ${tipo}`)[1].split('\r\n\r\n')[1].split('\r\n--')[0], 'base64').toString('utf8');

test('sin conectar, el recordatorio queda solo en la app', async () => {
  const { recordar, g } = await preparar();
  const r = await recordar();
  assert.equal(r.avisoCorreo, undefined);
  assert.equal(g.enviados.length, 0);
});

test('conectado, cada persona nombrada recibe su correo', async () => {
  const { conectar, recordar, g, pedir, cookie } = await preparar();
  const { url, vuelta } = await conectar();
  assert.equal(url.searchParams.get('scope'), `openid email ${ALCANCE_GMAIL}`);
  assert.equal(url.searchParams.get('redirect_uri'), `${BASE}/api/gmail/conectar/vuelta`);
  assert.equal(vuelta.status, 200);
  const estado = await (await pedir('/api/gmail', { cookie })).json();
  assert.equal(estado.cuenta, 'dueno@ejemplo.com');
  assert.ok(!JSON.stringify(estado).includes('refresco'));
  const r = await recordar();
  assert.equal(r.avisoCorreo, undefined);
  assert.equal(g.enviados.length, 1);
  assert.match(g.enviados[0], /^To: ana@ejemplo\.com\r\nSubject: =\?UTF-8\?B\?/);
  const texto = parte(g.enviados[0], 'text/plain');
  assert.match(texto, /Está pendiente para el 23 de diciembre:\n- Base codificada ñandú \(Estudio Alfa\)\n\nSe debe tener la base para revisarla\./);
  assert.ok(texto.includes(`${BASE}/#/equipo/chat?canal=general`));
});

test('quien no tiene correo se dice; uno mismo no se escribe', async () => {
  const { conectar, recordar, g } = await preparar();
  await conectar();
  const r = await recordar('/recordar @[Luis](persona:r2) y @[Yo](persona:r0) mandar las horas');
  assert.equal(g.enviados.length, 0);
  assert.match(r.avisoCorreo, /Sin correo en Equipo: Luis Paz/);
});

test('si Gmail falla, el recordatorio queda y se avisa por qué', async () => {
  const apagada = await preparar({ respuestaEnvio: () => Response.json({ error: { errors: [{ reason: 'accessNotConfigured' }] } }, { status: 403 }) });
  await apagada.conectar();
  const r = await apagada.recordar();
  assert.ok(r.mensaje.id);
  assert.match(r.avisoCorreo, /no salió por correo a Ana Rojas\. Falta activar la Gmail API/);
  const vencida = await preparar({ refresco: false });
  await vencida.conectar();
  assert.match((await vencida.recordar()).avisoCorreo, /venció o se retiró/);
});

test('un recordatorio del equipo no sale desde el Gmail de coordinación', async () => {
  const { env, conectar, recordar, entrar, pedir, g } = await preparar();
  await conectar();
  const { token } = await crearEnlace(env.DATOS, { nombre: 'Ana', correo: 'ana@ejemplo.com', personaId: 'r1' });
  const cookieAna = await entrar(token);
  await recordar('/recordar @[Dueño](persona:r0) revisar la base', cookieAna);
  assert.equal(g.enviados.length, 0);
  assert.equal((await pedir('/api/gmail', { cookie: cookieAna })).status, 403);
});

test('sin el permiso de enviar no queda conectado', async () => {
  const { conectar, env } = await preparar({ alcance: 'openid email' });
  const { vuelta } = await conectar();
  assert.equal(vuelta.status, 400);
  assert.match(await vuelta.text(), /Falta el permiso de Gmail/);
  assert.ok(!env.DATOS.objetos.has(CLAVE_GMAIL_DUENO));
});

test('desconectar retira el permiso, salvo que Drive use la misma cuenta', async () => {
  const sola = await preparar();
  await sola.conectar();
  await sola.pedir('/api/gmail/desconectar', { metodo: 'POST', cookie: sola.cookie, cuerpo: {} });
  assert.deepEqual(sola.g.revocados, ['refresco-gmail']);
  const conDrive = await preparar();
  await conDrive.conectar();
  await conDrive.env.DATOS.put(CLAVE_DRIVE_DUENO, JSON.stringify({ refreshToken: 'd', correo: 'dueno@ejemplo.com' }));
  await conDrive.pedir('/api/gmail/desconectar', { metodo: 'POST', cookie: conDrive.cookie, cuerpo: {} });
  assert.deepEqual(conDrive.g.revocados, []);
  assert.equal((await (await conDrive.pedir('/api/gmail', { cookie: conDrive.cookie })).json()).conectado, false);
});

test('desconectar Drive o Calendar no tumba Gmail si usan la misma cuenta', async () => {
  const { conectar, env, pedir, cookie, g } = await preparar();
  await conectar();
  for (const [ruta, clave] of [['drive', CLAVE_DRIVE_DUENO], ['calendario', CLAVE_CALENDARIO_DUENO]]) {
    await env.DATOS.put(clave, JSON.stringify({ refreshToken: ruta, correo: 'dueno@ejemplo.com' }));
    assert.equal((await pedir(`/api/${ruta}/desconectar`, { metodo: 'POST', cookie, cuerpo: {} })).status, 200);
    assert.deepEqual(g.revocados, []);
    await env.DATOS.put(clave, JSON.stringify({ refreshToken: ruta, correo: 'otra@ejemplo.com' }));
    await pedir(`/api/${ruta}/desconectar`, { metodo: 'POST', cookie, cuerpo: {} });
    assert.deepEqual(g.revocados.splice(0), [ruta]);
  }
});

test('el asunto no deja colar encabezados y no parte letras', () => {
  const e = encabezado(`Base\r\nBcc: otro@ejemplo.com ${'ñ'.repeat(60)}`);
  assert.ok(e.split('\r\n').every((l, i) => (i ? l.startsWith(' =?UTF-8?B?') : l.startsWith('=?UTF-8?B?')) && l.length <= 76));
  const leido = e.split('\r\n ').map((t) => Buffer.from(t.slice(10, -2), 'base64').toString('utf8')).join('');
  assert.equal(leido, `Base Bcc: otro@ejemplo.com ${'ñ'.repeat(60)}`);
  assert.equal(mensajeMime({ para: 'a@b.c', asunto: 'x', texto: 't', html: 'h' }).match(/^To:/gm).length, 1);
});
