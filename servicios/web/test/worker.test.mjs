import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { _olvidarLlaves, verificarJwt } from '../src/acceso.js';
import { CLAVE_DATOS, horaLima } from '../src/datos.js';
import { r2Falso } from './r2-falso.mjs';
import { carteraFicticia } from '../../../app/src/lib/fixtures/cartera-ficticia.js';
import { migrarDatos } from '../../../app/src/lib/domain.js';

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
const fetchLlaves = async (url) => {
  assert.equal(url, `https://${EQUIPO}.cloudflareaccess.com/cdn-cgi/access/certs`);
  return new Response(JSON.stringify({ keys: [jwkPublica] }));
};

async function firmar(carga, { kid = 'k1', llave = privateKey } = {}) {
  const cabecera = b64url(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' }));
  const cuerpo = b64url(JSON.stringify(carga));
  const firma = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', llave, new TextEncoder().encode(`${cabecera}.${cuerpo}`));
  return `${cabecera}.${cuerpo}.${b64url(new Uint8Array(firma))}`;
}
const cargaValida = (email) => ({
  aud: [AUD], email, iss: `https://${EQUIPO}.cloudflareaccess.com`, exp: Math.floor(Date.now() / 1000) + 600,
});

const entorno = () => ({
  ACCESS_EQUIPO: EQUIPO, ACCESS_AUD: AUD, EDITORES: `${EDITOR}, otra@ejemplo.com`, DATOS: r2Falso(),
  ASSETS: { fetch: async () => new Response('<!doctype html>app') },
});
const worker = crearWorker({ fetchImpl: fetchLlaves });

// La app manda su versión en cada escritura; version: null simula una copia sin ella.
async function pedir(env, ruta, { correo = EDITOR, metodo = 'GET', cuerpo, cabeceras = {}, version = VERSION_SERVIDA } = {}) {
  const headers = new Headers(cabeceras);
  if (version && !headers.has('x-arttracker-version')) headers.set('x-arttracker-version', version);
  if (correo) headers.set('cf-access-jwt-assertion', await firmar(cargaValida(correo)));
  if (cuerpo !== undefined) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(`https://arttracker.ejemplo.com${ruta}`, {
    method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  }), env);
}

const datosMinimos = (nombre = 'Estudio Alfa') => ({ version: 8, proyectos: [{ id: 'p1', nombre }], ajustes: {
  calendarioExternoUrl: 'https://calendar.google.com/calendar/ical/privado/basic.ics',
  reporteEquipo: { activo: true, enlaces: { r1: 'a'.repeat(32) }, equipo: 'b'.repeat(32) },
} });

test.beforeEach(() => _olvidarLlaves());

test('sin login de Access no se llega a la API', async () => {
  const env = entorno();
  const sin = await pedir(env, '/api/yo', { correo: null });
  assert.equal(sin.status, 401);
  const vencido = await worker.fetch(new Request('https://arttracker.ejemplo.com/api/yo', {
    headers: { 'cf-access-jwt-assertion': await firmar({ ...cargaValida(EDITOR), exp: 10 }) },
  }), env);
  assert.equal(vencido.status, 401);
});

test('un JWT con otra audiencia, otro emisor o firmado con otra llave no vale', async () => {
  const otra = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true, ['sign', 'verify'],
  );
  const opciones = { equipo: EQUIPO, aud: AUD, fetchImpl: fetchLlaves };
  assert.equal(await verificarJwt(await firmar({ ...cargaValida(EDITOR), aud: ['otra'] }), opciones), null);
  assert.equal(await verificarJwt(await firmar({ ...cargaValida(EDITOR), iss: 'https://otro.cloudflareaccess.com' }), opciones), null);
  assert.equal(await verificarJwt(await firmar(cargaValida(EDITOR), { llave: otra.privateKey }), opciones), null);
  assert.equal(await verificarJwt('no.es.jwt', opciones), null);
  assert.equal((await verificarJwt(await firmar(cargaValida(EDITOR)), opciones)).email, EDITOR);
});

test('la app estática se sirve sin pasar por la API', async () => {
  const respuesta = await pedir(entorno(), '/', { correo: null });
  assert.equal(await respuesta.text(), '<!doctype html>app');
});

test('yo dice si el correo edita o solo consulta', async () => {
  const env = entorno();
  assert.deepEqual(await (await pedir(env, '/api/yo')).json(), { ok: true, correo: EDITOR, editor: true, rol: 'coordinacion' });
  assert.equal((await (await pedir(env, '/api/yo', { correo: LECTOR })).json()).editor, false);
});

test('crear, leer y guardar con etag; un etag viejo da 412 y no pisa nada', async () => {
  const env = entorno();
  assert.equal((await pedir(env, '/api/datos')).status, 404);
  const creado = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*' } });
  assert.equal(creado.status, 200);
  const etag1 = creado.headers.get('etag');
  assert.ok(etag1);

  const otraVezCrear = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos('X'), cabeceras: { 'if-none-match': '*' } });
  assert.equal(otraVezCrear.status, 412);

  const leido = await pedir(env, '/api/datos');
  assert.equal(leido.headers.get('etag'), etag1);
  assert.equal((await leido.json()).proyectos[0].nombre, 'Estudio Alfa');

  const guardado = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos('Beta'), cabeceras: { 'if-match': etag1 } });
  assert.equal(guardado.status, 200);
  const viejo = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos('Gamma'), cabeceras: { 'if-match': etag1 } });
  assert.equal(viejo.status, 412);
  assert.equal(JSON.parse(await (await env.DATOS.get(CLAVE_DATOS)).text()).proyectos[0].nombre, 'Beta');

  const sinEtag = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos('Delta') });
  assert.equal(sinEtag.status, 428);
});

test('guardar rechaza lo que no es un archivo de ArtTracker', async () => {
  const env = entorno();
  const malo = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: { hola: 1 }, cabeceras: { 'if-none-match': '*' } });
  assert.equal(malo.status, 400);
});

test('un lector no puede leer los datos completos ni guardar', async () => {
  const env = entorno();
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*' } });
  assert.equal((await pedir(env, '/api/datos', { correo: LECTOR })).status, 403);
  assert.equal((await pedir(env, '/api/datos', { correo: LECTOR, metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*' } })).status, 403);
  assert.equal((await pedir(env, '/api/exportar', { correo: LECTOR })).status, 403);
  assert.equal((await pedir(env, '/api/respaldos', { correo: LECTOR })).status, 403);
});

test('la consulta del lector va recortada y sin secretos', async () => {
  const env = entorno();
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*' } });
  const consulta = await (await pedir(env, '/api/consulta', { correo: LECTOR })).json();
  assert.equal(consulta.datos.proyectos[0].nombre, 'Estudio Alfa');
  const texto = JSON.stringify(consulta);
  assert.equal(texto.includes('calendar.google.com'), false);
  assert.equal(texto.includes('a'.repeat(32)), false);
  assert.equal('ajustes' in consulta.datos, false);
});

test('exportar descarga los datos sin secretos', async () => {
  const env = entorno();
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*' } });
  const respuesta = await pedir(env, '/api/exportar');
  assert.match(respuesta.headers.get('content-disposition'), /attachment; filename="arttracker-export-\d{4}-\d{2}-\d{2}\.json"/);
  const texto = await respuesta.text();
  assert.equal(texto.includes('calendar.google.com'), false);
  assert.equal(texto.includes('b'.repeat(32)), false);
  assert.equal(JSON.parse(texto).ajustes.reporteEquipo.activo, true);
});

test('el primer guardado de cada hora deja un respaldo del estado anterior', async () => {
  const env = entorno();
  const creado = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos('Uno'), cabeceras: { 'if-none-match': '*' } });
  const segundo = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos('Dos'), cabeceras: { 'if-match': creado.headers.get('etag') } });
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos('Tres'), cabeceras: { 'if-match': segundo.headers.get('etag') } });
  const { respaldos } = await (await pedir(env, '/api/respaldos')).json();
  assert.equal(respaldos.length, 1);
  assert.equal(respaldos[0].id, horaLima());
  const respaldo = await (await pedir(env, `/api/respaldos/${respaldos[0].id}`)).json();
  assert.equal(respaldo.proyectos[0].nombre, 'Uno');
  assert.equal((await pedir(env, '/api/respaldos/../datos/arttracker-data')).status, 404);
});

test('las escrituras desde otro sitio se rechazan aunque traigan la cookie de Access', async () => {
  const env = entorno();
  const ajeno = await pedir(env, '/api/datos', {
    metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*', 'sec-fetch-site': 'cross-site' },
  });
  assert.equal(ajeno.status, 403);
});

test('la API abierta y el MCP exigen una clave de API, no el login de Access', async () => {
  const env = entorno();
  assert.equal((await pedir(env, '/api/v1/proyectos')).status, 401);
  assert.equal((await pedir(env, '/api/v1/proyectos', { correo: null })).status, 401);
  assert.equal((await pedir(env, '/mcp', { correo: null, metodo: 'POST', cuerpo: {} })).status, 401);
  // El contrato es público y no revela datos.
  assert.equal((await pedir(env, '/api/v1/openapi.json', { correo: null })).status, 200);
});

async function conClave(env, alcance) {
  const creada = await pedir(env, '/api/claves', { metodo: 'POST', cuerpo: { nombre: 'Agente de prueba', alcance } });
  assert.equal(creada.status, 201);
  return creada.json();
}
const conAgente = (env, ruta, clave, { metodo = 'GET', cuerpo } = {}) => worker.fetch(new Request(`https://arttracker.ejemplo.com${ruta}`, {
  method: metodo,
  headers: { authorization: `Bearer ${clave}`, ...(cuerpo ? { 'content-type': 'application/json' } : {}) },
  body: cuerpo ? JSON.stringify(cuerpo) : undefined,
}), env);

test('una clave de editor lee, registra una nota con etag y deja la bitácora de operaciones', async () => {
  const env = entorno();
  const datos = { ...migrarDatos(carteraFicticia()), ajustes: datosMinimos().ajustes };
  const proyectoId = datos.proyectos[0].id;
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos, cabeceras: { 'if-none-match': '*' } });
  const { clave, datos: publica } = await conClave(env, ['leer', 'escribir']);
  assert.match(clave, /^at_/);
  assert.equal('hash' in publica, false);

  const proyectos = await conAgente(env, '/api/v1/proyectos', clave);
  assert.equal(proyectos.status, 200);
  assert.match(JSON.stringify(await proyectos.json()), /Estudio Alfa/);

  const nota = await conAgente(env, '/api/v1/operaciones/nota.registrar', clave, {
    metodo: 'POST', cuerpo: { args: { proyectoId, texto: 'Nota desde un agente', tipo: 'avance', autorId: datos.responsables[0].id } },
  });
  assert.equal(nota.status, 200, JSON.stringify(await nota.clone().json()));
  const guardado = JSON.parse(await (await env.DATOS.get(CLAVE_DATOS)).text());
  assert.ok(guardado.bitacora.some((e) => e.texto === 'Nota desde un agente'));
  // Los secretos del dueño siguen en el JSON del servidor (no se pierden al escribir).
  assert.equal(guardado.ajustes.calendarioExternoUrl, datosMinimos().ajustes.calendarioExternoUrl);
  assert.equal([...env.DATOS.objetos.keys()].filter((k) => k.startsWith('operaciones/')).length, 0, 'ya no se escribe lo viejo');
  const { actividad } = await (await pedir(env, '/api/actividad')).json();
  const deLaApi = actividad.filter((e) => e.canal === 'api');
  assert.equal(deLaApi.length, 1);
  assert.equal(deLaApi[0].accion, 'nota.registrar');
  assert.equal(deLaApi[0].quien.nombre, 'Agente de prueba');
  assert.equal(deLaApi[0].objetivo.tipo, 'bitacora');
});

test('una clave de solo lectura no escribe y una revocada deja de servir', async () => {
  const env = entorno();
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*' } });
  const { clave, datos: { id } } = await conClave(env, ['leer']);
  const nota = await conAgente(env, '/api/v1/operaciones/nota.registrar', clave, {
    metodo: 'POST', cuerpo: { args: { proyectoId: 'p1', texto: 'No debería guardarse' } },
  });
  assert.equal(nota.status, 403);
  assert.equal((await conAgente(env, '/api/v1/proyectos', clave)).status, 200);
  const revocada = await pedir(env, `/api/claves/${id}/revocar`, { metodo: 'POST', cuerpo: {} });
  assert.equal(revocada.status, 200);
  assert.equal((await conAgente(env, '/api/v1/proyectos', clave)).status, 401);
  const { claves } = await (await pedir(env, '/api/claves')).json();
  assert.equal(claves[0].revocada, true);
  assert.ok(claves.every((c) => !('hash' in c)));
});

test('una clave «proponer» solo deja propuestas en la bandeja (API y MCP) y se revoca', async () => {
  const env = entorno();
  const datos = { ...migrarDatos(carteraFicticia()), ajustes: datosMinimos().ajustes };
  const proyectoId = datos.proyectos[0].id;
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos, cabeceras: { 'if-none-match': '*' } });
  const { clave, datos: { id, alcance } } = await conClave(env, ['leer', 'proponer']);
  assert.deepEqual(alcance, ['leer', 'proponer']);
  assert.equal((await conAgente(env, '/api/v1/proyectos', clave)).status, 200, 'lee');

  const propuesta = { origen: 'correo', tipo: 'nuevo_proyecto', resumen: 'Posible estudio nuevo de Cliente Alfa', evidencia: { asunto: 'Cotización', fecha: '2026-12-11' } };
  const creada = await conAgente(env, '/api/v1/operaciones/propuestas.crear', clave, { metodo: 'POST', cuerpo: { args: propuesta } });
  assert.equal(creada.status, 200, await creada.clone().text());
  const nota = await conAgente(env, '/api/v1/operaciones/nota.registrar', clave, {
    metodo: 'POST', cuerpo: { args: { proyectoId, texto: 'No debería guardarse', autorId: datos.responsables[0].id } },
  });
  assert.equal(nota.status, 403, 'no cambia nada fuera de la bandeja');
  assert.match((await nota.json()).errores.join(' '), /propuestas/);
  const lote = await conAgente(env, '/api/v1/lote', clave, { metodo: 'POST', cuerpo: { operaciones: [
    { op: 'propuestas.crear', args: propuesta },
    { op: 'nota.registrar', args: { proyectoId, texto: 'Colada en un lote', autorId: datos.responsables[0].id } },
  ] } });
  assert.equal(lote.status, 403, 'un lote con algo más que propuestas se rechaza entero');
  const soloPropuestas = await conAgente(env, '/api/v1/lote', clave, { metodo: 'POST', cuerpo: { operaciones: [{ op: 'propuestas.crear', args: propuesta }] } });
  assert.equal(soloPropuestas.status, 200);

  const mcp = (name, args) => worker.fetch(new Request('https://arttracker.ejemplo.com/mcp', {
    method: 'POST',
    headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  }), env).then((r) => r.json());
  const porMcp = await mcp('propuestas_crear', propuesta);
  assert.notEqual(porMcp.result?.isError, true, JSON.stringify(porMcp));
  const notaMcp = await mcp('nota_registrar', { proyectoId, texto: 'Tampoco por MCP', autorId: datos.responsables[0].id });
  assert.equal(notaMcp.result?.isError, true);

  const guardado = JSON.parse(await (await env.DATOS.get(CLAVE_DATOS)).text());
  assert.equal(guardado.propuestas.length, 3);
  assert.ok(!guardado.bitacora.some((e) => /No debería|Colada|Tampoco/.test(e.texto)));

  await pedir(env, `/api/claves/${id}/revocar`, { metodo: 'POST', cuerpo: {} });
  assert.equal((await conAgente(env, '/api/v1/operaciones/propuestas.crear', clave, { metodo: 'POST', cuerpo: { args: propuesta } })).status, 401);
});

test('un alcance desconocido queda en solo lectura', async () => {
  const env = entorno();
  const { datos: { alcance } } = await conClave(env, ['leer', 'proponer', 'escribir']);
  assert.deepEqual(alcance, ['leer']);
});

test('solo un editor maneja claves, y nunca desde otro sitio', async () => {
  const env = entorno();
  assert.equal((await pedir(env, '/api/claves', { correo: LECTOR })).status, 403);
  const ajeno = await pedir(env, '/api/claves', { metodo: 'POST', cuerpo: { nombre: 'x' }, cabeceras: { 'sec-fetch-site': 'cross-site' } });
  assert.equal(ajeno.status, 403);
  assert.equal((await pedir(env, '/api/claves', { metodo: 'POST', cuerpo: { nombre: '' } })).status, 400);
});

test('el MCP responde initialize con una clave válida', async () => {
  const env = entorno();
  const { clave } = await conClave(env, ['leer']);
  const respuesta = await worker.fetch(new Request('https://arttracker.ejemplo.com/mcp', {
    method: 'POST',
    headers: { authorization: `Bearer ${clave}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'prueba', version: '1' } } }),
  }), env);
  assert.equal(respuesta.status, 200, await respuesta.clone().text());
  assert.match(await respuesta.text(), /serverInfo/);
});

test('modo local solo funciona en http://localhost', async () => {
  const env = { ...entorno(), ACCESS_EQUIPO: '', ACCESO_LOCAL: 'solo-localhost' };
  const local = await worker.fetch(new Request('http://localhost:8787/api/yo'), env);
  assert.equal((await local.json()).editor, true);
  const publico = await worker.fetch(new Request('https://arttracker.ejemplo.com/api/yo'), env);
  assert.equal(publico.status, 401);
});

test('un guardado con etag viejo no reemplaza el respaldo de la hora', async () => {
  const { escribir } = await import('../src/datos.js');
  const bucket = r2Falso();
  const creado = await escribir(bucket, JSON.stringify(datosMinimos('Original')), { crear: true });
  const ganador = await escribir(bucket, JSON.stringify(datosMinimos('Ganador')), { etag: creado.etag });
  assert.equal(ganador.ok, true);
  // Respaldo de la hora = Original. Lo borramos para simular que el perdedor
  // pasa el head antes de que exista y llega tarde con el etag viejo.
  const claveRespaldo = [...bucket.objetos.keys()].find((k) => k.startsWith('respaldos/'));
  assert.equal(JSON.parse(bucket.objetos.get(claveRespaldo).texto).proyectos[0].nombre, 'Original');
  bucket.objetos.delete(claveRespaldo);
  const perdedor = await escribir(bucket, JSON.stringify(datosMinimos('Perdedor')), { etag: creado.etag });
  assert.equal(perdedor.estado, 412);
  assert.equal(bucket.objetos.has(claveRespaldo), false, 'el perdedor no respalda un estado que no iba a reemplazar');
});

test('el respaldo de la hora se crea solo si no existe', async () => {
  const { escribir } = await import('../src/datos.js');
  const bucket = r2Falso();
  const putOriginal = bucket.put.bind(bucket);
  const creado = await escribir(bucket, JSON.stringify(datosMinimos('Uno')), { crear: true });
  // Otro guardado crea el respaldo justo entre el head y el put de este.
  bucket.head = async () => null;
  bucket.put = async (clave, texto, opciones) => {
    if (clave.startsWith('respaldos/') && !bucket.objetos.has(clave)) await putOriginal(clave, 'respaldo de otro', {});
    return putOriginal(clave, texto, opciones);
  };
  await escribir(bucket, JSON.stringify(datosMinimos('Dos')), { etag: creado.etag });
  const claveRespaldo = [...bucket.objetos.keys()].find((k) => k.startsWith('respaldos/'));
  assert.equal(bucket.objetos.get(claveRespaldo).texto, 'respaldo de otro');
});

test('sin datos subidos, la API no escribe (409) y la primera subida de la app sigue funcionando', async () => {
  const env = entorno();
  const { clave } = await conClave(env, ['leer', 'escribir']);
  const nota = await conAgente(env, '/api/v1/operaciones/nota.registrar', clave, {
    metodo: 'POST', cuerpo: { args: { proyectoId: 'p1', texto: 'Antes de tiempo' } },
  });
  assert.ok(nota.status >= 400, String(nota.status));
  assert.equal(await env.DATOS.get(CLAVE_DATOS), null, 'no se creó un documento');
  const { almacenR2 } = await import('../src/modulos.js');
  const almacen = almacenR2(env.DATOS);
  const { datos, version } = await almacen.leer();
  assert.equal(version, null);
  await assert.rejects(almacen.escribir({ datos, versionAnterior: version }), (e) => e.codigo === 'conflicto');
  assert.equal(await env.DATOS.get(CLAVE_DATOS), null);
  const subida = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*' } });
  assert.equal(subida.status, 200);
});

test('el reporte del equipo pasa por el Worker con su clave, nunca la del navegador', async () => {
  const pedidos = [];
  const REPORTE = { fetch: async (req) => {
    pedidos.push({ url: req.url, metodo: req.method, auth: req.headers.get('authorization'), cuerpo: req.method === 'PUT' ? await req.json() : null });
    if (req.url.endsWith('/api/dueno/estado')) return new Response('{"ok":true,"avisoTelefono":true}');
    return new Response('{"ok":true,"reportes":[]}');
  } };
  const env = { ...entorno(), REPORTE, REPORTE_URL: 'https://reporte.ejemplo.com', REPORTE_CLAVE: 'clave-del-dueno-larga-123' };
  const estado = await (await pedir(env, '/api/reporte/estado')).json();
  assert.equal(estado.configurado, true);
  assert.equal(JSON.stringify(estado).includes('clave-del-dueno'), false);
  const publicado = await pedir(env, '/api/reporte/hojas', { metodo: 'PUT', cuerpo: { hojas: Array(20).fill({ fecha: '2026-12-11' }), quitar: ['2026-12-01', 'no-es-fecha'] } });
  assert.equal(publicado.status, 200);
  const put = pedidos.find((p) => p.metodo === 'PUT');
  assert.equal(put.auth, 'Bearer clave-del-dueno-larga-123');
  assert.equal(put.cuerpo.hojas.length, 14);
  assert.deepEqual(put.cuerpo.quitar, ['2026-12-01']);
  await pedir(env, '/api/reporte/reportes?desde=2026-12-01');
  assert.ok(pedidos.some((p) => p.url === 'https://reporte.ejemplo.com/api/dueno/reportes?desde=2026-12-01'));
  assert.equal((await pedir(env, '/api/reporte/estado', { correo: LECTOR })).status, 403);
  const ajeno = await pedir(env, '/api/reporte/hojas', { metodo: 'PUT', cuerpo: {}, cabeceras: { 'sec-fetch-site': 'cross-site' } });
  assert.equal(ajeno.status, 403);
});

test('sin configurar, el reporte responde que falta configurarlo en el servidor', async () => {
  const env = entorno();
  assert.deepEqual(await (await pedir(env, '/api/reporte/estado')).json(), { ok: true, configurado: false, url: '' });
  const leer = await (await pedir(env, '/api/reporte/reportes')).json();
  assert.equal(leer.ok, false);
  assert.match(leer.error, /REPORTE_URL/);
});

test('versión mínima: una escritura sin versión o con una menor responde 426 y no guarda', async () => {
  const env = { ...entorno(), VERSION_MINIMA: '1.9.0' };
  const sin = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*' }, version: null });
  assert.equal(sin.status, 426);
  assert.deepEqual(
    (({ ok, codigo, error: mensaje }) => ({ ok, codigo, mensaje }))(await sin.json()),
    { ok: false, codigo: 'version_vieja', mensaje: 'Hay una versión nueva de ArtTracker. Recarga para seguir guardando.' },
  );
  const menor = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*' }, version: '1.8.9' });
  assert.equal(menor.status, 426);
  const invalida = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*' }, version: 'nueva' });
  assert.equal(invalida.status, 426);
  assert.equal(await env.DATOS.get(CLAVE_DATOS), null, 'nada se guardó');

  // 1.10.0 es mayor que 1.9.0 aunque como texto sea menor.
  const mayor = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*' }, version: '1.10.0' });
  assert.equal(mayor.status, 200);
  const igual = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos('Beta'), cabeceras: { 'if-match': mayor.headers.get('etag') }, version: '1.9.0' });
  assert.equal(igual.status, 200);
  assert.equal(JSON.parse(await (await env.DATOS.get(CLAVE_DATOS)).text()).proyectos[0].nombre, 'Beta');

  // Las lecturas no se bloquean aunque no traigan versión.
  assert.equal((await pedir(env, '/api/datos', { version: null })).status, 200);
  assert.equal((await pedir(env, '/api/consulta', { version: null })).status, 200);
  assert.equal((await pedir(env, '/api/yo', { version: null })).status, 200);
});

test('versión mínima: POST /api/operaciones también exige la versión', async () => {
  const env = { ...entorno(), VERSION_MINIMA: '2.0.0' };
  const sin = await pedir(env, '/api/operaciones', { metodo: 'POST', cuerpo: { operaciones: [] }, version: null });
  assert.equal(sin.status, 426);
  assert.equal((await sin.json()).codigo, 'version_vieja');
  assert.equal((await pedir(env, '/api/operaciones', { metodo: 'POST', cuerpo: { operaciones: [] }, version: '1.99.0' })).status, 426);
  // Con la versión al día pasa la barrera (y la lista vacía se rechaza por su cuenta).
  const alDia = await pedir(env, '/api/operaciones', { metodo: 'POST', cuerpo: { operaciones: [] }, version: '2.0.0' });
  assert.notEqual(alDia.status, 426);
});

test('versión mínima: por omisión es la versión servida; /api/version la informa', async () => {
  const env = entorno();
  const v = await (await pedir(env, '/api/version', { version: null })).json();
  assert.deepEqual(v, { ok: true, minima: VERSION_SERVIDA, servida: VERSION_SERVIDA });
  assert.equal((await pedir(env, '/api/version', { correo: null })).status, 401);
  const fijada = await (await pedir({ ...env, VERSION_MINIMA: '0.5.0' }, '/api/version')).json();
  assert.equal(fijada.minima, '0.5.0');
  // Una VERSION_MINIMA inválida se ignora.
  assert.equal((await (await pedir({ ...env, VERSION_MINIMA: 'mañana' }, '/api/version')).json()).minima, VERSION_SERVIDA);
  assert.equal((await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datosMinimos(), cabeceras: { 'if-none-match': '*' } })).status, 200);
});

test('versión mínima: la API de agentes (/api/v1) no se bloquea', async () => {
  const env = { ...entorno(), VERSION_MINIMA: '99.0.0' };
  const datos = { ...migrarDatos(carteraFicticia()), ajustes: datosMinimos().ajustes };
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos, cabeceras: { 'if-none-match': '*' }, version: '99.0.0' });
  const { clave } = await conClave(env, ['leer', 'escribir']);
  assert.equal((await conAgente(env, '/api/v1/proyectos', clave)).status, 200);
  const nota = await conAgente(env, '/api/v1/operaciones/nota.registrar', clave, {
    metodo: 'POST', cuerpo: { args: { proyectoId: datos.proyectos[0].id, texto: 'Sin versión de app', tipo: 'avance', autorId: datos.responsables[0].id } },
  });
  assert.equal(nota.status, 200);
});

test('el módulo principal del Worker solo exporta funciones y clases (workerd no arranca con otra cosa)', async () => {
  const modulo = await import('../src/worker.js');
  for (const [nombre, valor] of Object.entries(modulo)) {
    if (nombre === 'default') continue;
    assert.equal(typeof valor, 'function', `${nombre} no es función ni clase`);
  }
});

test('vaciar el chat pide clave que escriba y la frase de confirmación', async () => {
  const env = entorno();
  const pedidos = [];
  env.CHAT = { idFromName: (n) => n, get: () => ({ fetch: async (_url, init) => { pedidos.push(JSON.parse(init.body)); return Response.json({ r: { ok: true, mensajes: 7 } }); } }) };
  assert.equal((await pedir(env, '/api/v1/chat/vaciar', { correo: null, metodo: 'POST', cuerpo: {} })).status, 401);
  const { clave: lectora } = await conClave(env, ['leer']);
  assert.equal((await conAgente(env, '/api/v1/chat/vaciar', lectora, { metodo: 'POST', cuerpo: { confirmar: 'vaciar el chat' } })).status, 403);
  const { clave } = await conClave(env, ['leer', 'escribir']);
  assert.equal((await conAgente(env, '/api/v1/chat/vaciar', clave, { metodo: 'POST', cuerpo: { confirmar: 'sí' } })).status, 400);
  assert.equal(pedidos.length, 0);
  const r = await conAgente(env, '/api/v1/chat/vaciar', clave, { metodo: 'POST', cuerpo: { confirmar: 'vaciar el chat' } });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, mensajes: 7 });
  assert.deepEqual(pedidos, [{ op: 'vaciar' }]);
});
