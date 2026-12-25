import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { construirAvatar } from '../../../app/src/lib/avatar-pixeles.js';
import { crearWorker } from '../src/worker.js';
import { ChatArtTracker, canalDirecto, chatDO, conexionVe, conexionVencida, miembrosDeDirecto, nucleoChat } from '../src/chat-do.js';
import { avisosDeLaManana } from '../src/chat.js';
import { avisarDeMensaje, direccionValida, llaveDeAvisos } from '../src/avisos-telefono.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { _olvidarLlaves } from '../src/acceso.js';
import { r2Falso } from './r2-falso.mjs';

const sqlFalso = () => {
  const db = new DatabaseSync(':memory:');
  return { exec: (q, ...v) => { const filas = db.prepare(q).all(...v); return { toArray: () => filas }; } };
};
const espacioFalso = () => {
  const objetos = new Map();
  return {
    idFromName: (nombre) => nombre,
    get: (id) => {
      if (!objetos.has(id)) objetos.set(id, new ChatArtTracker({ storage: { sql: sqlFalso() } }));
      const objeto = objetos.get(id);
      return { fetch: (url, init) => objeto.fetch(url instanceof Request ? url : new Request(url, init)) };
    },
  };
};

test('el núcleo guarda, lista, cuenta no leídos y borra dejando el lugar', () => {
  let t = 1_000;
  let n = 0;
  const chat = nucleoChat(sqlFalso(), { ahora: () => (t += 1000), nuevoId: () => `m${++n}` });
  assert.equal(chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: '   ' }).error, 'vacio');
  assert.equal(chat.publicar({ canal: 'otro', autor: { clave: 'p:a' }, texto: 'x' }).error, 'canal');
  chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: 'Hola' });
  chat.publicar({ canal: 'general', autor: { clave: 'p:b', id: 'b' }, texto: '¿Cómo va?' });
  const { mensajes } = chat.listar({ canal: 'general' });
  assert.deepEqual(mensajes.map((m) => m.texto), ['Hola', '¿Cómo va?']);
  assert.equal(chat.resumen({ lector: 'p:a', canales: ['general'] }).canales.general.noLeidos, 1);
  chat.leido({ lector: 'p:a', canal: 'general' });
  assert.equal(chat.resumen({ lector: 'p:a', canales: ['general'] }).canales.general.noLeidos, 0);
  assert.equal(chat.borrar({ id: 'm2', autorClave: 'p:a' }).error, 'ajeno');
  const borrado = chat.borrar({ id: 'm1', autorClave: 'p:a' }).mensaje;
  assert.equal(borrado.texto, '');
  assert.ok(borrado.borradoEn);
});

test('un aviso del trabajo no da por leído lo anterior de su autor', () => {
  let t = 1_000;
  let n = 0;
  const chat = nucleoChat(sqlFalso(), { ahora: () => (t += 1000), nuevoId: () => `m${++n}` });
  chat.publicar({ canal: 'p:x', autor: { clave: 'p:b', id: 'b' }, texto: 'Urgente: revisar la base', urgente: true });
  chat.publicar({ canal: 'p:x', autor: { clave: 'p:a', id: 'a' }, texto: 'Ana agregó un avance', aviso: true });
  const r = chat.resumen({ lector: 'p:a', canales: ['p:x'] }).canales['p:x'];
  assert.equal(r.noLeidos, 1);
  assert.equal(r.urgentes, 1);
});

test('responder cita el original (o dice que se borró) y urgente cuenta aparte', () => {
  let t = 1_000;
  let n = 0;
  const chat = nucleoChat(sqlFalso(), { ahora: () => (t += 1000), nuevoId: () => `m${++n}` });
  chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: '¿Quién revisa la base?' });
  chat.publicar({ canal: 'p:x', autor: { clave: 'p:a', id: 'a' }, texto: 'otro canal' });
  assert.equal(chat.publicar({ canal: 'general', autor: { clave: 'p:b', id: 'b' }, texto: 'yo', respondeA: 'm2' }).error, 'respuesta', 'otro canal');
  assert.equal(chat.publicar({ canal: 'general', autor: { clave: 'p:b', id: 'b' }, texto: 'yo', respondeA: 'nada' }).error, 'respuesta');
  const r = chat.publicar({ canal: 'general', autor: { clave: 'p:b', id: 'b' }, texto: 'Yo la reviso', respondeA: 'm1', urgente: true }).mensaje;
  assert.deepEqual(r.respondeA, { id: 'm1', autorId: 'a', texto: '¿Quién revisa la base?' });
  assert.equal(r.urgente, true);
  chat.publicar({ canal: 'general', autor: { clave: 'p:b', id: 'b' }, texto: 'normal' });
  const resumen = chat.resumen({ lector: 'p:a', canales: ['general'] }).canales.general;
  assert.equal(resumen.noLeidos, 2);
  assert.equal(resumen.urgentes, 1);
  chat.borrar({ id: 'm1', autorClave: 'p:a' });
  const lista = chat.listar({ canal: 'general' }).mensajes;
  assert.deepEqual(lista.find((m) => m.id === 'm3').respondeA, { id: 'm1', autorId: 'a', borrado: true });
  assert.equal(chat.publicar({ canal: 'general', autor: { clave: 'p:b', id: 'b' }, texto: 'x', respondeA: 'm1' }).error, 'respuesta', 'no se responde a uno borrado');
});

test('la marca da el tono del mensaje; solo «urgente» cuenta aparte', () => {
  let t = 1_000;
  let n = 0;
  const chat = nucleoChat(sqlFalso(), { ahora: () => (t += 1000), nuevoId: () => `m${++n}` });
  const nota = chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: 'Dato útil', marca: 'nota' }).mensaje;
  assert.equal(nota.marca, 'nota');
  assert.equal(nota.urgente, undefined);
  const raro = chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: 'x', marca: 'peligro' }).mensaje;
  assert.equal(raro.marca, undefined, 'una marca desconocida no se guarda');
  const urg = chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: 'Ya', marca: 'urgente' }).mensaje;
  assert.equal(urg.marca, 'urgente');
  assert.equal(urg.urgente, true);
  const viejo = chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: 'Antes', urgente: true }).mensaje;
  assert.equal(viejo.marca, 'urgente');
  assert.equal(chat.resumen({ lector: 'p:b', canales: ['general'] }).canales.general.urgentes, 2);
});

test('los directos ordenan a sus miembros y solo los ven ellos', () => {
  assert.equal(canalDirecto(['b', 'a']), 'd:a+b');
  assert.equal(canalDirecto(['a']), null);
  assert.equal(miembrosDeDirecto('d:b+a'), null, 'desordenado no vale');
  const chat = nucleoChat(sqlFalso());
  chat.publicar({ canal: 'd:a+b', autor: { clave: 'p:a', id: 'a' }, texto: 'Solo para ti' });
  assert.deepEqual(chat.directos({ persona: 'b' }).canales, ['d:a+b']);
  assert.deepEqual(chat.directos({ persona: 'c' }).canales, []);
  assert.equal(conexionVe({ personaId: 'c', canales: ['general'] }, 'd:a+b'), false);
  assert.equal(conexionVe({ personaId: 'b', canales: ['general'] }, 'd:a+b'), true);
  assert.equal(conexionVe({ personaId: 'c', canales: ['general'] }, 'general'), true);
});

// Por el Worker, con Access como en las otras pruebas.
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
const entorno = (conChat = true) => ({ ACCESS_EQUIPO: EQUIPO, ACCESS_AUD: AUD, EDITORES: EDITOR, DATOS: r2Falso(), ...(conChat ? { CHAT: espacioFalso() } : {}) });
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
  proyectos: [{ id: 'p1', nombre: 'Estudio Alfa' }],
  responsables: [
    { id: 'r1', nombre: 'Ana', correo: 'ana@ejemplo.org' },
    { id: 'r2', nombre: 'Luis', correo: 'luis@ejemplo.org' },
    { id: 'r3', nombre: 'Eva', correo: 'eva@ejemplo.org' },
  ],
  ajustes: { espacio: { equipoAbierto } },
});
const preparar = async (equipoAbierto = true, conChat = true) => {
  const env = entorno(conChat);
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos(equipoAbierto), cabeceras: { 'if-none-match': '*' } });
  return env;
};

test.beforeEach(() => _olvidarLlaves());

test('sin el Durable Object del chat, la ruta lo dice sin romper nada', async () => {
  const env = await preparar(true, false);
  const r = await pedir(env, '/api/chat');
  assert.equal(r.status, 503);
});

test('coordinación ve General y un canal por proyecto, y escribe', async () => {
  const env = await preparar();
  const r = await (await pedir(env, '/api/chat')).json();
  assert.deepEqual(r.canales.map((c) => c.id), ['general', 'p:p1']);
  assert.equal(r.canales[1].nombre, 'Estudio Alfa');
  const enviado = await pedir(env, '/api/chat/mensajes', { metodo: 'POST', cuerpo: { canal: 'p:p1', texto: 'Arrancamos el campo' } });
  assert.equal(enviado.status, 200);
  const lista = await (await pedir(env, '/api/chat/mensajes?canal=p%3Ap1')).json();
  assert.equal(lista.mensajes[0].texto, 'Arrancamos el campo');
  assert.equal(lista.mensajes[0].autorNombre, 'Coordinación');
});

test('el equipo entra solo con la app abierta y siendo una persona del equipo', async () => {
  const cerrado = await preparar(false);
  assert.equal((await pedir(cerrado, '/api/chat', { correo: 'ana@ejemplo.org' })).status, 403);
  const env = await preparar(true);
  assert.equal((await pedir(env, '/api/chat', { correo: 'extrano@ejemplo.org' })).status, 403);
  const r = await (await pedir(env, '/api/chat', { correo: 'ana@ejemplo.org' })).json();
  assert.equal(r.yo.personaId, 'r1');
  assert.ok(r.personas.some((p) => p.id === 'r2' && p.canal === 'd:r1+r2'));
});

test('un directo lo leen solo sus miembros; coordinación tampoco (C7)', async () => {
  const env = await preparar(true);
  const ok = await pedir(env, '/api/chat/mensajes', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'd:r1+r2', texto: 'Entre nosotros' } });
  assert.equal(ok.status, 200);
  const deLuis = await (await pedir(env, '/api/chat', { correo: 'luis@ejemplo.org' })).json();
  const directo = deLuis.canales.find((c) => c.id === 'd:r1+r2');
  assert.equal(directo.nombre, 'Ana');
  assert.equal(directo.noLeidos, 1);
  assert.equal((await pedir(env, '/api/chat/mensajes?canal=d%3Ar1%2Br2', { correo: 'eva@ejemplo.org' })).status, 404);
  assert.equal((await pedir(env, '/api/chat/mensajes?canal=d%3Ar1%2Br2')).status, 404, 'coordinación no lee directos');
  const deCoordinacion = await (await pedir(env, '/api/chat')).json();
  assert.equal(deCoordinacion.canales.some((c) => c.tipo === 'directo'), false);
  const busca = async (correo) => (await (await pedir(env, '/api/chat/buscar?texto=nosotros', { correo })).json()).mensajes.map((m) => m.canal);
  assert.deepEqual(await busca('luis@ejemplo.org'), ['d:r1+r2']);
  assert.deepEqual(await busca('eva@ejemplo.org'), [], 'al buscar tampoco aparece');
  assert.deepEqual(await busca(undefined), []);
  // Escribir en un directo ajeno tampoco.
  assert.equal((await pedir(env, '/api/chat/mensajes', { correo: 'eva@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'd:r1+r2', texto: 'hola' } })).status, 404);
});

test('borrar solo lo propio y desde la app', async () => {
  const env = await preparar(true);
  const { mensaje } = await (await pedir(env, '/api/chat/mensajes', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'general', texto: 'Ups' } })).json();
  assert.equal((await pedir(env, '/api/chat/borrar', { correo: 'luis@ejemplo.org', metodo: 'POST', cuerpo: { id: mensaje.id } })).status, 403);
  assert.equal((await pedir(env, '/api/chat/borrar', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { id: mensaje.id }, cabeceras: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  const r = await (await pedir(env, '/api/chat/borrar', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { id: mensaje.id } })).json();
  assert.equal(r.mensaje.texto, '');
});

test('una conexión en vivo vencida se cierra sin recibir y la app vuelve a pasar por el Worker', () => {
  assert.equal(conexionVencida({ hasta: 2000 }, 1000), false);
  assert.equal(conexionVencida({ hasta: 1000 }, 2000), true);
  assert.equal(conexionVencida({}, 1000), true);
  const enviados = [];
  const cerrados = [];
  const socket = (adjunto) => ({ deserializeAttachment: () => adjunto, send: (t) => enviados.push([adjunto.personaId, t]), close: (c) => cerrados.push([adjunto.personaId, c]) });
  const objeto = new ChatArtTracker({ storage: { sql: sqlFalso() }, getWebSockets: () => [
    socket({ personaId: 'a', canales: ['general'], hasta: 5000 }),
    socket({ personaId: 'b', canales: ['general'], hasta: 1000 }),
  ] });
  objeto.repartir({ tipo: 'mensaje', mensaje: { canal: 'general' } }, 2000);
  assert.deepEqual(enviados.map(([p]) => p), ['a']);
  assert.deepEqual(cerrados, [['b', 4001]]);
});

test('/tarea: coordinación deja el compromiso; el equipo, una propuesta para coordinación (C8)', async () => {
  const env = await preparar(true);
  const texto = '/tarea Revisar la base @[Ana](persona:r1) @[19 dic](fecha:2026-12-19)';
  const r = await pedir(env, '/api/chat/tarea', { metodo: 'POST', cuerpo: { canal: 'p:p1', texto } });
  assert.equal(r.status, 200);
  const cuerpo = await r.json();
  assert.ok(cuerpo.entradaId);
  assert.match(cuerpo.mensaje.texto, new RegExp(`@\\[Pendiente\\]\\(tarea:${cuerpo.entradaId}\\)$`));
  const d1 = await (await pedir(env, '/api/datos')).json();
  const entrada = d1.bitacora.find((e) => e.id === cuerpo.entradaId);
  assert.equal(entrada.proyectoId, 'p1');
  assert.equal(entrada.texto, '- [ ] Revisar la base @[Ana](persona:r1) @[19 dic](fecha:2026-12-19)');

  const delEquipo = await pedir(env, '/api/chat/tarea', { correo: 'luis@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'p:p1', texto: '/tarea Llamar al cliente' } });
  assert.equal(delEquipo.status, 200);
  const { propuestaId, mensaje } = await delEquipo.json();
  assert.ok(propuestaId);
  assert.match(mensaje.texto, /\(propuesta:/);
  const d2 = await (await pedir(env, '/api/datos')).json();
  const propuesta = d2.propuestas.find((p) => p.id === propuestaId);
  assert.equal(propuesta.estado, 'pendiente');
  assert.equal(propuesta.origen, 'chat');
  assert.equal(propuesta.operaciones[0].op, 'nota.registrar');
  assert.equal(d2.bitacora.length, d1.bitacora.length, 'lo del equipo no entra solo al plan');
  const { novedades } = await (await pedir(env, '/api/novedades')).json();
  assert.deepEqual(novedades.map((n) => [n.tipo, n.objetivo?.id]), [['propuesta', propuestaId]], 'coordinación se entera en Novedades');

  const citada = await pedir(env, '/api/chat/tarea', { metodo: 'POST', cuerpo: { canal: 'p:p1', texto: '/tarea Mandar la base', respondeA: cuerpo.mensaje.id, urgente: true } });
  const conCita = (await citada.json()).mensaje;
  assert.equal(conCita.respondeA.id, cuerpo.mensaje.id);
  assert.equal(conCita.urgente, true);
  const conEstado = await pedir(env, '/api/chat/tarea', { metodo: 'POST', cuerpo: { canal: 'p:p1', texto: '/tarea revisar @[En avance](estado:m1/avance)' } });
  assert.equal(conEstado.status, 400, 'una tarea no puede traer una respuesta de estado');
  const malCitada = await pedir(env, '/api/chat/tarea', { metodo: 'POST', cuerpo: { canal: 'p:p1', texto: '/tarea Otra', respondeA: 'nada' } });
  assert.equal(malCitada.status, 400);

  const sinProyecto = await pedir(env, '/api/chat/tarea', { metodo: 'POST', cuerpo: { canal: 'general', texto: '/tarea algo' } });
  assert.equal(sinProyecto.status, 400);
});

test('/estado: responde quien tiene a cargo el proyecto; queda en la bitácora y en el chat', async () => {
  const env = await preparar(true);
  const d = datos(true);
  d.proyectos[0].responsableIds = ['r2'];
  const version = (await pedir(env, '/api/datos')).headers.get('etag');
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: d, cabeceras: { 'if-match': version } });
  const pregunta = await (await pedir(env, '/api/chat/mensajes', { metodo: 'POST', cuerpo: { canal: 'p:p1', texto: '/estado' } })).json();
  const ajena = await pedir(env, '/api/chat/estado', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'p:p1', preguntaId: pregunta.mensaje.id, opcion: 'avance' } });
  assert.equal(ajena.status, 403, 'Ana no tiene a cargo el proyecto');
  const falsa = await pedir(env, '/api/chat/mensajes', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'p:p1', texto: `@[En avance](estado:${pregunta.mensaje.id}/avance)` } });
  assert.equal(falsa.status, 400, 'una respuesta de estado no se escribe a mano');
  const mala = await pedir(env, '/api/chat/estado', { correo: 'luis@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'p:p1', preguntaId: pregunta.mensaje.id, opcion: 'x' } });
  assert.equal(mala.status, 400);
  const ok = await pedir(env, '/api/chat/estado', { correo: 'luis@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'p:p1', preguntaId: pregunta.mensaje.id, opcion: 'trabada', nota: 'Falta la base' } });
  assert.equal(ok.status, 200);
  const { mensaje } = await ok.json();
  assert.equal(mensaje.texto, `@[En espera](estado:${pregunta.mensaje.id}/trabada) Falta la base`);
  assert.equal(mensaje.autorId, 'r2');
  const final = await (await pedir(env, '/api/datos')).json();
  const nota = final.bitacora.at(-1);
  assert.equal(nota.texto, '**Estado:** En espera. Falta la base (respondido en el chat)');
  assert.equal(nota.autorId, 'r2');
  assert.equal(nota.proyectoId, 'p1');
  const noPregunta = await pedir(env, '/api/chat/estado', { metodo: 'POST', cuerpo: { canal: 'p:p1', preguntaId: mensaje.id, opcion: 'avance' } });
  assert.equal(noPregunta.status, 404);
});

test('observación: coordinación la guarda en la bitácora; el equipo la propone; una sola vez', async () => {
  const env = await preparar(true);
  const propio = await (await pedir(env, '/api/chat/mensajes', { metodo: 'POST', cuerpo: { canal: 'p:p1', texto: 'La base llegó con dos zonas de menos' } })).json();
  const r = await pedir(env, '/api/chat/observacion', { metodo: 'POST', cuerpo: { canal: 'p:p1', mensajeId: propio.mensaje.id } });
  assert.equal(r.status, 200);
  const { mensaje } = await r.json();
  assert.ok(mensaje.observacion.entradaId);
  const d = await (await pedir(env, '/api/datos')).json();
  const nota = d.bitacora.find((e) => e.id === mensaje.observacion.entradaId);
  assert.equal(nota.tipo, 'observacion');
  assert.equal(nota.proyectoId, 'p1');
  assert.match(nota.texto, /^La base llegó con dos zonas de menos \(del chat/);
  const otraVez = await pedir(env, '/api/chat/observacion', { metodo: 'POST', cuerpo: { canal: 'p:p1', mensajeId: propio.mensaje.id } });
  assert.equal(otraVez.status, 409);

  const doble = await (await pedir(env, '/api/chat/mensajes', { metodo: 'POST', cuerpo: { canal: 'p:p1', texto: 'Dos clics a la vez' } })).json();
  const antes = (await (await pedir(env, '/api/datos')).json()).bitacora?.length ?? 0;
  const [a, b] = await Promise.all([1, 2].map(() => pedir(env, '/api/chat/observacion', { metodo: 'POST', cuerpo: { canal: 'p:p1', mensajeId: doble.mensaje.id } })));
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal((await (await pedir(env, '/api/datos')).json()).bitacora.length, antes + 1, 'una sola nota');

  const deAna = await (await pedir(env, '/api/chat/mensajes', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'general', texto: 'En @[Estudio](proyecto:p1) cambió el plazo' } })).json();
  const sinProyecto = await (await pedir(env, '/api/chat/mensajes', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'general', texto: 'Hola' } })).json();
  assert.equal((await pedir(env, '/api/chat/observacion', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'general', mensajeId: sinProyecto.mensaje.id } })).status, 400);
  const equipo = await pedir(env, '/api/chat/observacion', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'general', mensajeId: deAna.mensaje.id } });
  assert.equal(equipo.status, 200);
  const marcado = (await equipo.json()).mensaje;
  assert.ok(marcado.observacion.propuestaId);
  const d2 = await (await pedir(env, '/api/datos')).json();
  const propuesta = d2.propuestas.find((p) => p.id === marcado.observacion.propuestaId);
  assert.equal(propuesta.origen, 'chat');
  assert.equal(propuesta.operaciones[0].args.tipo, 'observacion');
});

test('avatar de píxeles: cada quien arma el suyo con rasgos y todos ven el dibujo; null lo quita', async () => {
  const env = await preparar(true);
  const rasgos = { peinado: 3, pelo: '2', piel: '5', ojos: 'c', ropa: 'e', accesorio: 'lentes' };
  assert.equal((await pedir(env, '/api/chat/avatar', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { rasgos: { ...rasgos, piel: 'z' } } })).status, 400);
  assert.equal((await pedir(env, '/api/chat/avatar', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { rasgos } })).status, 200);
  assert.equal((await pedir(env, '/api/chat/avatar', { metodo: 'POST', cuerpo: { rasgos: { ...rasgos, peinado: 8 } } })).status, 200);
  const deAna = await (await pedir(env, '/api/chat', { correo: 'ana@ejemplo.org' })).json();
  assert.deepEqual(deAna.miAvatar, { ...rasgos, mirada: 'normal', marcas: 'ninguna', orejas: 'humanas', tocado: 'ninguno', espalda: 'ninguna' }, 'las piezas de fantasía que no vinieron quedan en «sin»');
  const minotauro = { ...rasgos, piel: '2', orejas: 'silvestres', tocado: 'cuernos', marcas: 'hocico' };
  assert.equal((await pedir(env, '/api/chat/avatar', { correo: 'luis@ejemplo.org', metodo: 'POST', cuerpo: { rasgos: minotauro } })).status, 200);
  assert.equal((await pedir(env, '/api/chat/avatar', { correo: 'luis@ejemplo.org', metodo: 'POST', cuerpo: { rasgos: { ...minotauro, espalda: 'dragon' } } })).status, 400);
  const visto = await (await pedir(env, '/api/chat', { correo: 'luis@ejemplo.org' })).json();
  assert.equal(visto.avatares.r1, construirAvatar(rasgos));
  assert.equal(visto.avatares.coordinacion, construirAvatar({ ...rasgos, peinado: 8 }));
  assert.equal(visto.miAvatar.tocado, 'cuernos');
  assert.equal(visto.avatares.r2, construirAvatar(minotauro));
  await pedir(env, '/api/chat/avatar', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { rasgos: null } });
  assert.equal((await (await pedir(env, '/api/chat')).json()).avatares.r1, undefined);
});

test('avisos del trabajo: una nota nueva en la bitácora se avisa en el canal del proyecto', async () => {
  const env = await preparar();
  const etag = (await pedir(env, '/api/datos')).headers.get('etag');
  const cambiados = {
    ...datos(true),
    bitacora: [{ id: 'b1', proyectoId: 'p1', tipo: 'observacion', texto: 'Dos encuestadores saltaron la pregunta 12', autorId: 'r2', fecha: '2026-12-16' }],
  };
  const r = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: cambiados, cabeceras: { 'if-match': etag } });
  assert.equal(r.status, 200);
  const { mensajes } = await (await pedir(env, '/api/chat/mensajes?canal=p%3Ap1')).json();
  assert.equal(mensajes.length, 1);
  assert.equal(mensajes[0].aviso, true);
  assert.equal(mensajes[0].texto, 'Luis agregó una observación a la bitácora: @[Dos encuestadores saltaron la pregunta 12](nota:p1/b1)');
  // Quien guardó no lo tiene como no leído; el equipo sí.
  const deAna = await (await pedir(env, '/api/chat', { correo: 'ana@ejemplo.org' })).json();
  assert.equal(deAna.canales.find((c) => c.id === 'p:p1').noLeidos, 1);
  // Apagados en los ajustes, no se publican.
  const etag2 = r.headers.get('etag');
  const apagado = { ...cambiados, ajustes: { ...cambiados.ajustes, chat: { avisos: false } }, bitacora: [...cambiados.bitacora, { id: 'b2', proyectoId: 'p1', tipo: 'avance', texto: 'Otra', fecha: '2026-12-16' }] };
  assert.equal((await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: apagado, cabeceras: { 'if-match': etag2 } })).status, 200);
  assert.equal((await (await pedir(env, '/api/chat/mensajes?canal=p%3Ap1')).json()).mensajes.length, 1);
});

test('reacciones: cada quien pone o quita su emoji; no en directos ajenos; sin mostrar el correo de coordinación', async () => {
  const env = await preparar(true);
  const { mensaje } = await (await pedir(env, '/api/chat/mensajes', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'p:p1', texto: 'Terminamos el campo' } })).json();
  const reaccionar = (correo, emoji, id = mensaje.id) => pedir(env, '/api/chat/reaccion', { correo, metodo: 'POST', cuerpo: { mensajeId: id, emoji } });
  assert.equal((await reaccionar('luis@ejemplo.org', '👍')).status, 200);
  assert.equal((await reaccionar('eva@ejemplo.org', '👍')).status, 200);
  const r = await (await reaccionar(EDITOR, '🎉')).json();
  assert.deepEqual(r.mensaje.reacciones.map((x) => [x.emoji, x.quienes.length]), [['👍', 2], ['🎉', 1]]);
  assert.ok(!JSON.stringify(r.mensaje.reacciones).includes(EDITOR), 'el correo de coordinación no se ve');
  const yo = (await (await pedir(env, '/api/chat')).json()).yo;
  assert.deepEqual(r.mensaje.reacciones[1].quienes, [yo.claveVisible]);
  // Tocar otra vez la quita.
  const quitada = await (await reaccionar('luis@ejemplo.org', '👍')).json();
  assert.deepEqual(quitada.mensaje.reacciones[0].quienes, ['p:r3']);
  // Solo emojis.
  assert.equal((await reaccionar('luis@ejemplo.org', 'hola')).status, 400);
  assert.equal((await reaccionar('luis@ejemplo.org', '👍👍')).status, 400);
  assert.equal((await reaccionar('luis@ejemplo.org', '👍🏽')).status, 200, 'con tono de piel es un solo emoji');
  // Se ven al listar.
  const lista = await (await pedir(env, '/api/chat/mensajes?canal=p%3Ap1', { correo: 'eva@ejemplo.org' })).json();
  assert.equal(lista.mensajes[0].reacciones.length, 3);
  // En un directo ajeno, no.
  const directo = await (await pedir(env, '/api/chat/mensajes', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { canal: 'd:r1+r2', texto: 'Privado' } })).json();
  assert.equal((await reaccionar('eva@ejemplo.org', '👍', directo.mensaje.id)).status, 404);
  assert.equal((await reaccionar('luis@ejemplo.org', '👍', directo.mensaje.id)).status, 200);
});

test('vaciar deja el chat sin mensajes, reacciones ni lecturas', () => {
  let t = 1_000;
  let n = 0;
  const chat = nucleoChat(sqlFalso(), { ahora: () => (t += 1000), nuevoId: () => `m${++n}` });
  chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: 'Prueba' });
  chat.publicar({ canal: 'general', autor: { clave: 'p:b', id: 'b' }, texto: 'Otra' });
  chat.leido({ lector: 'p:a', canal: 'general' });
  assert.deepEqual(chat.vaciar(), { ok: true, mensajes: 2 });
  assert.equal(chat.listar({ canal: 'general' }).mensajes.length, 0);
  assert.equal(chat.resumen({ lector: 'p:a', canales: ['general'] }).canales.general.noLeidos, 0);
  chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: 'De cero' });
  assert.equal(chat.resumen({ lector: 'p:b', canales: ['general'] }).canales.general.noLeidos, 1);
});

test('/recordar: avisa en Novedades a cada nombrada, solo ella confirma y el día de la fecha se vuelve a recordar', async () => {
  const env = await preparar(true);
  const texto = '/recordar Para @[23 dic](fecha:2026-12-23) está pendiente: @[Ana](persona:r1) @[Estudio Alfa](proyecto:p1) y @[Luis](persona:r2)';
  const r = await pedir(env, '/api/chat/recordar', { metodo: 'POST', cuerpo: { canal: 'general', texto } });
  assert.equal(r.status, 200);
  const { mensaje } = await r.json();
  assert.ok(!mensaje.texto.startsWith('/recordar'), 'el comando no queda en el texto');
  assert.deepEqual(mensaje.recordatorio.para, ['r1', 'r2']);
  assert.deepEqual(mensaje.recordatorio.confirmaron, {});

  const nov = await (await pedir(env, '/api/novedades', { correo: 'ana@ejemplo.org' })).json();
  const suya = nov.novedades.find((n) => n.tipo === 'recordatorio');
  assert.equal(suya.texto, 'Coordinación te recuerda');
  assert.equal(suya.detalle, 'Estudio Alfa, para el 23 de diciembre');
  assert.equal(suya.objetivo.id, mensaje.id);

  const ajena = await pedir(env, '/api/chat/confirmar', { correo: 'eva@ejemplo.org', metodo: 'POST', cuerpo: { mensajeId: mensaje.id } });
  assert.equal(ajena.status, 403, 'Eva no está nombrada');
  const ok = await pedir(env, '/api/chat/confirmar', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { mensajeId: mensaje.id } });
  assert.equal(ok.status, 200);
  const confirmado = (await ok.json()).mensaje;
  assert.deepEqual(Object.keys(confirmado.recordatorio.confirmaron), ['r1']);
  const nov2 = await (await pedir(env, '/api/novedades', { correo: 'ana@ejemplo.org' })).json();
  assert.ok(nov2.novedades.find((n) => n.tipo === 'recordatorio').confirmada, 'la novedad queda confirmada');

  const sinNadie = await pedir(env, '/api/chat/recordar', { metodo: 'POST', cuerpo: { canal: 'general', texto: '/recordar la base' } });
  assert.equal(sinNadie.status, 400);

  // 23 dic, 9:30 en Lima: un aviso en el canal y una novedad para Luis (Ana ya confirmó).
  const { recordarDelDia } = await import('../src/programado.js');
  const datosHoy = (await (await pedir(env, '/api/datos')).json());
  const antes = await recordarDelDia(env, datosHoy, { ahora: Date.parse('2026-12-23T13:00:00Z') });
  assert.equal(antes.recordados, 0, 'antes de las 9:00 no');
  const dia = await recordarDelDia(env, datosHoy, { ahora: Date.parse('2026-12-23T14:30:00Z') });
  assert.equal(dia.recordados, 1);
  const otraVez = await recordarDelDia(env, datosHoy, { ahora: Date.parse('2026-12-23T15:30:00Z') });
  assert.equal(otraVez.recordados, 0, 'una sola vez por día');
  const lista = (await (await pedir(env, '/api/chat/mensajes?canal=general')).json()).mensajes;
  const aviso = lista.at(-1);
  assert.equal(aviso.aviso, true);
  assert.match(aviso.texto, /^Vence hoy: @\[Ana\]\(persona:r1\) @\[Estudio Alfa\]\(proyecto:p1\), @\[Luis\]\(persona:r2\)$/);
  const deLuis = (await (await pedir(env, '/api/novedades', { correo: 'luis@ejemplo.org' })).json()).novedades;
  assert.ok(deLuis.some((n) => n.texto === 'Recordatorio para hoy'));
  const deAna = (await (await pedir(env, '/api/novedades', { correo: 'ana@ejemplo.org' })).json()).novedades;
  assert.ok(!deAna.some((n) => n.id.endsWith('-2026-12-23')), 'Ana ya confirmó');
});

test('/recordar mira el plan de hoy: lo enviado no avisa y la fecha del plan se mueve con él', async () => {
  const { recordarDelDia } = await import('../src/programado.js');
  const entrega = (cambios) => ({ responsables: [{ id: 'a', nombre: 'Ana' }], proyectos: [{ id: 'p1', nombre: 'Alfa', entregables: [{ id: 'e1', nombre: 'Base', fecha: '2026-12-23', ...cambios }] }] });
  const probar = async (cambios, ahora) => {
    let n = 0;
    const chat = nucleoChat(sqlFalso(), { ahora: () => Date.parse('2026-12-21T15:00:00Z'), nuevoId: () => `m${++n}` });
    const item = { personaId: 'a', proyectoId: 'p1', entregableId: 'e1', nombre: 'Base', fecha: '2026-12-23' };
    chat.publicar({ canal: 'general', autor: { clave: 'p:b', id: 'b' }, texto: '@[Ana](persona:a) @[Base](entregable:p1/e1)', recordatorio: { para: ['a'], items: [item] } });
    const env = { CHAT: { idFromName: () => 'x', get: () => ({ fetch: async (_, { body }) => { const { op, ...args } = JSON.parse(body); return Response.json({ r: chat[op](args) }); } }) }, DATOS: r2Falso() };
    return (await recordarDelDia(env, entrega(cambios), { ahora: Date.parse(ahora) })).recordados;
  };
  assert.equal(await probar({}, '2026-12-23T15:00:00Z'), 1);
  assert.equal(await probar({ estado: 'entregado' }, '2026-12-23T15:00:00Z'), 0, 'ya se envió');
  assert.equal(await probar({ fecha: '2026-12-28' }, '2026-12-23T15:00:00Z'), 0, 'se movió');
  assert.equal(await probar({ fecha: '2026-12-28' }, '2026-12-28T15:00:00Z'), 1, 'avisa en su fecha nueva');
});

test('un recordatorio del día sigue pendiente hasta marcarlo como recordado', () => {
  let n = 0;
  const chat = nucleoChat(sqlFalso(), { ahora: () => Date.parse('2026-12-21T15:00:00Z'), nuevoId: () => `m${++n}` });
  const recordatorio = { items: [{ personaId: 'a', fecha: '2026-12-23' }] };
  chat.publicar({ canal: 'general', autor: { clave: 'p:b', id: 'b' }, texto: 'Recuerda la base', recordatorio });
  assert.equal(chat.recordatoriosDelDia({ dia: '2026-12-23' }).mensajes.length, 1);
  assert.equal(chat.recordatoriosDelDia({ dia: '2026-12-23' }).mensajes.length, 1, 'pedirlos no los marca');
  chat.marcarRecordado({ id: 'm1', dia: '2026-12-23' });
  assert.equal(chat.recordatoriosDelDia({ dia: '2026-12-23' }).mensajes.length, 0);
});

test('el mismo envío repetido no se guarda dos veces ni avisa otra vez', async () => {
  let n = 0;
  const chat = nucleoChat(sqlFalso(), { nuevoId: () => `m${++n}` });
  const uno = chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: 'ok', envio: 'local-0001' });
  const dos = chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: 'ok', envio: 'local-0001' });
  assert.equal(dos.mensaje.id, uno.mensaje.id);
  assert.equal(dos.repetido, true);
  assert.equal(uno.mensaje.envio, 'local-0001');
  chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: 'ok', envio: 'local-0002' });
  chat.publicar({ canal: 'general', autor: { clave: 'p:b', id: 'b' }, texto: 'ok', envio: 'local-0001' });
  assert.equal(chat.listar({ canal: 'general' }).mensajes.length, 3, 'otra clave u otra persona sí son otro mensaje');

  const env = await preparar(true);
  const recordar = { metodo: 'POST', cuerpo: { canal: 'general', envio: 'local-rec-1', texto: '/recordar @[Ana](persona:r1) @[Estudio Alfa](proyecto:p1)' } };
  const r1 = await (await pedir(env, '/api/chat/recordar', recordar)).json();
  const r2 = await (await pedir(env, '/api/chat/recordar', recordar)).json();
  assert.equal(r2.mensaje.id, r1.mensaje.id);
  const nov = await (await pedir(env, '/api/novedades', { correo: 'ana@ejemplo.org' })).json();
  assert.equal(nov.novedades.filter((x) => x.tipo === 'recordatorio').length, 1);
});

test('repetir un «/tarea» no deja otro pendiente, ni cuando solo faltó publicar el mensaje', async () => {
  const env = await preparar(true);
  const pendiente = { metodo: 'POST', cuerpo: { canal: 'p:p1', envio: 'local-tarea-1', texto: '/tarea Revisar la base' } };
  const antes = (await (await pedir(env, '/api/datos')).json()).bitacora?.length ?? 0;
  const uno = await (await pedir(env, '/api/chat/tarea', pendiente)).json();
  const dos = await (await pedir(env, '/api/chat/tarea', pendiente)).json();
  assert.equal(dos.mensaje.id, uno.mensaje.id);
  assert.equal((await (await pedir(env, '/api/datos')).json()).bitacora.length, antes + 1);

  let t = 1_000;
  const chat = nucleoChat(sqlFalso(), { ahora: () => t });
  const clave = { autorClave: 'p:a', envio: 'local-tarea-2' };
  assert.equal(chat.apartarEnvio(clave).ok, true);
  assert.equal(chat.apartarEnvio(clave).error, 'en_curso');
  chat.anotarEnvio({ ...clave, pieza: '@[Pendiente](tarea:e1)' });
  assert.equal(chat.apartarEnvio(clave).pieza, '@[Pendiente](tarea:e1)');
  const otra = { autorClave: 'p:a', envio: 'local-tarea-3' };
  chat.apartarEnvio(otra);
  t += 61_000;
  assert.equal(chat.apartarEnvio(otra).ok, true, 'uno que quedó a medias se puede volver a pedir');
});

test('el resumen separa lo que es para quien lee', () => {
  let t = Date.parse('2026-12-23T15:00:00Z');
  let n = 0;
  const chat = nucleoChat(sqlFalso(), { ahora: () => (t += 1000), nuevoId: () => `m${++n}` });
  const di = (clave, texto, mas = {}) => chat.publicar({ canal: 'p:x', autor: { clave: `p:${clave}`, id: clave }, texto, ...mas }).mensaje;
  const mio = di('h', '¿Quién tiene la lista?');
  di('a', 'Ya subí la cuota');
  di('a', 'La tengo yo', { respondeA: mio.id });
  const ver = (lector) => chat.resumen({ lector: `p:${lector}`, personaId: lector, canales: ['p:x'], dia: '2026-12-23' }).canales['p:x'];
  assert.deepEqual([ver('h').noLeidos, ver('h').paraMi, ver('h').mio.texto], [2, 1, 'La tengo yo']);
  assert.deepEqual([ver('b').noLeidos, ver('b').paraMi], [3, undefined]);
  const r = di('a', 'La guía', { recordatorio: { para: ['h'], items: [{ personaId: 'h', nombre: 'Guía', fecha: '2026-12-24' }] } });
  chat.leido({ lector: 'p:h', canal: 'p:x' });
  assert.deepEqual([ver('h').noLeidos, ver('h').paraMi], [0, 1], 'leído, pero falta confirmar');
  chat.confirmar({ id: r.id, persona: 'h' });
  assert.equal(ver('h').paraMi, undefined);
});

test('volver a avisar: solo quien lo mandó, a quien falta, una vez por día y sin correo', async () => {
  const env = await preparar(true);
  const real = Date.now;
  const en = (iso) => { Date.now = () => Date.parse(iso); };
  try {
    en('2026-12-21T15:00:00Z');
    const texto = '/recordar Para @[24 dic](fecha:2026-12-24): @[Ana](persona:r1) @[Estudio Alfa](proyecto:p1) y @[Luis](persona:r2)';
    const { mensaje } = await (await pedir(env, '/api/chat/recordar', { metodo: 'POST', cuerpo: { canal: 'general', texto } })).json();
    const general = async (correo) => (await (await pedir(env, '/api/chat', { correo })).json()).canales.find((c) => c.id === 'general');
    const reavisar = (correo) => pedir(env, '/api/chat/reavisar', { correo, metodo: 'POST', cuerpo: { mensajeId: mensaje.id } });
    en('2026-12-22T15:00:00Z');
    assert.equal((await general()).paraMi, undefined, 'faltan dos días hábiles');
    assert.equal((await reavisar()).status, 400);
    en('2026-12-23T15:00:00Z');
    await pedir(env, '/api/chat/confirmar', { correo: 'ana@ejemplo.org', metodo: 'POST', cuerpo: { mensajeId: mensaje.id } });
    assert.deepEqual([(await general()).paraMi, (await general()).mio.faltan], [1, ['r2']]);
    assert.equal((await general('ana@ejemplo.org')).mio?.faltan, undefined, 'Ana ya confirmó y no lo mandó');
    assert.equal((await reavisar('ana@ejemplo.org')).status, 403);
    const r = await reavisar();
    assert.equal(r.status, 200);
    const hecho = await r.json();
    assert.equal(hecho.mensaje.texto, 'Falta confirmar: @[Luis](persona:r2)');
    assert.equal(hecho.mensaje.respondeA.id, mensaje.id);
    assert.equal(hecho.original.recordatorio.reavisadoEn, '2026-12-23T15:00:00.000Z');
    assert.equal((await general()).paraMi, undefined, 'ya volvió a avisar hoy');
    assert.equal((await reavisar()).status, 400);
    const deLuis = await (await pedir(env, '/api/novedades', { correo: 'luis@ejemplo.org' })).json();
    assert.equal(deLuis.novedades.filter((n) => n.tipo === 'recordatorio').length, 2);
    const deAna = await (await pedir(env, '/api/novedades', { correo: 'ana@ejemplo.org' })).json();
    assert.equal(deAna.novedades.filter((n) => n.tipo === 'recordatorio').length, 1, 'a Ana no se le repite');
  } finally { Date.now = real; }
});

test('editar: solo el propio, por 15 minutos, y queda dicho', async () => {
  let t = Date.parse('2026-12-23T15:00:00Z');
  const chat = nucleoChat(sqlFalso(), { ahora: () => t, nuevoId: () => 'm1' });
  chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: 'El 15 aplica' });
  assert.equal(chat.editar({ id: 'm1', autorClave: 'p:b', texto: 'x' }).error, 'ajeno');
  const m = chat.editar({ id: 'm1', autorClave: 'p:a', texto: 'El código 15 aplica' }).mensaje;
  assert.equal(m.texto, 'El código 15 aplica');
  assert.ok(m.editadoEn);
  t += 16 * 60_000;
  assert.equal(chat.editar({ id: 'm1', autorClave: 'p:a', texto: 'y' }).error, 'tarde');

  const env = await preparar();
  const { mensaje } = await (await pedir(env, '/api/chat/mensajes', { metodo: 'POST', cuerpo: { canal: 'general', texto: 'Hola' }, correo: 'ana@ejemplo.org' })).json();
  const editar = (correo, texto) => pedir(env, '/api/chat/editar', { metodo: 'POST', cuerpo: { id: mensaje.id, texto }, correo });
  assert.equal((await editar('luis@ejemplo.org', 'x')).status, 403);
  assert.equal((await editar('ana@ejemplo.org', '/tarea x')).status, 400);
  assert.equal((await (await editar('ana@ejemplo.org', 'Hola a todos')).json()).mensaje.texto, 'Hola a todos');
});

test('lo dirigido a uno sigue contando hasta que se ve, aunque la conversación se haya abierto', () => {
  let t = Date.parse('2026-12-23T15:00:00Z');
  let n = 0;
  const chat = nucleoChat(sqlFalso(), { ahora: () => (t += 1000), nuevoId: () => `m${++n}` });
  const di = (texto, canal = 'p:x') => chat.publicar({ canal, autor: { clave: 'p:a', id: 'a' }, texto }).mensaje;
  const h = { lector: 'p:h', personaId: 'h' };
  const ver = (canal = 'p:x') => chat.resumen({ ...h, canales: [canal], dia: '2026-12-23' }).canales[canal];
  di('Hola');
  chat.leido({ ...h, canal: 'p:x', vistos: [] });
  const hasta = ver().leidoHasta;
  assert.equal(hasta, undefined, 'sin nada por leer no hace falta');
  const mio = di('@[Hugo](persona:h), ¿lo revisas?');
  const otro = di('Ya está la base');
  assert.ok(ver().leidoHasta < mio.en);
  assert.deepEqual(ver().porVer, [mio.id]);
  chat.leido({ ...h, canal: 'p:x', hasta: otro.en, vistos: [] });
  assert.deepEqual([ver().noLeidos, ver().paraMi, ver().porVer], [0, 1, [mio.id]]);
  // Lo que llega después de lo mostrado queda sin leer.
  const tarde = di('@[Hugo](persona:h), otra cosa');
  chat.leido({ ...h, canal: 'p:x', hasta: otro.en, vistos: [mio.id] });
  assert.deepEqual([ver().noLeidos, ver().porVer], [1, [tarde.id]]);
  chat.leido({ ...h, canal: 'p:x', hasta: tarde.en, vistos: [tarde.id] });
  assert.deepEqual([ver().noLeidos, ver().paraMi, ver().porVer], [0, undefined, undefined]);
  // Un directo se lee entero, y una app que no dice qué vio da todo por visto.
  di('¿Tienes un minuto?', 'd:a+h');
  chat.leido({ ...h, canal: 'd:a+h', vistos: [] });
  assert.equal(ver('d:a+h').paraMi, undefined);
  di('@[Hugo](persona:h), una más');
  chat.leido({ ...h, canal: 'p:x', vistos: [] });
  assert.equal(ver().paraMi, 1);
  chat.leido({ ...h, canal: 'p:x' });
  assert.equal(ver().paraMi, undefined);
});

// Avisos con la app cerrada (24 dic 2026, chat-ch17).
const EQUIPO_LUIS = 'https://fcm.googleapis.com/fcm/send/luis';
const EQUIPO_EVA = 'https://web.push.apple.com/eva';
const luis = { correo: 'luis@ejemplo.org', editor: false };
const eva = { correo: 'eva@ejemplo.org', editor: false };
const enLima = (texto) => Date.parse(`${texto}:00-05:00`);

async function conAvisos() {
  const env = await preparar();
  const chat = chatDO(env.CHAT);
  await chat.pedir({ op: 'guardarEquipo', direccion: EQUIPO_LUIS, lector: 'p:r2', usuario: luis, origen: 'https://arttracker.ejemplo.com' });
  await chat.pedir({ op: 'guardarEquipo', direccion: EQUIPO_EVA, lector: 'p:r3', usuario: eva, origen: 'https://arttracker.ejemplo.com' });
  const salidas = [];
  let estado = 201;
  const fetchImpl = async (url, opciones) => { salidas.push({ url, opciones }); return new Response(null, { status: estado }); };
  const escribir = async (canal, texto) => (await chat.pedir({ op: 'publicar', canal, texto, autor: { clave: 'p:r1', id: 'r1', nombre: null } })).mensaje;
  const avisar = (mensaje, cuando, d = datos(true)) => avisarDeMensaje(chat, d, mensaje, {
    fetchImpl, ahora: enLima(cuando),
    verDe: (e, canal) => (canal !== 'd:r1+r2' || e.lector === 'p:r2' ? { personaId: e.lector.slice(2), aCargo: [] } : null),
  });
  return { env, chat, salidas, escribir, avisar, fetchImpl, ponerEstado: (e) => { estado = e; } };
}

test('avisos: en horario salen al momento, solo a quien va dirigido, firmados y sin contenido', async () => {
  const { chat, salidas, escribir, avisar } = await conAvisos();
  await avisar(await escribir('general', 'Para nadie en especial'), '2026-12-22T10:00');
  assert.equal(salidas.length, 0);
  await avisar(await escribir('d:r1+r2', 'Un dato reservado'), '2026-12-22T10:00');
  assert.deepEqual(salidas.map((s) => s.url), [EQUIPO_LUIS]);
  const { opciones } = salidas[0];
  assert.equal(opciones.body, undefined);
  const [, token, publica] = opciones.headers.authorization.match(/^vapid t=(.+), k=(.+)$/);
  const [cabeza, cuerpo, firma] = token.split('.');
  assert.equal(JSON.parse(Buffer.from(cuerpo, 'base64url')).aud, 'https://fcm.googleapis.com');
  const llave = await crypto.subtle.importKey('raw', Buffer.from(publica, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.equal(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, llave, Buffer.from(firma, 'base64url'), Buffer.from(`${cabeza}.${cuerpo}`)), true);
  assert.equal((await llaveDeAvisos(chat)).publica, publica, 'la llave es siempre la misma');
});

test('avisos: desde las 6:30 p. m. esperan a las 7:00 del siguiente día de trabajo, uno por persona', async () => {
  const { env, chat, salidas, escribir, avisar, fetchImpl } = await conAvisos();
  await avisar(await escribir('d:r1+r2', 'Uno'), '2026-12-22T18:30');
  await avisar(await escribir('general', '@[Luis](persona:r2) dos'), '2026-12-22T23:10');
  assert.equal(salidas.length, 0);
  await avisosDeLaManana(env, datos(true), { fetchImpl, ahora: enLima('2026-12-23T06:59') });
  assert.equal(salidas.length, 0);
  await avisosDeLaManana(env, datos(true), { fetchImpl, ahora: enLima('2026-12-23T07:00') });
  assert.deepEqual(salidas.map((s) => s.url), [EQUIPO_LUIS]);
  await avisosDeLaManana(env, datos(true), { fetchImpl, ahora: enLima('2026-12-23T07:10') });
  assert.equal(salidas.length, 1, 'no se repite');
  // Lo leído durante la espera ya no avisa.
  const m = await escribir('general', '@[Eva](persona:r3) mira');
  await avisar(m, '2026-12-23T20:00');
  await chat.pedir({ op: 'leido', lector: 'p:r3', canal: 'general', hasta: m.en, vistos: [m.id] });
  await avisosDeLaManana(env, datos(true), { fetchImpl, ahora: enLima('2027-01-04T07:00') });
  assert.equal(salidas.length, 1);
});

test('avisos: un dispositivo que ya no existe se borra', async () => {
  const { chat, escribir, avisar, ponerEstado } = await conAvisos();
  ponerEstado(410);
  await avisar(await escribir('d:r1+r2', 'Hola'), '2026-12-22T10:00');
  assert.deepEqual((await chat.pedir({ op: 'equiposDeAvisos' })).equipos.map((e) => e.direccion), [EQUIPO_EVA]);
});

test('avisos: una falla pasajera se intenta de nuevo; fuera de horario siguen esperando', async () => {
  const { env, salidas, escribir, avisar, fetchImpl, ponerEstado } = await conAvisos();
  const manana = (cuando, d = datos(true)) => avisosDeLaManana(env, d, { fetchImpl, ahora: enLima(cuando) });
  await avisar(await escribir('d:r1+r2', 'Hola'), '2026-12-21T20:00');
  await manana('2026-12-22T18:40');
  assert.equal(salidas.length, 0, 'de noche no sale');
  const conFeriado = { ...datos(true), feriados: [{ fecha: '2026-12-23', nombre: 'Día no laborable' }] };
  await manana('2026-12-23T09:00', conFeriado);
  assert.equal(salidas.length, 0, 'en un feriado agregado después, tampoco');
  ponerEstado(503);
  await manana('2026-12-28T07:00');
  await manana('2026-12-28T07:05');
  assert.equal(salidas.length, 1);
  ponerEstado(201);
  await manana('2026-12-28T07:10');
  await manana('2026-12-28T07:20');
  assert.equal(salidas.length, 2);
});

test('avisos: solo direcciones de los navegadores; el dispositivo pasa a quien entra después', async () => {
  assert.equal(direccionValida('https://ejemplo.com/fcm.googleapis.com'), null);
  assert.equal(direccionValida('http://fcm.googleapis.com/x'), null);
  assert.equal(direccionValida('https://fcm.googleapis.com.ejemplo.com/x'), null);
  const env = await preparar();
  const mala = await pedir(env, '/api/chat/avisos', { correo: luis.correo, metodo: 'POST', cuerpo: { direccion: 'https://interno.ejemplo.com/x' } });
  assert.equal(mala.status, 400);
  for (const { correo } of [luis, eva]) {
    assert.equal((await pedir(env, '/api/chat/avisos', { correo, metodo: 'POST', cuerpo: { direccion: EQUIPO_LUIS } })).status, 200);
  }
  const { equipos } = await chatDO(env.CHAT).pedir({ op: 'equiposDeAvisos' });
  assert.deepEqual(equipos.map((e) => e.lector), ['p:r3']);
  assert.equal((await (await pedir(env, '/api/chat/avisos', { correo: luis.correo })).json()).clave.length, 87);
});

test('avisos: un directo dice quién escribe y no qué; un proyecto sí muestra el mensaje', async () => {
  const env = await preparar();
  const chat = chatDO(env.CHAT);
  const aviso = async () => (await (await pedir(env, '/api/chat/aviso', { correo: luis.correo })).json()).aviso;
  assert.equal(await aviso(), null);
  const autor = { clave: 'p:r1', id: 'r1', nombre: null };
  await chat.pedir({ op: 'publicar', canal: 'p:p1', texto: '@[Luis](persona:r2) revisa la base', autor });
  const deProyecto = await aviso();
  assert.deepEqual([deProyecto.titulo, deProyecto.cuerpo, deProyecto.cuenta], ['Estudio Alfa', 'Ana: Revisa la base', 1]);
  await new Promise((listo) => { setTimeout(listo, 5); });
  await chat.pedir({ op: 'publicar', canal: 'd:r1+r2', texto: 'Un dato reservado', autor });
  const directo = await aviso();
  assert.equal(directo.titulo, 'Ana');
  assert.equal(directo.cuerpo, 'Mensaje nuevo\nY otra conversación');
  assert.equal(directo.ruta, '/equipo/chat?canal=d%3Ar1%2Br2');
});

test('un mensaje escrito sin conexión no da por leído lo que llegó mientras tanto', () => {
  let t = 1_000_000; let n = 0;
  const chat = nucleoChat(sqlFalso(), { ahora: () => (t += 1000), nuevoId: () => `x${++n}` });
  chat.publicar({ canal: 'general', autor: { clave: 'p:b', id: 'b' }, texto: 'llegó mientras no había conexión' });
  chat.publicar({ canal: 'general', autor: { clave: 'p:a', id: 'a' }, texto: 'escrito antes, sale ahora' });
  const sinLeer = () => chat.resumen({ lector: 'p:a', canales: ['general'], personaId: 'a' }).canales.general.noLeidos;
  assert.equal(sinLeer(), 1);
  chat.leido({ lector: 'p:a', canal: 'general', personaId: 'a' });
  assert.equal(sinLeer(), 0);
});

test('buscar en los mensajes: sin tildes, sin lo borrado y solo en los canales que se piden', () => {
  let t = 1_000;
  let n = 0;
  const chat = nucleoChat(sqlFalso(), { ahora: () => (t += 1000), nuevoId: () => `m${++n}` });
  const directo = canalDirecto(['a', 'b']);
  const di = (canal, texto, mas = {}) => chat.publicar({ canal, autor: { clave: 'p:a', id: 'a' }, texto, ...mas }).mensaje.id;
  const viejo = di('general', 'La codificación quedó lista');
  const enProyecto = di('p:x', 'Falta la CODIFICACION de abiertas');
  const privado = di(directo, 'Codificación, entre nosotros');
  di('general', 'Ana agregó un avance: codificación', { aviso: true });
  const borrado = di('general', 'Codificación repetida');
  chat.borrar({ id: borrado, autorClave: 'p:a' });
  const ids = (canales, consulta) => chat.buscar({ canales, consulta }).mensajes.map((m) => m.id);
  assert.deepEqual(ids(['general', 'p:x'], 'codificacion'), [enProyecto, viejo], 'lo más reciente primero');
  assert.deepEqual(ids(['general', 'p:x', directo], 'codificacion'), [privado, enProyecto, viejo]);
  assert.deepEqual(ids(['general', 'p:x'], 'abiertas falta'), [enProyecto]);
  assert.deepEqual(ids(['general'], 'co'), []);
  assert.deepEqual(ids([], 'codificacion'), []);
});

test('buscar llega a los mensajes antiguos, más allá de una vuelta', () => {
  let n = 0;
  // Todos a la misma hora: el corte entre vueltas no se salta ninguno.
  const chat = nucleoChat(sqlFalso(), { ahora: () => 5_000, nuevoId: () => `m${String(++n).padStart(5, '0')}` });
  const autor = { clave: 'p:a', id: 'a' };
  chat.publicar({ canal: 'general', autor, texto: 'La autorización del cliente' });
  for (let i = 0; i < 1100; i += 1) chat.publicar({ canal: 'general', autor, texto: `Avance ${i}` });
  assert.deepEqual(chat.buscar({ canales: ['general'], consulta: 'autorizacion' }).mensajes.map((m) => m.id), ['m00001']);
});

test('una entrega: cada paso del día reúne los anteriores y la conversación muestra el último', async () => {
  const { sinPasosReunidos } = await import('../../../app/src/lib/chat-entregas.js');
  let t = Date.parse('2026-12-21T20:00:00Z');
  let n = 0;
  const chat = nucleoChat(sqlFalso(), { ahora: () => (t += 60000), nuevoId: () => `m${++n}` });
  const paso = (cual, extra = {}, canal = 'p:x') => chat.publicar({ canal, autor: { clave: 'p:a', id: 'a' }, texto: 'Un aviso', aviso: true, entrega: { id: 'x/e1', nombre: 'Informe', paso: cual, version: 1, ...extra } });
  paso('enviada'); paso('revision'); paso('revision', {}, 'general'); paso('visto_bueno', { id: 'x/e2' });
  paso('observaciones', { plazo: '2026-12-28' });
  const vistos = sinPasosReunidos(chat.listar({ canal: 'p:x' }).mensajes);
  assert.deepEqual(vistos.map((m) => m.entrega.id), ['x/e2', 'x/e1']);
  assert.deepEqual(vistos[1].entrega.pasos.map((p) => p.paso), ['enviada', 'revision', 'observaciones']);
  assert.equal(chat.listar({ canal: 'general' }).mensajes[0].entrega.pasos.length, 1);
  t += 86400000;
  assert.equal(paso('enviada', { version: 2 }).mensaje.entrega.pasos.length, 1, 'otro día, otra línea');
  assert.equal(paso('inventado').mensaje.entrega, undefined);
  assert.equal(chat.publicar({ canal: 'p:x', autor: { clave: 'p:a', id: 'a' }, texto: 'Hola', entrega: { id: 'x/e1', nombre: 'I', paso: 'enviada' } }).mensaje.entrega, undefined, 'solo la escribe la app');
});

test('nombrar con @ avisa en Novedades, sin correo, y no queda pendiente si ya se leyó', async () => {
  const env = await preparar();
  const ana = 'ana@ejemplo.org';
  const luisa = 'luis@ejemplo.org';
  const nov = async (correo) => (await (await pedir(env, '/api/novedades', { correo })).json());
  const mandar = async (canal, texto) => (await (await pedir(env, '/api/chat/mensajes', { correo: ana, metodo: 'POST', cuerpo: { canal, texto } })).json()).mensaje;
  await mandar('p:p1', 'Luis, ¿lo ves?');
  await mandar('d:r1+r2', '@[Luis](persona:r2) hola');
  assert.equal((await nov(luisa)).novedades.length, 0, 'ni un nombre a mano ni un directo de dos');
  const m = await mandar('p:p1', '@[Luis](persona:r2) ¿revisas los códigos? @[Ana](persona:r1)');
  let r = await nov(luisa);
  assert.equal(r.noLeidas, 1);
  assert.equal(r.novedades[0].texto, 'Ana te nombró');
  assert.equal(r.novedades[0].proyecto, 'Estudio Alfa');
  assert.match(r.novedades[0].detalle, /^¿Revisas los códigos\?/);
  assert.ok(r.novedades[0].ruta.endsWith(`&mensaje=${m.id}`));
  assert.equal((await nov(ana)).novedades.length, 0, 'no a quien escribe');
  await pedir(env, '/api/chat/leido', { correo: luisa, metodo: 'POST', cuerpo: { canal: 'p:p1', hasta: m.en, vistos: [] } });
  assert.equal((await nov(luisa)).noLeidas, 1, 'abrir la conversación sin llegar al mensaje no basta');
  await pedir(env, '/api/chat/leido', { correo: luisa, metodo: 'POST', cuerpo: { canal: 'p:p1', hasta: m.en, vistos: [m.id] } });
  r = await nov(luisa);
  assert.equal(r.noLeidas, 0);
  assert.equal(r.novedades[0].leida, true);
  await pedir(env, '/api/chat/borrar', { correo: ana, metodo: 'POST', cuerpo: { id: m.id } });
  assert.equal((await nov(luisa)).novedades.length, 0, 'un mensaje borrado no deja aviso');
});

test('pregunta sin respuesta: solo la ve quien preguntó, hasta que contestan o la quita', () => {
  let t = Date.parse('2026-12-21T15:00:00Z');
  let n = 0;
  const chat = nucleoChat(sqlFalso(), { ahora: () => t, nuevoId: () => `m${++n}` });
  const di = (id, texto, canal = 'p:x') => { t += 1000; return chat.publicar({ canal, autor: { clave: `p:${id}`, id }, texto }).mensaje; };
  const de = (id, canal = 'p:x') => chat.resumen({ lector: `p:${id}`, canales: ['p:x', 'd:a+b'], activos: ['a', 'b', 'c'] }).canales[canal].sinRespuesta ?? null;
  const uno = di('a', '@[Bruno](persona:b) ¿van juntos?');
  di('c', 'Creo que sí');
  di('a', '¿Lo viste?', 'd:a+b');
  assert.equal(de('a'), null, 'aún no pasa un día hábil');
  t += 86400000;
  assert.deepEqual([de('a').id, de('a').de], [uno.id, ['b']]);
  assert.deepEqual(de('a', 'd:a+b').de, ['b']);
  assert.equal(de('b'), null);
  assert.equal(chat.quitarPregunta({ id: uno.id, lector: 'p:b' }).error, 'no_encontrado');
  chat.reaccionar({ id: uno.id, clave: 'p:b', emoji: '👍' });
  assert.equal(de('a'), null, 'una reacción es respuesta');
  chat.reaccionar({ id: uno.id, clave: 'p:b', emoji: '👍' });
  assert.ok(de('a'));
  chat.quitarPregunta({ id: uno.id, lector: 'p:a' });
  assert.equal(de('a'), null);
  di('b', 'Sí', 'd:a+b');
  assert.equal(de('a', 'd:a+b'), null, 'escribió después ahí');
});
