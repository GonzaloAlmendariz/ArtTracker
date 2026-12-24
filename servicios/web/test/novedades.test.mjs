import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { _olvidarLlaves } from '../src/acceso.js';
import { enviarReuniones } from '../src/novedades-reunion.js';
import { guardarNovedades, leerBandejas, MAX_EN_BANDEJA, retirarNovedades } from '../src/novedades.js';
import { avisarPreguntaSemanal, destinatariosDelResumen, horaEnZona, mandarResumenes, proyectoDelTurno, TURNO_DRIVE_MIN } from '../src/programado.js';
import { correoConfigurado, enviarCorreo } from '../src/correo.js';
import { PARA_COORDINACION } from '../../../app/src/lib/novedades.js';
import { bucketDe } from '../src/almacen-do.js';
import { r2Falso } from './r2-falso.mjs';

// Por el Worker, con Access como en las otras pruebas (chat.test.mjs).
const EQUIPO = 'equipo-prueba';
const AUD = 'aud-prueba';
const EDITOR = 'editor@ejemplo.com';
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
const entorno = (extra = {}) => ({ ACCESS_EQUIPO: EQUIPO, ACCESS_AUD: AUD, EDITORES: EDITOR, DATOS: r2Falso(), ...extra });
async function pedir(env, ruta, { correo = EDITOR, metodo = 'GET', cuerpo, cabeceras = {} } = {}) {
  const headers = new Headers({ 'x-arttracker-version': VERSION_SERVIDA, ...cabeceras });
  headers.set('cf-access-jwt-assertion', await firmar(correo));
  if (cuerpo !== undefined) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(`https://arttracker.ejemplo.com${ruta}`, {
    method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  }), env);
}
const datos = ({ equipoAbierto = true, responsableIds = [] } = {}) => ({
  version: 8,
  proyectos: [{ id: 'p1', nombre: 'Estudio Alfa', entregables: [{ id: 'e1', nombre: 'Cuestionario', fecha: '2026-12-21', responsableIds }] }],
  macros: [],
  micros: [],
  responsables: [
    { id: 'r1', nombre: 'Ana Ruiz', correo: 'ana@ejemplo.org' },
    { id: 'r2', nombre: 'Luis', correo: 'luis@ejemplo.org' },
  ],
  ajustes: { espacio: { equipoAbierto } },
});
async function preparar(opciones = {}, extra = {}) {
  const env = entorno(extra);
  const r = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos(opciones), cabeceras: { 'if-none-match': '*' } });
  return { env, etag: r.headers.get('etag') };
}

test.beforeEach(() => _olvidarLlaves());

test('asignar un producto deja la novedad a esa persona, no a quien lo hizo', async () => {
  const { env, etag } = await preparar();
  const r = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos({ responsableIds: ['r1'] }), cabeceras: { 'if-match': etag } });
  assert.equal(r.status, 200);
  const deAna = await (await pedir(env, '/api/novedades', { correo: 'ana@ejemplo.org' })).json();
  assert.equal(deAna.ok, true);
  assert.equal(deAna.noLeidas, 1);
  assert.equal(deAna.novedades[0].tipo, 'asignado');
  assert.equal(deAna.novedades[0].texto, 'Te asignaron "Cuestionario"');
  assert.equal(deAna.novedades[0].proyecto, 'Estudio Alfa');
  assert.equal(deAna.preferencias.correoDiario, true);
  assert.equal(deAna.correo.configurado, false);
  const deLuis = await (await pedir(env, '/api/novedades', { correo: 'luis@ejemplo.org' })).json();
  assert.equal(deLuis.novedades.length, 0);
  const deCoordinacion = await (await pedir(env, '/api/novedades')).json();
  assert.equal(deCoordinacion.novedades.length, 0, 'lo hizo coordinación');
});

test('marcar leído y apagar el correo quedan guardados por persona', async () => {
  const { env, etag } = await preparar();
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos({ responsableIds: ['r1'] }), cabeceras: { 'if-match': etag } });
  const leido = await (await pedir(env, '/api/novedades/leido', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: {} })).json();
  assert.equal(leido.noLeidas, 0);
  const atras = await (await pedir(env, '/api/novedades/leido', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { hasta: '2020-01-01T00:00:00Z' } })).json();
  assert.equal(atras.noLeidas, 0, 'marcar leído no vuelve atrás');
  assert.equal((await pedir(env, '/api/novedades/preferencias', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { correoDiario: 'no' } })).status, 400);
  await pedir(env, '/api/novedades/preferencias', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { correoDiario: false } });
  const r = await (await pedir(env, '/api/novedades', { correo: 'ana@ejemplo.org' })).json();
  assert.equal(r.preferencias.correoDiario, false);
  assert.equal(r.novedades[0].leida, true);
});

test('el equipo entra solo con la app abierta; la vista previa del correo responde', async () => {
  const { env: cerrado } = await preparar({ equipoAbierto: false });
  assert.equal((await pedir(cerrado, '/api/novedades', { correo: 'ana@ejemplo.org' })).status, 403);
  assert.equal((await pedir(cerrado, '/api/novedades')).status, 200, 'coordinación siempre');
  const { env } = await preparar();
  assert.equal((await pedir(env, '/api/novedades', { correo: 'extrano@ejemplo.org' })).status, 403);
  const resumen = await (await pedir(env, '/api/novedades/resumen', { correo: 'ana@ejemplo.org' })).json();
  assert.equal(resumen.ok, true);
  assert.equal(typeof resumen.asunto, 'string');
  assert.match(resumen.html, /^<!doctype html>/);
});

test('dos marcas de leído a la vez no hacen retroceder la marca', async () => {
  const { env, etag } = await preparar();
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos({ responsableIds: ['r1'] }), cabeceras: { 'if-match': etag } });
  const nueva = new Date().toISOString();
  const [a, b] = await Promise.all([
    pedir(env, '/api/novedades/leido', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { hasta: nueva } }),
    pedir(env, '/api/novedades/leido', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { hasta: '2026-01-01T00:00:00.000Z' } }),
  ]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  const r = await (await pedir(env, '/api/novedades', { correo: 'ana@ejemplo.org' })).json();
  assert.equal(r.noLeidas, 0);
});

test('la bandeja guarda solo las más nuevas y no repite', async () => {
  const bucket = r2Falso();
  const ahora = Date.parse('2026-12-15T15:00:00Z');
  const muchas = Array.from({ length: MAX_EN_BANDEJA + 10 }, (_, i) => ({
    id: `n${i}`, en: new Date(ahora - i * 1000).toISOString(), para: 'r1', tipo: 'comentario', texto: `Mensaje ${i}`,
  }));
  await guardarNovedades(bucket, muchas, { ahora });
  await guardarNovedades(bucket, muchas.slice(0, 3), { ahora });
  const vieja = { id: 'vieja', en: '2026-09-01T00:00:00Z', para: 'r1', tipo: 'comentario', texto: 'Hace meses' };
  await guardarNovedades(bucket, [vieja], { ahora });
  const leidas = await leerBandejas(bucket, ['r1']);
  assert.equal(leidas.length, MAX_EN_BANDEJA);
  assert.equal(leidas[0].id, 'n0');
  assert.ok(!leidas.some((n) => n.id === 'vieja'));
});

test('el correo queda apagado sin remitente y usa el servicio configurado', async () => {
  assert.equal(correoConfigurado({}), false);
  assert.equal(correoConfigurado({ CORREO_PROVEEDOR: 'resend', CORREO_CLAVE: 'k' }), false, 'sin remitente');
  const enviados = [];
  const env = { CORREO_PROVEEDOR: 'resend', CORREO_CLAVE: 'k', CORREO_DESDE: 'avisos@ejemplo.org' };
  const r = await enviarCorreo(env, { para: 'ana@ejemplo.org', asunto: 'A', texto: 't', html: '<p>t</p>' }, {
    fetchImpl: async (url, init) => { enviados.push({ url, cuerpo: JSON.parse(init.body) }); return new Response('{}'); },
  });
  assert.equal(r.enviado, true);
  assert.deepEqual(enviados[0].cuerpo.to, ['ana@ejemplo.org']);
  const conBinding = [];
  const r2 = await enviarCorreo({ CORREO_DESDE: 'avisos@ejemplo.org', CORREO: { send: async (m) => conBinding.push(m) } }, { para: 'luis@ejemplo.org', asunto: 'B', texto: 't' });
  assert.equal(r2.enviado, true);
  assert.equal(conBinding[0].to, 'luis@ejemplo.org');
});

test('el resumen diario sale a la hora de inicio, una vez por día y solo con algo pendiente', async () => {
  const enviados = [];
  const fetchImpl = async (_url, init) => { enviados.push(JSON.parse(init.body)); return new Response('{}'); };
  const { env, etag } = await preparar({}, { CORREO_PROVEEDOR: 'resend', CORREO_CLAVE: 'k', CORREO_DESDE: 'avisos@ejemplo.org' });
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos({ responsableIds: ['r1'] }), cabeceras: { 'if-match': etag } });
  const guardados = JSON.parse(await (await env.DATOS.get('datos/arttracker-data.json')).text());
  // Martes 15 dic 2026: 7:50 en Lima es antes de la jornada (8:00 por defecto).
  const antes = Date.parse('2026-12-15T12:50:00Z');
  assert.equal((await mandarResumenes(env, guardados, { ahora: antes, fetchImpl })).enviados, 0);
  const alInicio = Date.parse('2026-12-15T13:05:00Z');
  assert.equal(horaEnZona(new Date(alInicio)), '08:05');
  const r = await mandarResumenes(env, guardados, { ahora: alInicio, fetchImpl, urlApp: 'https://app.ejemplo.org/' });
  assert.equal(r.enviados, 1, 'solo Ana tiene algo; Luis y coordinación no');
  assert.deepEqual(enviados[0].to, ['ana@ejemplo.org']);
  assert.match(enviados[0].text, /Hola, Ana\./);
  assert.match(enviados[0].text, /Te asignaron "Cuestionario"/);
  assert.equal((await mandarResumenes(env, guardados, { ahora: alInicio + 600_000, fetchImpl })).enviados, 0, 'una vez por día');
  // Sábado: no se trabaja.
  assert.equal((await mandarResumenes(env, guardados, { ahora: Date.parse('2026-12-19T13:05:00Z'), fetchImpl })).enviados, 0);
});

test('los destinatarios respetan la app cerrada al equipo y suman coordinación sin persona', () => {
  const env = { EDITORES: 'editor@ejemplo.com, ana@ejemplo.org' };
  const cerrado = destinatariosDelResumen(datos({ equipoAbierto: false }), env);
  assert.deepEqual(cerrado.map((d) => d.lector), ['p:r1', 'c:editor@ejemplo.com']);
  assert.equal(cerrado[0].rol, 'coordinacion');
  const abierto = destinatariosDelResumen(datos(), env);
  assert.deepEqual(abierto.map((d) => d.lector), ['p:r1', 'p:r2', 'c:editor@ejemplo.com']);
});

test('Drive se mira por turnos: el proyecto que lleva más tiempo sin leerse', () => {
  const d = {
    proyectos: [
      { id: 'a', nombre: 'A', estado: 'activo', driveUrl: 'https://drive.google.com/drive/folders/1AbcdefghijKLMNOPqrstu' },
      { id: 'b', nombre: 'B', estado: 'activo', driveUrl: 'https://drive.google.com/drive/folders/1Zyxwvutsrq0987654321a' },
      { id: 'c', nombre: 'C', estado: 'activo' },
    ],
  };
  const ahora = Date.parse('2026-12-15T15:00:00Z');
  assert.equal(proyectoDelTurno(d, {}, ahora).id, 'a');
  assert.equal(proyectoDelTurno(d, { a: new Date(ahora - 60_000).toISOString() }, ahora).id, 'b');
  const recientes = { a: new Date(ahora - 60_000).toISOString(), b: new Date(ahora - 120_000).toISOString() };
  assert.equal(proyectoDelTurno(d, recientes, ahora), null, `ninguno pasó ${TURNO_DRIVE_MIN} minutos`);
});

test('la pregunta semanal llega a la bandeja una vez, cuando sale, solo a quien participa', async () => {
  const env = entorno();
  const d = {
    ...datos(),
    proyectos: [{ id: 'p1', nombre: 'Estudio Alfa', estado: 'ejecucion', condicionOperativa: 'operativo', entregables: [] }],
    macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-12-01', fin: '2026-12-30', responsableIds: ['r1'] }],
  };
  // Jueves 17 dic 2026: sale a las 15:00 de Lima (20:00Z).
  assert.equal((await avisarPreguntaSemanal(env, d, { ahora: Date.parse('2026-12-17T19:50:00Z') })).avisadas, 0);
  assert.equal((await avisarPreguntaSemanal(env, d, { ahora: Date.parse('2026-12-17T20:05:00Z') })).avisadas, 1);
  assert.equal((await avisarPreguntaSemanal(env, d, { ahora: Date.parse('2026-12-17T20:15:00Z') })).avisadas, 0, 'una vez por semana');
  const [n] = await leerBandejas(env.DATOS, ['r1']);
  assert.equal(n.tipo, 'pregunta');
  assert.equal(n.texto, '¿Cómo va tu parte en Estudio Alfa esta semana?');
  assert.equal(n.ruta, '/equipo/tu-espacio');
  assert.match(n.detalle, /el lunes 21 a las 10:00/);
  assert.deepEqual(await leerBandejas(env.DATOS, ['r2']), []);
  // Con la app cerrada al equipo, nadie recibe nada.
  const cerrado = { ...d, ajustes: { espacio: { equipoAbierto: false } } };
  assert.equal((await avisarPreguntaSemanal(entorno(), cerrado, { ahora: Date.parse('2026-12-17T20:05:00Z') })).avisadas, 0);
});

test('lo que cambia en una reunión sale al terminarla, en un solo aviso por persona', async () => {
  const env = entorno();
  const conPlan = (extra) => ({ ...datos(), macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2027-01-04', fin: '2027-01-08', responsableIds: ['r1'] }], bitacora: [], ...extra });
  let etag = (await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: conPlan(), cabeceras: { 'if-none-match': '*' } })).headers.get('etag');
  const nota = (id) => ({ id, tipo: 'reunion', reunionId: 'reu1', fecha: '2026-12-23', texto: 'x' });
  const encargo = { id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Avance', fecha: '2027-01-05', dias: 1, responsableIds: ['r1'], origen: { reunionId: 'reu1', entradaId: 'n2' } };
  const movida = (fin) => [{ id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2027-01-04', fin, responsableIds: ['r1'] }];
  let final;
  for (const cambio of [{ macros: movida('2027-01-15'), bitacora: [nota('n1')] }, { macros: movida('2027-01-20'), micros: [encargo], bitacora: [nota('n1'), nota('n2')] }]) {
    final = conPlan(cambio);
    const r = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: final, cabeceras: { 'if-match': etag } });
    assert.equal(r.status, 200);
    etag = r.headers.get('etag');
  }
  assert.equal((await leerBandejas(env.DATOS, ['r1'])).length, 0);
  assert.equal(await enviarReuniones(env, final, { ahora: Date.now() + 10 * 60_000 }), 0);
  assert.equal((await pedir(env, '/api/novedades/reunion-terminada', { metodo: 'POST', cuerpo: { reunionId: 'reu1' } })).status, 200);
  assert.equal(await enviarReuniones(env, final, { ahora: Date.now() + 3 * 60_000 }), 1);
  const [n] = await leerBandejas(env.DATOS, ['r1']);
  assert.equal(n.tipo, 'reunion');
  assert.equal(n.detalle, '1 encargo, 1 fecha cambiada');
  assert.equal(await enviarReuniones(env, final, { ahora: Date.now() + 9 * 60 * 60_000 }), 0);
});

test('lo que se vuelve a mover antes de salir el aviso de la reunión se dice una sola vez', async () => {
  const env = entorno();
  const con = (fin, bitacora = []) => ({ ...datos(), macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2027-01-04', fin, responsableIds: ['r1'] }], bitacora });
  const nota = [{ id: 'n1', tipo: 'reunion', reunionId: 'reu1', fecha: '2026-12-23', texto: 'x' }];
  let etag = (await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: con('2027-01-08'), cabeceras: { 'if-none-match': '*' } })).headers.get('etag');
  for (const fin of ['2027-01-15', '2027-01-20']) {
    // eslint-disable-next-line no-await-in-loop
    etag = (await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: con(fin, nota), cabeceras: { 'if-match': etag } })).headers.get('etag');
  }
  assert.equal((await leerBandejas(env.DATOS, ['r1'])).length, 0);
  assert.equal(await enviarReuniones(env, con('2027-01-20', nota), { ahora: Date.now() + 61 * 60_000 }), 1);
  const [n, ...mas] = await leerBandejas(env.DATOS, ['r1']);
  assert.equal(mas.length, 0);
  assert.equal(n.detalle, 'Ahora termina el 20 de enero (antes, el 8 de enero)');
  // Ya enviado, el siguiente cambio llega enseguida. Sin leer, el aviso sigue
  // siendo uno y dice la última fecha; leído, llega otro.
  etag = (await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: con('2027-01-22', nota), cabeceras: { 'if-match': etag } })).headers.get('etag');
  const alDia = await leerBandejas(env.DATOS, ['r1']);
  assert.equal(alDia.length, 1);
  assert.equal(alDia[0].detalle, 'Ahora termina el 22 de enero (antes, el 8 de enero)');
  await pedir(env, '/api/novedades/leido', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: {} });
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: con('2027-01-25', nota), cabeceras: { 'if-match': etag } });
  assert.equal((await leerBandejas(env.DATOS, ['r1'])).length, 2);
});

test('un encargo de una nota suelta llega enseguida y se retira al deshacerla', async () => {
  const { env, etag } = await preparar();
  const con = { ...datos(), micros: [{ id: 'mi1', proyectoId: 'p1', nombre: 'Avance', fecha: '2027-01-05', dias: 1, responsableIds: ['r1'], origen: { entradaId: 'n1' } }] };
  const r = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: con, cabeceras: { 'if-match': etag } });
  assert.equal((await leerBandejas(env.DATOS, ['r1'])).length, 1);
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos(), cabeceras: { 'if-match': r.headers.get('etag') } });
  assert.equal((await leerBandejas(env.DATOS, ['r1'])).length, 0);
});

test('abrir una novedad marca solo esa; las anteriores siguen sin leer', async () => {
  const { env } = await preparar();
  const en = (h) => new Date(Date.UTC(2026, 11, 18, h)).toISOString();
  await guardarNovedades(bucketDe(env), [10, 11, 12].map((h) => ({ id: `n${h}`, en: en(h), para: 'r1', tipo: 'asignado', texto: `Novedad de las ${h}` })), { ahora: Date.UTC(2026, 11, 18, 13) });
  const ana = { correo: 'ana@ejemplo.org' };
  const una = await (await pedir(env, '/api/novedades/leido', { ...ana, metodo: 'POST', cuerpo: { ids: ['n12'] } })).json();
  assert.equal(una.noLeidas, 2);
  const lista = await (await pedir(env, '/api/novedades', ana)).json();
  assert.deepEqual(lista.novedades.map((n) => [n.id, n.leida]), [['n12', true], ['n11', false], ['n10', false]]);
  const todo = await (await pedir(env, '/api/novedades/leido', { ...ana, metodo: 'POST', cuerpo: {} })).json();
  assert.equal(todo.noLeidas, 0);
});

test('una novedad que ya no vale sale de la bandeja, sin tocar las demás', async () => {
  const { env } = await preparar();
  const n = (id, objetivo) => ({ id, en: '2026-12-18T15:00:00.000Z', para: PARA_COORDINACION, tipo: 'terminada', texto: 'Ana terminó algo', objetivo });
  await guardarNovedades(bucketDe(env), [n('a', { tipo: 'micro', id: 'mi1' }), n('b', { tipo: 'micro', id: 'mi2' })], { ahora: Date.UTC(2026, 11, 18, 16) });
  await retirarNovedades(bucketDe(env), PARA_COORDINACION, [{ tipo: 'terminada', objetivo: { tipo: 'micro', id: 'mi1' } }]);
  assert.deepEqual((await leerBandejas(bucketDe(env), [PARA_COORDINACION])).map((x) => x.id), ['b']);
});

test('con dos bandejas llenas, abrir una más no borra las ya leídas', async () => {
  const { env } = await preparar();
  const llena = (para, letra) => Array.from({ length: MAX_EN_BANDEJA }, (_, i) => ({
    id: `${letra}${i}`, en: new Date(Date.UTC(2026, 11, 18, 12) + i * 1000).toISOString(), para, tipo: 'asignado', texto: `${letra}${i}`,
  }));
  const novedades = [...llena('r1', 'a'), ...llena(PARA_COORDINACION, 'c')];
  await guardarNovedades(bucketDe(env), novedades, { ahora: Date.UTC(2026, 11, 18, 14) });
  const r = await (await pedir(env, '/api/novedades/leido', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { ids: novedades.map((n) => n.id) } })).json();
  assert.equal(r.leidas.length, MAX_EN_BANDEJA * 2);
});
