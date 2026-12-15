// Quién llama, autoría desde la sesión y registro de actividad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { generarToken, hashToken } from '../src/enlaces.js';
import { CLAVE_DATOS } from '../src/datos.js';
import { diaLima, PREFIJO_ACTIVIDAD } from '../src/actividad.js';
import { RETENCION } from '../src/almacen-do.js';
import { r2Falso } from './r2-falso.mjs';
import { carteraFicticia } from '../../../app/src/lib/fixtures/cartera-ficticia.js';
import { migrarDatos } from '../../../app/src/lib/domain.js';

const TOKEN_DUENO = generarToken();
const DUENO = 'dueno@ejemplo.com';
const worker = crearWorker();
const BASE = 'https://arttracker.ejemplo.com';

const entorno = async (extra = {}) => ({
  ENLACE_DUENO_HASH: await hashToken(TOKEN_DUENO),
  SESION_FIRMA: 'f'.repeat(48),
  EDITORES: DUENO,
  DATOS: r2Falso(),
  ASSETS: { fetch: async () => new Response('<!doctype html>app') },
  ...extra,
});

function pedir(env, ruta, { metodo = 'GET', cuerpo, cookie, cabeceras = {} } = {}) {
  const headers = new Headers({ 'sec-fetch-site': 'same-origin', 'cf-connecting-ip': '1.1.1.1', 'x-arttracker-version': VERSION_SERVIDA, ...cabeceras });
  if (cookie) headers.set('cookie', cookie);
  if (cuerpo !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(`${BASE}${ruta}`, {
    method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  }), env);
}
const entrar = async (env, token) => {
  const r = await pedir(env, '/api/entrar', { metodo: 'POST', cuerpo: { token } });
  assert.equal(r.status, 200);
  return (r.headers.get('set-cookie') ?? '').split(';')[0];
};

// Cartera ficticia con correos: el dueño es Ana; «Mi perfil» apunta a Hugo
// (ajuste compartido del documento) para comprobar que no firma en el servidor.
const cartera = () => {
  const d = migrarDatos(carteraFicticia());
  d.responsables = d.responsables.map((r) => ({
    ...r,
    correo: { 'r-fic-ana': DUENO, 'r-fic-bruno': 'bruno@ejemplo.com', 'r-fic-carla': 'carla@ejemplo.com' }[r.id] ?? null,
  }));
  d.ajustes = { ...d.ajustes, miResponsableId: 'r-fic-hugo' };
  return d;
};

async function preparar(extra) {
  const env = await entorno(extra);
  const dueno = await entrar(env, TOKEN_DUENO);
  const subida = await pedir(env, '/api/datos', { metodo: 'PUT', cookie: dueno, cuerpo: cartera(), cabeceras: { 'if-none-match': '*' } });
  assert.equal(subida.status, 200);
  return { env, dueno, etag: subida.headers.get('etag') };
}

const actividadDe = async (env, cookie, consulta = '') => (await pedir(env, `/api/actividad${consulta}`, { cookie })).json();
const nota = (proyectoId, texto) => ({ op: 'nota.registrar', args: { proyectoId, texto, tipo: 'avance' } });

test('/api/yo une la sesión con su persona del equipo', async () => {
  const { env, dueno } = await preparar();
  assert.deepEqual(await (await pedir(env, '/api/yo', { cookie: dueno })).json(),
    { ok: true, correo: DUENO, editor: true, rol: 'coordinacion', personaId: 'r-fic-ana', nombre: 'Ana Ficticia' });
});

test('/api/yo sin persona que coincida queda como antes', async () => {
  const env = await entorno();
  const dueno = await entrar(env, TOKEN_DUENO);
  assert.deepEqual(await (await pedir(env, '/api/yo', { cookie: dueno })).json(), { ok: true, correo: DUENO, editor: true, rol: 'coordinacion' });
});

test('un enlace creado con personaId toma el correo de la persona y la sigue aunque cambie de correo', async () => {
  const { env, dueno, etag } = await preparar();
  const creado = await pedir(env, '/api/enlaces', { metodo: 'POST', cookie: dueno, cuerpo: { personaId: 'r-fic-bruno', editor: true } });
  assert.equal(creado.status, 201);
  const { enlace, url } = await creado.json();
  assert.deepEqual([enlace.personaId, enlace.correo, enlace.nombre, enlace.editor], ['r-fic-bruno', 'bruno@ejemplo.com', 'Bruno Ejemplo', true]);
  const bruno = await entrar(env, url.split('#')[1]);
  const yo = await (await pedir(env, '/api/yo', { cookie: bruno })).json();
  assert.deepEqual(yo, { ok: true, correo: 'bruno@ejemplo.com', editor: true, rol: 'coordinacion', personaId: 'r-fic-bruno', nombre: 'Bruno Ejemplo' });

  // Cambia el correo de Bruno en los datos: la siguiente petición ya lo ve.
  const d = cartera();
  d.responsables.find((r) => r.id === 'r-fic-bruno').correo = 'bruno.nuevo@ejemplo.com';
  await pedir(env, '/api/datos', { metodo: 'PUT', cookie: dueno, cuerpo: d, cabeceras: { 'if-match': etag } });
  const otraVez = await (await pedir(env, '/api/yo', { cookie: bruno })).json();
  assert.equal(otraVez.personaId, 'r-fic-bruno');

  const conCorreo = await (await pedir(env, '/api/enlaces', { metodo: 'POST', cookie: dueno, cuerpo: { personaId: 'r-fic-carla', correo: 'Otra@Ejemplo.com', nombre: 'Carla (tablet)' } })).json();
  assert.deepEqual([conCorreo.enlace.correo, conCorreo.enlace.nombre], ['otra@ejemplo.com', 'Carla (tablet)'], 'lo que viene manda');
  assert.equal((await pedir(env, '/api/enlaces', { metodo: 'POST', cookie: dueno, cuerpo: { personaId: 'r-nadie' } })).status, 400);
});

test('/api/operaciones aplica con la persona de la sesión, nunca con «Mi perfil»', async () => {
  const { env, dueno } = await preparar();
  const proyectoId = cartera().proyectos[0].id;
  const r = await pedir(env, '/api/operaciones', { metodo: 'POST', cookie: dueno, cuerpo: { operaciones: [nota(proyectoId, 'Nota desde la sesión web')] } });
  assert.equal(r.status, 200, await r.clone().text());
  const cuerpo = await r.json();
  assert.equal(cuerpo.ok, true);
  assert.equal(cuerpo.vista_previa, false);
  assert.equal(r.headers.get('etag'), `"${cuerpo.version}"`);
  const guardado = JSON.parse(await (await env.DATOS.get(CLAVE_DATOS)).text());
  const hecha = guardado.bitacora.find((n) => n.texto === 'Nota desde la sesión web');
  assert.equal(hecha.autorId, 'r-fic-ana', 'firma la persona de la sesión');
  assert.notEqual(hecha.autorId, guardado.ajustes.miResponsableId);
  // El etag devuelto sirve para el siguiente PUT /api/datos.
  assert.equal(r.headers.get('etag'), (await env.DATOS.get(CLAVE_DATOS)).httpEtag);

  const { actividad } = await actividadDe(env, dueno);
  const entrada = actividad.find((e) => e.canal === 'sesion');
  assert.deepEqual(entrada.quien, { correo: DUENO, personaId: 'r-fic-ana', nombre: 'Ana Ficticia' });
  assert.equal(entrada.accion, 'nota.registrar');
  assert.deepEqual(entrada.objetivo, { tipo: 'bitacora', id: hecha.id });
  assert.match(entrada.resumen, /Nota de avance/);
});

test('/api/operaciones sin persona unida deja la nota sin autor (no cae en «Mi perfil»)', async () => {
  const { env, dueno } = await preparar();
  const creado = await (await pedir(env, '/api/enlaces', { metodo: 'POST', cookie: dueno, cuerpo: { nombre: 'Sin persona', correo: 'suelto@ejemplo.com', editor: true } })).json();
  const suelto = await entrar(env, creado.url.split('#')[1]);
  const proyectoId = cartera().proyectos[0].id;
  const r = await pedir(env, '/api/operaciones', { metodo: 'POST', cookie: suelto, cuerpo: { operaciones: [nota(proyectoId, 'Nota de alguien sin persona')] } });
  assert.equal(r.status, 200, await r.clone().text());
  const guardado = JSON.parse(await (await env.DATOS.get(CLAVE_DATOS)).text());
  assert.equal(guardado.bitacora.find((n) => n.texto === 'Nota de alguien sin persona').autorId, null);
  const { actividad } = await actividadDe(env, dueno);
  assert.deepEqual(actividad.find((e) => e.canal === 'sesion').quien, { correo: 'suelto@ejemplo.com', personaId: null, nombre: null });
});

test('/api/operaciones: vista previa no guarda, errores como la API v1 y versión esperada', async () => {
  const { env, dueno } = await preparar();
  const proyectoId = cartera().proyectos[0].id;
  const antes = (await env.DATOS.get(CLAVE_DATOS)).httpEtag;
  const vista = await (await pedir(env, '/api/operaciones', { metodo: 'POST', cookie: dueno, cuerpo: { operaciones: [nota(proyectoId, 'Solo mirar')], vistaPrevia: true } })).json();
  assert.equal(vista.vista_previa, true);
  assert.ok(vista.lineas.length);
  assert.equal((await env.DATOS.get(CLAVE_DATOS)).httpEtag, antes, 'no guardó');

  const mala = await pedir(env, '/api/operaciones', { metodo: 'POST', cookie: dueno, cuerpo: { operaciones: [{ op: 'no.existe' }] } });
  assert.equal(mala.status, 404);
  assert.deepEqual(Object.keys(await mala.json()), ['ok', 'codigo', 'errores']);
  assert.equal((await pedir(env, '/api/operaciones', { metodo: 'POST', cookie: dueno, cuerpo: { operaciones: [] } })).status, 422);
  const vieja = await pedir(env, '/api/operaciones', { metodo: 'POST', cookie: dueno, cuerpo: { operaciones: [nota(proyectoId, 'x')], version: 'otra' } });
  assert.equal(vieja.status, 412);
  assert.equal((await vieja.json()).codigo, 'version_distinta');
});

test('/api/operaciones rechaza no editores, otro origen, no JSON y otros métodos', async () => {
  const { env, dueno } = await preparar();
  const proyectoId = cartera().proyectos[0].id;
  const lector = await entrar(env, (await (await pedir(env, '/api/enlaces', { metodo: 'POST', cookie: dueno, cuerpo: { personaId: 'r-fic-carla' } })).json()).url.split('#')[1]);
  const cuerpo = { operaciones: [nota(proyectoId, 'No debería guardarse')] };
  const noEditor = await pedir(env, '/api/operaciones', { metodo: 'POST', cookie: lector, cuerpo });
  assert.equal(noEditor.status, 403);
  assert.equal((await noEditor.json()).codigo, 'no_permitida');
  assert.equal((await pedir(env, '/api/operaciones', { metodo: 'POST', cookie: dueno, cuerpo, cabeceras: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  assert.equal((await pedir(env, '/api/operaciones', { metodo: 'POST', cookie: dueno, cuerpo, cabeceras: { 'content-type': 'text/plain' } })).status, 415);
  assert.equal((await pedir(env, '/api/operaciones', { cookie: dueno })).status, 405);
  assert.equal((await pedir(env, '/api/operaciones', { metodo: 'POST', cuerpo })).status, 401);
  const guardado = JSON.parse(await (await env.DATOS.get(CLAVE_DATOS)).text());
  assert.ok(!guardado.bitacora.some((n) => n.texto === 'No debería guardarse'));
});

test('PUT /api/datos deja una entrada de actividad con quién guardó', async () => {
  const { env, dueno } = await preparar();
  const { actividad, desde, hasta } = await actividadDe(env, dueno);
  assert.equal(hasta, diaLima());
  assert.ok(desde < hasta);
  const [subida] = actividad.filter((e) => e.canal === 'guardado');
  assert.equal(subida.accion, 'guardado_completo');
  assert.deepEqual(subida.quien, { correo: DUENO, personaId: 'r-fic-ana', nombre: 'Ana Ficticia' });
  assert.equal(subida.objetivo, null);
  assert.match(subida.resumen, /Primera subida de los datos \(\d+ KB\)/);
  assert.match(subida.en, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
  assert.ok([...env.DATOS.objetos.keys()].some((k) => k.startsWith(`${PREFIJO_ACTIVIDAD}${diaLima()}/`)), 'agrupado por día de Lima');
});

test('/api/actividad va de lo más nuevo a lo más viejo, con límite y rango, y lee los registros viejos', async () => {
  const { env, dueno, etag } = await preparar();
  let actual = etag;
  for (const nombre of ['Uno', 'Dos']) {
    const d = cartera();
    d.proyectos[0].nombre = nombre;
    // eslint-disable-next-line no-await-in-loop
    actual = (await pedir(env, '/api/datos', { metodo: 'PUT', cookie: dueno, cuerpo: d, cabeceras: { 'if-match': actual } })).headers.get('etag');
  }
  await pedir(env, '/api/claves', { metodo: 'POST', cookie: dueno, cuerpo: { nombre: 'Agente', alcance: ['leer'] } });
  // Un registro del formato viejo (operaciones/<día>/…), de ayer.
  const ayer = new Date(Date.parse(`${diaLima()}T12:00:00Z`) - 86400000).toISOString().slice(0, 10);
  await env.DATOS.put(`operaciones/${ayer}/${ayer}T15:00:00.000Z-abc.json`, JSON.stringify([
    { op: 'nota.registrar', args: {}, autor: 'Clave vieja', canal: 'mcp', en: `${ayer}T15:00:00.000Z`, motivo: 'de antes' },
  ]));

  const { actividad, truncado } = await actividadDe(env, dueno);
  assert.equal(truncado, false);
  const instantes = actividad.map((e) => e.en);
  assert.deepEqual(instantes, [...instantes].sort().reverse(), 'más nueva primero');
  assert.equal(actividad[0].accion, 'clave_creada');
  assert.equal(actividad[0].canal, 'acceso');
  const vieja = actividad.at(-1);
  assert.deepEqual([vieja.canal, vieja.accion, vieja.quien.nombre, vieja.resumen], ['mcp', 'nota.registrar', 'Clave vieja', 'de antes']);

  const limitada = await actividadDe(env, dueno, '?limite=2');
  assert.equal(limitada.actividad.length, 2);
  assert.equal(limitada.truncado, true);
  const soloAyer = await actividadDe(env, dueno, `?desde=${ayer}&hasta=${ayer}`);
  assert.deepEqual(soloAyer.actividad.map((e) => e.accion), ['nota.registrar']);
  assert.equal((await pedir(env, '/api/actividad?desde=ayer', { cookie: dueno })).status, 400);
  assert.equal((await pedir(env, `/api/actividad?desde=${diaLima()}&hasta=${ayer}`, { cookie: dueno })).status, 400);
  assert.equal((await pedir(env, '/api/actividad?desde=2020-01-01&hasta=2026-01-01', { cookie: dueno })).status, 400, 'rango acotado');
});

test('/api/actividad rechaza a quien no edita', async () => {
  const { env, dueno } = await preparar();
  const lector = await entrar(env, (await (await pedir(env, '/api/enlaces', { metodo: 'POST', cookie: dueno, cuerpo: { personaId: 'r-fic-carla' } })).json()).url.split('#')[1]);
  assert.equal((await pedir(env, '/api/actividad', { cookie: lector })).status, 403);
  assert.equal((await pedir(env, '/api/actividad')).status, 401);
});

test('crear y revocar enlaces y claves queda en el registro (canal acceso)', async () => {
  const { env, dueno } = await preparar();
  const enlace = (await (await pedir(env, '/api/enlaces', { metodo: 'POST', cookie: dueno, cuerpo: { personaId: 'r-fic-bruno' } })).json()).enlace;
  await pedir(env, `/api/enlaces/${enlace.id}/revocar`, { metodo: 'POST', cookie: dueno });
  const clave = (await (await pedir(env, '/api/claves', { metodo: 'POST', cookie: dueno, cuerpo: { nombre: 'Agente', alcance: ['leer', 'escribir'] } })).json()).datos;
  await pedir(env, `/api/claves/${clave.id}/revocar`, { metodo: 'POST', cookie: dueno, cuerpo: {} });
  const { actividad } = await actividadDe(env, dueno);
  const acceso = actividad.filter((e) => e.canal === 'acceso');
  assert.deepEqual(acceso.map((e) => e.accion).sort(), ['clave_creada', 'clave_revocada', 'enlace_creado', 'enlace_revocado']);
  assert.ok(acceso.every((e) => e.quien.personaId === 'r-fic-ana'));
  assert.deepEqual(acceso.find((e) => e.accion === 'enlace_creado').objetivo, { tipo: 'enlace', id: enlace.id });
  assert.ok(!JSON.stringify(acceso).includes('at_'), 'la clave no queda en el registro');
});

test('un fallo al escribir el registro no rompe el guardado ni las operaciones', async () => {
  const { env, dueno, etag } = await preparar();
  const putOriginal = env.DATOS.put.bind(env.DATOS);
  env.DATOS.put = async (clave, ...resto) => {
    if (clave.startsWith(PREFIJO_ACTIVIDAD)) throw new Error('almacén caído');
    return putOriginal(clave, ...resto);
  };
  const errorOriginal = console.error;
  const avisos = [];
  console.error = (...args) => avisos.push(args.join(' '));
  try {
    const d = cartera();
    d.proyectos[0].nombre = 'Guardado igual';
    const guardado = await pedir(env, '/api/datos', { metodo: 'PUT', cookie: dueno, cuerpo: d, cabeceras: { 'if-match': etag } });
    assert.equal(guardado.status, 200);
    assert.equal(JSON.parse(await (await env.DATOS.get(CLAVE_DATOS)).text()).proyectos[0].nombre, 'Guardado igual');
    const op = await pedir(env, '/api/operaciones', { metodo: 'POST', cookie: dueno, cuerpo: { operaciones: [nota(d.proyectos[0].id, 'Nota igual')] } });
    assert.equal(op.status, 200);
    assert.ok(JSON.parse(await (await env.DATOS.get(CLAVE_DATOS)).text()).bitacora.some((n) => n.texto === 'Nota igual'));
  } finally {
    console.error = errorOriginal;
  }
  assert.ok(avisos.some((a) => /registro de actividad/.test(a)), 'se avisa en consola');
});

test('con acceso abierto no se firma con ninguna persona', async () => {
  const { env } = await preparar();
  env.ACCESO_ABIERTO = 'si';
  const yo = await (await pedir(env, '/api/yo')).json();
  assert.equal(yo.abierto, true);
  assert.equal(yo.personaId, undefined, 'cualquiera con la dirección no es el dueño');
  const proyectoId = cartera().proyectos[0].id;
  const r = await pedir(env, '/api/operaciones', { metodo: 'POST', cuerpo: { operaciones: [nota(proyectoId, 'Nota abierta')] } });
  assert.equal(r.status, 200);
  const guardado = JSON.parse(await (await env.DATOS.get(CLAVE_DATOS)).text());
  assert.equal(guardado.bitacora.find((n) => n.texto === 'Nota abierta').autorId, null);
});

test('el almacén poda el registro de actividad después de un año', () => {
  assert.deepEqual(RETENCION.find((r) => r.prefijo === PREFIJO_ACTIVIDAD), { prefijo: 'actividad/', dias: 365, maximo: 50000 });
});
