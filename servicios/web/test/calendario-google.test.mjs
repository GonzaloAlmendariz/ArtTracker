// Google Calendar y Meet desde la app: conectar, crear con invitados y Meet,
// actualizar, cancelar y desconectar, con un Google falso.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { generarToken, hashToken } from '../src/enlaces.js';
import { URL_TOKEN } from '../src/drive.js';
import { URL_REVOCAR } from '../src/drive-conexion.js';
import {
  ALCANCE_CALENDARIO, CLAVE_CALENDARIO_DUENO, cuerpoEventoGoogle, invitadosLimpios, olvidarTokenCalendario, URL_EVENTOS,
} from '../src/calendario-google.js';
import { r2Falso } from './r2-falso.mjs';
import { carteraFicticia } from '../../../app/src/lib/fixtures/cartera-ficticia.js';
import { migrarDatos } from '../../../app/src/lib/domain.js';

const TOKEN_DUENO = generarToken();
const BASE = 'https://arttracker.ejemplo.com';
const CLIENTE = '1234-prueba.apps.googleusercontent.com';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const idToken = (email) => `${b64({ alg: 'RS256' })}.${b64({ email })}.firma`;

function googleFalso({ alcance = `openid email ${ALCANCE_CALENDARIO}`, apiApagada = false, meetPendiente = false } = {}) {
  const g = { canjes: [], revocados: [], pedidos: [], eventos: new Map() };
  g.fetchImpl = async (url, opciones = {}) => {
    if (url === URL_TOKEN) {
      const cuerpo = Object.fromEntries(new URLSearchParams(opciones.body));
      if (cuerpo.grant_type === 'authorization_code') {
        g.canjes.push(cuerpo);
        return Response.json({ access_token: 'tok', expires_in: 3600, scope: alcance, id_token: idToken('Dueno@Ejemplo.com'), refresh_token: 'refresco-cal' });
      }
      return cuerpo.refresh_token === 'refresco-cal'
        ? Response.json({ access_token: 'tok-cal', expires_in: 3600 })
        : Response.json({ error: 'invalid_grant' }, { status: 400 });
    }
    if (url === URL_REVOCAR) {
      g.revocados.push(new URLSearchParams(opciones.body).get('token'));
      return new Response('', { status: 200 });
    }
    if (url.startsWith(URL_EVENTOS)) {
      assert.equal(opciones.headers?.authorization, 'Bearer tok-cal');
      if (apiApagada) return Response.json({ error: { errors: [{ reason: 'accessNotConfigured' }], message: 'Calendar API has not been used' } }, { status: 403 });
      const u = new URL(url);
      const id = u.pathname.split('/events/')[1];
      const cuerpo = opciones.body ? JSON.parse(opciones.body) : null;
      g.pedidos.push({ metodo: opciones.method, id, consulta: u.search, cuerpo });
      if (opciones.method === 'DELETE') {
        if (!g.eventos.has(id)) return new Response('', { status: 410 });
        g.eventos.delete(id);
        return new Response(null, { status: 204 });
      }
      if (opciones.method === 'GET') return g.eventos.has(id) ? Response.json(g.eventos.get(id)) : new Response('', { status: 404 });
      const previo = id ? g.eventos.get(id) : null;
      const nuevo = { ...(previo ?? {}), ...cuerpo, id: id ?? `ev${g.eventos.size + 1}abc`, htmlLink: 'https://www.google.com/calendar/event?eid=x' };
      if (cuerpo.conferenceData?.createRequest) {
        if (meetPendiente) nuevo.conferenceData = { createRequest: { status: { statusCode: 'pending' } } };
        else nuevo.hangoutLink = 'https://meet.google.com/abc-defg-hij';
      }
      if (cuerpo.conferenceData === null) delete nuevo.hangoutLink;
      g.eventos.set(nuevo.id, nuevo);
      return Response.json(nuevo);
    }
    throw new Error(`URL inesperada: ${url}`);
  };
  return g;
}

async function preparar(extra = {}, opcionesGoogle = {}) {
  olvidarTokenCalendario();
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
  assert.equal((await pedir('/api/datos', { metodo: 'PUT', cookie, cuerpo: datos, cabeceras: { 'if-none-match': '*' } })).status, 200);
  return { env, pedir, cookie, google };
}

async function conectar(pedir, cookie) {
  const r = await pedir('/api/calendario/conectar', { metodo: 'POST', cookie, cuerpo: {} });
  assert.equal(r.status, 200);
  const url = new URL((await r.json()).url);
  const cookieCal = r.headers.get('set-cookie').split(';')[0];
  const state = url.searchParams.get('state');
  const v = await pedir(`/api/calendario/conectar/vuelta?state=${state}&code=c`, { cookie: cookieCal, cabeceras: { 'sec-fetch-site': 'cross-site' } });
  return { url, cookieCal, vuelta: v };
}

const REUNION = {
  id: 'ev_1', titulo: 'Revisión del avance', fecha: '2026-12-22', horaInicio: '12:00', horaFin: '13:00',
  descripcion: 'Agenda:\n1. Base limpia', enlace: '',
};

test('conectar Calendar pide solo el permiso de eventos y guarda la cuenta sin exponer el token', async () => {
  const { pedir, cookie, env } = await preparar();
  assert.deepEqual(await (await pedir('/api/calendario', { cookie })).json(), { ok: true, puedeConectar: true, conectado: false });
  const { url, cookieCal, vuelta } = await conectar(pedir, cookie);
  assert.equal(url.searchParams.get('scope'), `openid email ${ALCANCE_CALENDARIO}`);
  assert.equal(url.searchParams.get('redirect_uri'), `${BASE}/api/calendario/conectar/vuelta`);
  assert.equal(cookieCal, `at_cal=${url.searchParams.get('state')}`);
  assert.equal(vuelta.status, 200);
  assert.match(await vuelta.text(), /Google Calendar conectado[\s\S]*dueno@ejemplo\.com/);
  const estado = await (await pedir('/api/calendario', { cookie })).json();
  assert.equal(estado.conectado, true);
  assert.equal(estado.cuenta, 'dueno@ejemplo.com');
  assert.ok(!JSON.stringify(estado).includes('refresco-cal'));
  assert.ok(env.DATOS.objetos.has(CLAVE_CALENDARIO_DUENO));
});

test('sin el permiso de eventos no queda conectado', async () => {
  const { pedir, cookie } = await preparar({}, { alcance: 'openid email' });
  const { vuelta } = await conectar(pedir, cookie);
  assert.equal(vuelta.status, 400);
  assert.match(await vuelta.text(), /Falta el permiso de Calendar/);
});

test('crear la reunión envía invitaciones con Meet; cambiarla avisa; cancelarla la quita', async () => {
  const { pedir, cookie, google } = await preparar();
  await conectar(pedir, cookie);
  const r = await pedir('/api/calendario/eventos', {
    metodo: 'POST', cookie, cuerpo: { evento: REUNION, invitados: ['Ulises@Ejemplo.com', 'no-es-correo', 'ulises@ejemplo.com'], crearMeet: true },
  });
  assert.equal(r.status, 200);
  const creado = await r.json();
  assert.equal(creado.enlaceMeet, 'https://meet.google.com/abc-defg-hij');
  assert.equal(creado.conMeet, true);
  assert.deepEqual(creado.invitados, ['ulises@ejemplo.com']);
  const alta = google.pedidos[0];
  assert.equal(alta.metodo, 'POST');
  assert.match(alta.consulta, /sendUpdates=all/);
  assert.match(alta.consulta, /conferenceDataVersion=1/);
  assert.deepEqual(alta.cuerpo.attendees, [{ email: 'ulises@ejemplo.com' }]);
  assert.deepEqual(alta.cuerpo.start, { dateTime: '2026-12-22T12:00:00', timeZone: 'America/Lima' });
  assert.equal(alta.cuerpo.conferenceData.createRequest.conferenceSolutionKey.type, 'hangoutsMeet');

  // Cambiar la hora: PATCH, sin pedir otro Meet, avisando a los invitados.
  const cambio = await pedir('/api/calendario/eventos', {
    metodo: 'POST', cookie, cuerpo: { evento: { ...REUNION, horaInicio: '15:00', horaFin: '16:00', enlace: creado.enlaceMeet }, invitados: ['ulises@ejemplo.com'], crearMeet: true, googleId: creado.googleId },
  });
  assert.equal(cambio.status, 200);
  assert.equal((await cambio.json()).enlaceMeet, 'https://meet.google.com/abc-defg-hij');
  const parche = google.pedidos.find((p) => p.metodo === 'PATCH');
  assert.match(parche.consulta, /sendUpdates=all/);
  assert.equal(parche.cuerpo.conferenceData, undefined, 'no pide un Meet nuevo');
  assert.equal(parche.cuerpo.location, '', 'su propio Meet no se repite como lugar y el lugar viejo se borra');

  const baja = await pedir('/api/calendario/eventos/cancelar', { metodo: 'POST', cookie, cuerpo: { googleId: creado.googleId } });
  assert.equal(baja.status, 200);
  assert.match(google.pedidos.at(-1).consulta, /sendUpdates=all/);
  // Cancelar otra vez no es error.
  assert.equal((await pedir('/api/calendario/eventos/cancelar', { metodo: 'POST', cookie, cuerpo: { googleId: creado.googleId } })).status, 200);
});

test('sin conectar, con la API apagada o desde otro sitio, lo dice claro', async () => {
  const sin = await preparar();
  const r = await sin.pedir('/api/calendario/eventos', { metodo: 'POST', cookie: sin.cookie, cuerpo: { evento: REUNION, invitados: [] } });
  assert.equal(r.status, 409);
  assert.equal((await r.json()).codigo, 'sin_conectar');
  assert.equal((await sin.pedir('/api/calendario/eventos', { metodo: 'POST', cookie: sin.cookie, cuerpo: { evento: REUNION }, cabeceras: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  assert.equal((await sin.pedir('/api/calendario/eventos', { metodo: 'POST', cuerpo: { evento: REUNION } })).status, 401);

  const apagada = await preparar({}, { apiApagada: true });
  await conectar(apagada.pedir, apagada.cookie);
  const a = await apagada.pedir('/api/calendario/eventos', { metodo: 'POST', cookie: apagada.cookie, cuerpo: { evento: REUNION, invitados: [] } });
  assert.equal(a.status, 409);
  assert.match((await a.json()).error, /API de Google Calendar no está activada/);
});

test('desconectar revoca el permiso', async () => {
  const { pedir, cookie, google } = await preparar();
  await conectar(pedir, cookie);
  assert.equal((await pedir('/api/calendario/desconectar', { metodo: 'POST', cookie, cuerpo: {} })).status, 200);
  assert.deepEqual(google.revocados, ['refresco-cal']);
  assert.equal((await (await pedir('/api/calendario', { cookie })).json()).conectado, false);
});

test('cuerpoEventoGoogle: sin hora es de día completo y un enlace propio va como lugar', () => {
  const c = cuerpoEventoGoogle({ titulo: 'Entrega', fecha: '2026-12-31', enlace: 'https://zoom.us/j/1' });
  assert.deepEqual(c.start, { date: '2026-12-31' });
  assert.deepEqual(c.end, { date: '2027-01-01' });
  assert.equal(c.location, 'https://zoom.us/j/1');
  assert.equal(c.conferenceData, undefined);
  assert.equal(cuerpoEventoGoogle({ titulo: 'Sin lugar', fecha: '2026-12-31' }).location, '', 'vacío explícito para que PATCH borre el anterior');
  assert.throws(() => cuerpoEventoGoogle({ titulo: '', fecha: '2026-12-31' }), /título/);
  assert.deepEqual(invitadosLimpios(['a@b.co', 'A@B.co', 'x', '<a@b.co>']), ['a@b.co']);
});

test('al cambiar una reunión, los invitados conservan su respuesta y puede pasar a todo el día', async () => {
  const { pedir, cookie, google } = await preparar();
  await conectar(pedir, cookie);
  const creado = await (await pedir('/api/calendario/eventos', { metodo: 'POST', cookie, cuerpo: { evento: REUNION, invitados: ['a@ejemplo.com', 'b@ejemplo.com'] } })).json();
  google.eventos.get(creado.googleId).attendees = [{ email: 'a@ejemplo.com', responseStatus: 'accepted' }, { email: 'b@ejemplo.com', responseStatus: 'needsAction' }];
  await pedir('/api/calendario/eventos', { metodo: 'POST', cookie, cuerpo: { evento: { ...REUNION, horaInicio: '', horaFin: '' }, invitados: ['a@ejemplo.com', 'c@ejemplo.com'], googleId: creado.googleId } });
  const { cuerpo } = google.pedidos.find((p) => p.metodo === 'PATCH');
  assert.deepEqual(cuerpo.attendees, [{ email: 'a@ejemplo.com', responseStatus: 'accepted' }, { email: 'c@ejemplo.com' }]);
  assert.deepEqual(cuerpo.start, { date: '2026-12-22', dateTime: null, timeZone: null });
});

test('un Meet que Google deja pendiente se recuerda y no se pide otro al editar', async () => {
  const { pedir, cookie, google } = await preparar({}, { meetPendiente: true });
  await conectar(pedir, cookie);
  const creado = await (await pedir('/api/calendario/eventos', { metodo: 'POST', cookie, cuerpo: { evento: REUNION, invitados: [], crearMeet: true } })).json();
  assert.equal(creado.enlaceMeet, null);
  assert.equal(creado.conMeet, true);
  await pedir('/api/calendario/eventos', { metodo: 'POST', cookie, cuerpo: { evento: REUNION, invitados: [], crearMeet: true, googleId: creado.googleId } });
  const parche = google.pedidos.find((p) => p.metodo === 'PATCH');
  assert.equal(parche.cuerpo.conferenceData, undefined);
});
