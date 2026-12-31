// Recordatorios por correo desde Gmail: conectar, enviar al mandar /recordar,
// fallar sin perder el recordatorio y desconectar, con un Google falso.
import test, { mock } from 'node:test';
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
import { tareaProgramada } from '../src/programado.js';
import { CLAVE_PENDIENTES, enviarPendientes, leerPendientes } from '../src/correos-programados.js';
import { correoPendienteDePedido } from '../src/devoluciones.js';
import { r2Falso } from './r2-falso.mjs';

// Los correos al equipo tienen horario: el martes 22 a las 10:00 de Lima es hora de trabajo.
const enLima = (fecha, hora) => Date.parse(`${fecha}T${hora}:00-05:00`);
mock.timers.enable({ apis: ['Date'], now: enLima('2026-12-22', '10:00') });
const aLas = (fecha, hora) => mock.timers.setTime(enLima(fecha, hora));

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

async function preparar({ hora = '10:00', alcance = `openid email ${ALCANCE_GMAIL}`, respuestaEnvio = () => Response.json({ id: 'x' }), refresco = true } = {}) {
  aLas('2026-12-22', hora);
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
  const pedir = (ruta, { metodo = 'GET', cuerpo, cookie, cabeceras = {}, ctx } = {}) => {
    const headers = new Headers({ 'sec-fetch-site': 'same-origin', 'x-arttracker-version': VERSION_SERVIDA, ...cabeceras });
    if (cookie) headers.set('cookie', cookie);
    return worker.fetch(new Request(`${BASE}${ruta}`, { method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) }), env, ctx);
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
  const vuelta = () => tareaProgramada(env, { fetchImpl }).then((r) => r.pendientes);
  return { env, g, vuelta, pedir, entrar, cookie, conectar, recordar };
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
  assert.ok(texto.includes(`${BASE}/?ver#/equipo/chat?canal=general`));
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

// ---- Devolver una entrega -------------------------------------------------
const devuelta = (extra = {}) => ({
  ...DATOS,
  proyectos: [{
    ...DATOS.proyectos[0],
    entregables: [{
      ...DATOS.proyectos[0].entregables[0], estado: 'en_curso', responsableIds: ['r1', 'r0'],
      rondas: [{
        n: 1, enviadoEn: '2026-12-22T14:00:00Z', enviadoPor: 'r1', resultado: 'comentarios', comentarios: 'Falta una hoja', cerradaEn: '2026-12-22T17:00:00Z',
        plazoCorreccion: '2026-12-22', observaciones: [{ id: 'o1', texto: 'Falta una hoja', estado: 'pendiente' }],
      }],
      ...extra,
    }],
  }],
});
async function prepararDevolucion(opciones, extra) {
  const t = await preparar(opciones);
  await t.env.DATOS.put(CLAVE_DATOS, JSON.stringify(devuelta(extra)));
  const devolver = async (cuerpo = {}, con = t.cookie, cabeceras) => {
    const r = await t.pedir('/api/devoluciones/correo', { metodo: 'POST', cookie: con, cabeceras, cuerpo: { proyectoId: 'p1', entregableId: 'e1', ronda: 1, ...cuerpo } });
    return { estado: r.status, ...(await r.json()) };
  };
  return { ...t, devolver };
}

test('devolver avisa con el plazo y el enlace a quien envió la entrega, no a quien devuelve', async () => {
  const { conectar, devolver, g } = await prepararDevolucion();
  await conectar();
  const r = await devolver();
  assert.deepEqual([r.estado, r.enviados, r.faltan, r.porque], [200, ['Ana Rojas'], [], undefined]);
  assert.equal(g.enviados.length, 1);
  assert.match(g.enviados[0], /^To: ana@ejemplo\.com\r\n/);
  const texto = parte(g.enviados[0], 'text/plain');
  assert.match(texto, /Dueño dejó 1 observación, por corregir para el martes 22 de diciembre\.\n/);
  assert.ok(texto.includes(`${BASE}/?ver#/proyectos/p1/insumos-entregables?entregable=e1`));
});

test('si el correo de la devolución no sale, se dice a quién le falta y por qué', async () => {
  const sinGmail = await prepararDevolucion();
  const r = await sinGmail.devolver();
  assert.deepEqual(r.faltan, [{ id: 'r1', nombre: 'Ana Rojas' }]);
  assert.match(r.porque, /Falta conectar Gmail/);
  const vencida = await prepararDevolucion({ refresco: false });
  await vencida.conectar();
  assert.match((await vencida.devolver()).porque, /venció o se retiró/);
  const parcial = await prepararDevolucion({}, { responsableIds: ['r1', 'r2'] });
  await parcial.conectar();
  const p = await parcial.devolver();
  assert.deepEqual([p.enviados, p.faltan], [['Ana Rojas'], [{ id: 'r2', nombre: 'Luis Paz' }]]);
  assert.match(p.porque, /Falta agregar en Equipo el correo de Luis Paz/);
  await parcial.devolver({ solo: ['r2'] });
  assert.equal(parcial.g.enviados.length, 1, 'reintentar no repite el correo a quien ya lo recibió');
});

test('el visto bueno manda su correo solo si sigue dado', async () => {
  const { env, conectar, devolver, g } = await prepararDevolucion();
  await conectar();
  assert.equal((await devolver({ tipo: 'visto_bueno' })).codigo, 'sin_devolver');
  const d = devuelta({ estado: 'aprobado' });
  Object.assign(d.proyectos[0].entregables[0].rondas[0], { resultado: 'visto_bueno' });
  await env.DATOS.put(CLAVE_DATOS, JSON.stringify(d));
  assert.deepEqual((await devolver({ tipo: 'visto_bueno' })).enviados, ['Ana Rojas']);
  assert.equal(g.enviados.length, 1);
  assert.match(parte(g.enviados[0], 'text/plain'), /Dueño dio el visto bueno\. Tu parte de esta entrega ya está terminada\./);
});

test('solo coordinación, desde la app y con la entrega devuelta en esa versión', async () => {
  const t = await prepararDevolucion();
  await t.conectar();
  assert.equal((await t.devolver({ ronda: 2 })).codigo, 'sin_devolver');
  assert.equal((await t.devolver({ entregableId: 'otro' })).codigo, 'sin_devolver');
  assert.equal((await t.devolver({}, t.cookie, { 'sec-fetch-site': 'cross-site' })).estado, 403);
  const { token } = await crearEnlace(t.env.DATOS, { nombre: 'Ana', correo: 'ana@ejemplo.com', personaId: 'r1' });
  assert.equal((await t.devolver({}, await t.entrar(token))).estado, 403);
  await t.env.DATOS.put(CLAVE_DATOS, JSON.stringify(devuelta({ estado: 'aprobado' })));
  assert.equal((await t.devolver()).estado, 409);
  assert.equal(t.g.enviados.length, 0);
});

// ---- El equipo envía una versión -------------------------------------------
async function prepararEnvio(opciones, extra) {
  const t = await prepararDevolucion(opciones, { rondas: [], ...extra });
  const { token } = await crearEnlace(t.env.DATOS, { nombre: 'Ana', correo: 'ana@ejemplo.com', personaId: 'r1' });
  const cookieAna = await t.entrar(token);
  const enviar = async (args = {}, ctx) => {
    const r = await t.pedir('/api/equipo/operaciones', {
      metodo: 'POST', cookie: cookieAna, cabeceras: { 'content-type': 'application/json' }, ctx,
      cuerpo: { operaciones: [{ op: 'equipo.enviar_version', args: { proyectoId: 'p1', entregableId: 'e1', ...args } }] },
    });
    assert.equal(r.status, 200, await r.clone().text());
  };
  return { ...t, enviar };
}

test('cuando el equipo envía una versión, coordinación recibe un correo', async () => {
  const { conectar, enviar, g } = await prepararEnvio();
  await conectar();
  await enviar({ cambios: 'Base limpia <b>' });
  assert.equal(g.enviados.length, 1);
  assert.match(g.enviados[0], /^To: dueno@ejemplo\.com\r\nReply-To: ana@ejemplo\.com\r\n/);
  const texto = parte(g.enviados[0], 'text/plain');
  assert.match(texto, /Ana Rojas envió su versión\.\n\nBase limpia <b>\n/);
  assert.ok(texto.includes(`${BASE}/?ver#/proyectos/p1/insumos-entregables?entregable=e1`));
  assert.ok(parte(g.enviados[0], 'text/html').includes('Base limpia &lt;b&gt;'));
});

test('la versión corregida dice cuántas observaciones se corrigieron', async () => {
  const { conectar, enviar, g } = await prepararEnvio({}, {
    rondas: [{
      n: 1, enviadoEn: '2026-12-22T14:00:00Z', enviadoPor: 'r1', resultado: 'comentarios', cerradaEn: '2026-12-22T17:00:00Z', plazoCorreccion: '2026-12-22',
      observaciones: [{ id: 'o1', texto: 'Uno', atendidaEn: '2026-12-22T18:00:00Z', atendidaPor: 'r1' }, { id: 'o2', texto: 'Dos' }],
    }],
  });
  await conectar();
  await enviar();
  assert.match(parte(g.enviados[0], 'text/plain'), /versión 2\)\nAna Rojas envió la versión corregida: 1 de 2 observaciones corregidas\./);
});

test('sin Gmail, o si falla, el envío del equipo se guarda igual', async () => {
  const sin = await prepararEnvio();
  await sin.enviar();
  assert.equal(sin.g.enviados.length, 0);
  const vencida = await prepararEnvio({ refresco: false });
  await vencida.conectar();
  await vencida.enviar();
  const { novedades } = await (await vencida.pedir('/api/novedades', { cookie: vencida.cookie })).json();
  assert.equal(novedades[0].texto, 'Ana Rojas mandó "Base codificada ñandú" para revisar');
});

test('el correo a coordinación no hace esperar a quien envía', async () => {
  let soltar;
  const espera = new Promise((r) => { soltar = r; });
  const { conectar, enviar, g } = await prepararEnvio({ respuestaEnvio: async () => { await espera; return Response.json({ id: 'x' }); } });
  await conectar();
  const pendientes = [];
  await enviar({}, { waitUntil: (p) => pendientes.push(p) });
  soltar();
  const [r] = await Promise.all(pendientes);
  assert.deepEqual([g.enviados.length, r.enviados], [1, ['r0']]);
});

// ---- Fuera del horario de trabajo -------------------------------------------
test('de noche, la devolución espera a las 8:00 del siguiente día de trabajo', async () => {
  const { conectar, devolver, g, vuelta, env } = await prepararDevolucion({ hora: '22:50' });
  await conectar();
  const r = await devolver();
  assert.deepEqual([r.enviados, r.programados, r.faltan, r.cuando], [[], ['Ana Rojas'], [], 'mañana a las 8:00\u00a0a.\u00a0m.']);
  await devolver(); // pedirlo otra vez no lo duplica
  assert.equal((await leerPendientes(env.DATOS)).length, 1);
  aLas('2026-12-23', '07:50');
  await vuelta();
  assert.equal(g.enviados.length, 0);
  aLas('2026-12-23', '08:00');
  assert.equal((await vuelta()).enviados, 1);
  await vuelta();
  assert.equal(g.enviados.length, 1);
  // El plazo era para el 22: ya pasó, así que no se repite.
  assert.match(parte(g.enviados[0], 'text/plain'), /Dueño dejó 1 observación\.\n/);
  assert.deepEqual(await leerPendientes(env.DATOS), []);
});

test('si al llegar la hora ya no corresponde, el correo no sale', async () => {
  const { env, conectar, devolver, recordar, pedir, entrar, g, vuelta } = await prepararDevolucion({ hora: '19:00' });
  await conectar();
  await devolver();
  const r = await recordar();
  assert.deepEqual([r.avisoCorreo, r.correoEnHora], ['El correo a Ana Rojas sale mañana a las 8:00\u00a0a.\u00a0m.', true]);
  const { token } = await crearEnlace(env.DATOS, { nombre: 'Ana', correo: 'ana@ejemplo.com', personaId: 'r1' });
  assert.equal((await pedir('/api/chat/confirmar', { metodo: 'POST', cookie: await entrar(token), cuerpo: { mensajeId: r.mensaje.id } })).status, 200);
  const d = devuelta({ estado: 'en_revision' });
  d.proyectos[0].entregables[0].rondas.push({ n: 2, enviadoEn: '2026-12-23T02:00:00Z', enviadoPor: 'r1' });
  await env.DATOS.put(CLAVE_DATOS, JSON.stringify(d));
  aLas('2026-12-23', '08:00');
  assert.deepEqual(await vuelta(), { enviados: 0, fallidos: 0, descartados: 2 });
  assert.equal(g.enviados.length, 0);
});

test('dos vueltas a la vez no lo mandan dos veces, y va al correo que la persona tiene al salir', async () => {
  const { env, conectar, recordar, g, vuelta } = await preparar({ hora: '19:00' });
  await conectar();
  await recordar();
  const d = structuredClone(DATOS);
  d.responsables[1].correo = 'ana.nueva@ejemplo.com';
  await env.DATOS.put(CLAVE_DATOS, JSON.stringify(d));
  aLas('2026-12-23', '08:00');
  await Promise.all([vuelta(), vuelta()]);
  assert.deepEqual(g.enviados.map((m) => m.split('\r\n')[0]), ['To: ana.nueva@ejemplo.com']);
});

test('lo que Gmail no acepta se reintenta solo y se avisa una vez a coordinación', async () => {
  let activada = false;
  const respuestaEnvio = () => (activada ? Response.json({ id: 'x' }) : Response.json({ error: { errors: [{ reason: 'accessNotConfigured' }] } }, { status: 403 }));
  const { conectar, devolver, g, vuelta, env, pedir, cookie } = await prepararDevolucion({ respuestaEnvio });
  await conectar();
  const r = await devolver();
  assert.deepEqual([r.faltan.length, r.reintenta, r.porque], [1, true, 'Falta activar la Gmail API en Google Cloud.']);
  aLas('2026-12-22', '10:30');
  assert.equal((await vuelta()).fallidos, 1);
  aLas('2026-12-22', '11:00');
  await vuelta();
  const { novedades } = await (await pedir('/api/novedades', { cookie })).json();
  const avisos = novedades.filter((n) => n.tipo === 'correo');
  assert.deepEqual(avisos.map((n) => [n.texto, n.ruta]), [['No salió el correo a Ana Rojas', '/proyectos/p1/insumos-entregables?entregable=e1']]);
  activada = true;
  aLas('2026-12-22', '11:30');
  assert.equal((await vuelta()).enviados, 1);
  assert.equal(g.enviados.length, 4);
  assert.deepEqual(await leerPendientes(env.DATOS), []);
});

test('el correo a coordinación sale a cualquier hora', async () => {
  const { conectar, enviar, g } = await prepararEnvio({ hora: '23:30' });
  await conectar();
  await enviar();
  assert.equal(g.enviados.length, 1);
});

test('si un correo no se puede armar, los demás salen una sola vez', async () => {
  const { conectar, env, g } = await preparar();
  await conectar();
  const fetchImpl = async (url) => {
    if (url === URL_TOKEN) return Response.json({ access_token: 'tok-gmail', expires_in: 3600 });
    g.enviados.push(url);
    return Response.json({ id: 'x' });
  };
  const enEspera = (id) => ({ id, tipo: id, personaId: 'r1', salir: '2026-12-22T14:00:00.000Z', creado: '2026-12-22T13:00:00.000Z' });
  await env.DATOS.put(CLAVE_PENDIENTES, JSON.stringify({ pendientes: [enEspera('uno'), enEspera('dos')] }));
  const correo = { para: 'ana@ejemplo.com', asunto: 'A', texto: 'a', html: 'a' };
  let chatCaido = true;
  const armar = { uno: async () => correo, dos: async () => { if (chatCaido) throw new Error('Chat: 500'); return correo; } };
  const vuelta = () => enviarPendientes(env, env.DATOS, DATOS, { armar, fetchImpl });
  assert.equal((await vuelta()).enviados, 1);
  assert.deepEqual((await leerPendientes(env.DATOS)).map((p) => p.id), ['dos']);
  chatCaido = false;
  assert.equal((await vuelta()).enviados, 1);
  assert.equal(g.enviados.length, 2);
  assert.deepEqual(await leerPendientes(env.DATOS), []);
});

// ---- El equipo pide otra fecha ---------------------------------------------
async function prepararPedido(opciones) {
  const t = await prepararEnvio(opciones);
  const { token } = await crearEnlace(t.env.DATOS, { nombre: 'Ana', correo: 'ana@ejemplo.com', personaId: 'r1' });
  const cookieAna = await t.entrar(token);
  const operar = async (op, args) => {
    const r = await t.pedir('/api/equipo/operaciones', { metodo: 'POST', cookie: cookieAna, cabeceras: { 'content-type': 'application/json' }, cuerpo: { operaciones: [{ op, args }] } });
    assert.equal(r.status, 200, await r.clone().text());
  };
  const leido = async () => JSON.parse(await (await t.env.DATOS.get(CLAVE_DATOS)).text());
  return { ...t, operar, leido, pedirPlazo: () => operar('equipo.pedir_plazo', { proyectoId: 'p1', entregableId: 'e1', fecha: '2026-12-28', motivo: 'Falta <una> base' }) };
}

test('cuando alguien pide otra fecha, coordinación recibe un correo', async () => {
  const { conectar, pedirPlazo, g } = await prepararPedido();
  await conectar();
  await pedirPlazo();
  assert.equal(g.enviados.length, 1);
  assert.match(g.enviados[0], /^To: dueno@ejemplo\.com\r\nReply-To: ana@ejemplo\.com\r\n/);
  const texto = parte(g.enviados[0], 'text/plain');
  assert.match(texto, /Ana Rojas pide más plazo, del 23 al 28 de diciembre \(lunes\)\.\nMotivo: Falta <una> base\n/);
  assert.ok(texto.includes(`${BASE}/?ver#/panorama/hoy`));
  assert.ok(parte(g.enviados[0], 'text/html').includes('Falta &lt;una&gt; base'));
});

test('un pedido de noche espera a las 8:00, y no sale si ya se resolvió', async () => {
  for (const retira of [false, true]) {
    const { conectar, pedirPlazo, operar, leido, env, g } = await prepararPedido({ hora: '20:00' });
    await conectar();
    await pedirPlazo();
    assert.equal(g.enviados.length, 0);
    assert.equal((await leerPendientes(env.DATOS))[0].salir, '2026-12-23T13:00:00.000Z');
    if (retira) await operar('equipo.retirar_pedido', { pedidoId: (await leido()).propuestas[0].id });
    aLas('2026-12-23', '08:05');
    const r = await enviarPendientes(env, env.DATOS, await leido(), { armar: { pedido: correoPendienteDePedido }, fetchImpl: async (url, o) => {
      if (url === URL_TOKEN) return Response.json({ access_token: 'tok-gmail', expires_in: 3600 });
      g.enviados.push(o); return Response.json({ id: 'x' });
    } });
    assert.deepEqual([r.enviados, r.descartados, g.enviados.length], retira ? [0, 1, 0] : [1, 0, 1]);
    assert.deepEqual(await leerPendientes(env.DATOS), []);
  }
});
