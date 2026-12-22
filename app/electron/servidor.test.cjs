const test = require('node:test');
const assert = require('node:assert/strict');
const { createServidor, leerEnlace, cookieDeSesion, rutaPermitida } = require('./servidor.cjs');

const ORIGEN = 'https://arttracker.ejemplo.dev';
const ENLACE = `${ORIGEN}/entrar#token-secreto-del-dueno`;
const COOKIE = 'at_sesion=carga.firma';

function montar(responder, { ahora = () => 1_000_000 } = {}) {
  let archivo = '';
  const pedidos = [];
  const servidor = createServidor({
    leer: async () => archivo,
    escribir: async (texto) => { archivo = texto; },
    cifrar: (texto) => `c:${Buffer.from(texto).toString('base64')}`,
    descifrar: (texto) => Buffer.from(texto.slice(2), 'base64').toString(),
    ahora,
    fetchImpl: async (url, opciones) => {
      pedidos.push({ url, ...opciones });
      const [estado, cuerpo, cabeceras = {}] = responder(url, opciones);
      return new Response(estado === 304 ? null : JSON.stringify(cuerpo), { status: estado, headers: cabeceras });
    },
  });
  return { servidor, pedidos, archivo: () => archivo };
}

const canjeOk = (url) => (url.endsWith('/api/entrar')
  ? [200, { ok: true, correo: 'coordinacion@ejemplo.dev', editor: true }, { 'set-cookie': `${COOKIE}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000` }]
  : [200, { ok: true }, { etag: '"v1"' }]);

test('lee el enlace personal: https, /entrar y el token en el fragmento', () => {
  assert.deepEqual(leerEnlace(ENLACE), { origen: ORIGEN, token: 'token-secreto-del-dueno' });
  assert.deepEqual(leerEnlace('http://localhost:8787/entrar#token-local-1'), { origen: 'http://localhost:8787', token: 'token-local-1' });
  assert.equal(leerEnlace('http://arttracker.ejemplo.dev/entrar#token-secreto'), null, 'http fuera de esta máquina');
  assert.equal(leerEnlace(`${ORIGEN}/otra#token-secreto`), null);
  assert.equal(leerEnlace(`${ORIGEN}/entrar`), null, 'sin token');
  assert.equal(leerEnlace('no es un enlace'), null);
});

test('toma solo la cookie de sesión de la respuesta', () => {
  const headers = new Headers();
  headers.append('set-cookie', 'otra=1; Path=/');
  headers.append('set-cookie', `${COOKIE}; Path=/; HttpOnly; Max-Age=60`);
  assert.deepEqual(cookieDeSesion(headers), { valor: COOKIE, maxAge: 60 });
  assert.equal(cookieDeSesion(new Headers()), null);
});

test('conectar canjea el token y guarda la cookie cifrada, nunca el token', async () => {
  const { servidor, pedidos, archivo } = montar(canjeOk);
  const res = await servidor.conectar(ENLACE);
  assert.deepEqual(res, { ok: true, url: ORIGEN, correo: 'coordinacion@ejemplo.dev', editor: true });
  assert.equal(pedidos[0].url, `${ORIGEN}/api/entrar`);
  assert.equal(pedidos[0].method, 'POST');
  assert.equal(pedidos[0].headers.origin, ORIGEN, 'el servidor exige el mismo origen');
  assert.deepEqual(JSON.parse(pedidos[0].body), { token: 'token-secreto-del-dueno' });
  const guardado = archivo();
  assert.doesNotMatch(guardado, /token-secreto/);
  assert.doesNotMatch(guardado, /carga\.firma/, 'la cookie no queda en claro');
  assert.match(JSON.parse(guardado).sesion, /^c:/);
  const estado = await servidor.estado();
  assert.equal(estado.conectado, true);
  assert.equal(estado.usar, false, 'conectar no pasa a usar el servidor solo');
  assert.equal(estado.correo, 'coordinacion@ejemplo.dev');
  assert.equal('sesion' in estado, false, 'la interfaz no recibe la cookie');
});

test('un enlace rechazado no guarda nada', async () => {
  const { servidor, archivo } = montar(() => [401, { ok: false, error: 'Ese enlace no sirve o fue revocado.' }]);
  const res = await servidor.conectar(ENLACE);
  assert.deepEqual(res, { ok: false, error: 'Ese enlace no sirve o fue revocado.' });
  assert.equal(archivo(), '');
  assert.equal((await servidor.conectar('https://x.dev/no-es-entrar')).ok, false);
});

test('sin red, conectar lo dice en lenguaje llano', async () => {
  const servidor = createServidor({
    leer: async () => '', escribir: async () => {}, cifrar: (t) => t, descifrar: (t) => t,
    fetchImpl: async () => { throw new TypeError('fetch failed'); },
  });
  assert.match((await servidor.conectar(ENLACE)).error, /No se pudo llegar al servidor/);
});

test('pedir agrega la cookie y el origen, y devuelve estado, etag y texto', async () => {
  const { servidor, pedidos } = montar(canjeOk);
  assert.deepEqual(await servidor.pedir('/api/datos'), { error: 'no_conectado' });
  await servidor.conectar(ENLACE);
  const res = await servidor.pedir('/api/datos', { headers: { 'If-None-Match': '"v0"', authorization: 'Bearer robado', cookie: 'x=1' } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.etag, '"v1"');
  assert.deepEqual(JSON.parse(res.body), { ok: true });
  const ultimo = pedidos.at(-1);
  assert.equal(ultimo.url, `${ORIGEN}/api/datos`);
  assert.equal(ultimo.headers.cookie, COOKIE);
  assert.equal(ultimo.headers.origin, ORIGEN);
  assert.equal(ultimo.headers['if-none-match'], '"v0"');
  assert.equal(ultimo.headers.authorization, undefined, 'solo pasan las cabeceras de la lista');
  assert.equal(ultimo.redirect, 'manual');
});

test('pedir solo acepta las rutas de la lista blanca de ese dominio', async () => {
  const { servidor, pedidos } = montar(canjeOk);
  await servidor.conectar(ENLACE);
  const antes = pedidos.length;
  for (const ruta of ['/api/enlaces', '/api/claves', '/api/entrar', '//otro.dev/api/datos', 'https://otro.dev/api/datos',
    '/api/datos?x=1', '/api/../api/enlaces', '/mcp', '/api/v1/proyectos', 'api/datos']) {
    // eslint-disable-next-line no-await-in-loop
    assert.deepEqual(await servidor.pedir(ruta), { error: 'ruta_no_permitida' }, ruta);
  }
  assert.deepEqual(await servidor.pedir('/api/datos', { method: 'DELETE' }), { error: 'ruta_no_permitida' });
  assert.equal(pedidos.length, antes, 'nada salió hacia el servidor');
  for (const ruta of ['/api/datos', '/api/cambios', '/api/yo', '/api/version', '/api/consulta', '/api/equipo/vista', '/api/respaldos', '/api/respaldos/2026-12-01']) {
    // eslint-disable-next-line no-await-in-loop
    assert.equal((await servidor.pedir(ruta)).status, 200, ruta);
  }
  assert.equal(rutaPermitida(ORIGEN, '/api/respaldos?desde=2026-12-01'), `${ORIGEN}/api/respaldos?desde=2026-12-01`);
  // Drive (tanda 6): leer y actualizar la carpeta de un proyecto; nada más.
  assert.equal(rutaPermitida(ORIGEN, '/api/drive/proyectos/p-1'), `${ORIGEN}/api/drive/proyectos/p-1`);
  assert.equal(rutaPermitida(ORIGEN, '/api/drive/proyectos/p-1/actualizar'), `${ORIGEN}/api/drive/proyectos/p-1/actualizar`);
  assert.equal(rutaPermitida(ORIGEN, '/api/drive/proyectos/p-1/otra'), null);
  assert.equal(rutaPermitida(ORIGEN, '/api/drive/proyectos/p-1?x=1'), null);
  // Chat (versión 2): solo sus rutas; la consulta solo en mensajes.
  assert.equal(rutaPermitida(ORIGEN, '/api/chat/mensajes?canal=general'), `${ORIGEN}/api/chat/mensajes?canal=general`);
  assert.equal(rutaPermitida(ORIGEN, '/api/chat/leido'), `${ORIGEN}/api/chat/leido`);
  assert.equal(rutaPermitida(ORIGEN, '/api/chat/leido?x=1'), null);
  assert.equal(rutaPermitida(ORIGEN, '/api/chat/otra'), null);
  assert.equal(rutaPermitida(ORIGEN, '/api/novedades/leido'), `${ORIGEN}/api/novedades/leido`);
  assert.equal(rutaPermitida(ORIGEN, '/api/novedades?x=1'), null);
  assert.equal(rutaPermitida(ORIGEN, '/api/novedades/otra'), null);
});

test('sin red, pedir devuelve sin_conexion', async () => {
  let caido = false;
  const { servidor } = montar((url) => { if (caido) throw new TypeError('fetch failed'); return canjeOk(url); });
  await servidor.conectar(ENLACE);
  caido = true;
  assert.deepEqual(await servidor.pedir('/api/version'), { error: 'sin_conexion' });
});

test('una sesión vencida no se usa y se avisa', async () => {
  let ms = 1_000_000;
  const { servidor } = montar(canjeOk, { ahora: () => ms });
  await servidor.conectar(ENLACE);
  ms += 31 * 24 * 60 * 60 * 1000;
  const estado = await servidor.estado();
  assert.equal(estado.conectado, false);
  assert.equal(estado.vencida, true);
  assert.deepEqual(await servidor.pedir('/api/datos'), { error: 'no_conectado' });
});

test('con la sesión vencida se conserva la elección de usar el servidor', async () => {
  let ms = 1_000_000;
  const { servidor } = montar(canjeOk, { ahora: () => ms });
  await servidor.conectar(ENLACE);
  await servidor.usar(true);
  ms += 31 * 24 * 60 * 60 * 1000;
  const estado = await servidor.estado();
  assert.equal(estado.vencida, true);
  assert.equal(estado.usar, true, 'no vuelve en silencio al archivo local');
});

test('usar, marcar la sincronización y olvidar la conexión', async () => {
  const { servidor, archivo } = montar(canjeOk);
  assert.equal((await servidor.usar(true)).ok, false, 'sin conexión no se puede usar');
  await servidor.conectar(ENLACE);
  await servidor.usar(true);
  await servidor.marcarSincronizado('2026-12-15T20:40:00.000Z');
  let estado = await servidor.estado();
  assert.equal(estado.usar, true);
  assert.equal(estado.sincronizado, '2026-12-15T20:40:00.000Z');
  // Reconectar al mismo servidor (sesión vencida) conserva la elección.
  await servidor.conectar(ENLACE);
  assert.equal((await servidor.estado()).usar, true);
  await servidor.olvidar();
  estado = await servidor.estado();
  assert.equal(estado.conectado, false);
  assert.equal(estado.usar, false);
  assert.equal(archivo(), '{}', 'la cookie se borró');
});

test('descarga un archivo entregado con la sesión y solo con un id válido', async () => {
  const { servidor, pedidos } = montar((url) => (url.endsWith('/api/entrar')
    ? canjeOk(url)
    : [200, { contenido: 'x' }]));
  assert.deepEqual(await servidor.descargarArchivo('ad-abcdef1234'), { ok: false, error: 'no_conectado' });
  await servidor.conectar(ENLACE);
  assert.deepEqual(await servidor.descargarArchivo('../api/datos'), { ok: false, error: 'ruta_no_permitida' });
  const r = await servidor.descargarArchivo('ad-abcdef1234');
  assert.equal(r.ok, true);
  assert.equal(r.bytes.toString(), '{"contenido":"x"}');
  const ultimo = pedidos.at(-1);
  assert.equal(ultimo.url, `${ORIGEN}/api/archivos/ad-abcdef1234`);
  assert.equal(ultimo.headers.cookie, COOKIE);

  assert.deepEqual(await servidor.descargarZip(['ad-abcdef1234', '../datos']), { ok: false, error: 'ruta_no_permitida' });
  assert.deepEqual(await servidor.descargarZip([]), { ok: false, error: 'ruta_no_permitida' });
  assert.equal((await servidor.descargarZip(['ad-abcdef1234', 'ad-abcdef5678'])).ok, true);
  assert.equal(pedidos.at(-1).url, `${ORIGEN}/api/archivos/zip?ids=ad-abcdef1234,ad-abcdef5678`);
});
