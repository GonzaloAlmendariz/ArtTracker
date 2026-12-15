import test from 'node:test';
import assert from 'node:assert/strict';
import { ConflictoDeGuardado, SoloConsulta, VersionVieja, cabecerasDeEscritura, crearBackendNube } from './backend-nube.js';

// Servidor falso con la misma regla que servicios/web/: etag obligatorio y 412 si no coincide.
function servidorFalso({ inicial = null } = {}) {
  let version = inicial ? 1 : 0;
  let guardado = inicial;
  const envios = [];
  const fetchImpl = async (url, { method = 'GET', headers = {}, body } = {}) => {
    assert.equal(url, '/api/datos');
    if (method === 'GET') {
      if (!guardado) return new Response('{"ok":false}', { status: 404 });
      return new Response(JSON.stringify(guardado), { headers: { etag: `"v${version}"` } });
    }
    envios.push(JSON.parse(body));
    const crear = headers['if-none-match'] === '*';
    if (crear ? guardado : headers['if-match'] !== `"v${version}"`) {
      return new Response('{"ok":false,"error":"conflicto"}', { status: 412 });
    }
    await new Promise((r) => setTimeout(r, 5));
    version += 1;
    guardado = JSON.parse(body);
    return new Response('{"ok":true}', { headers: { etag: `"v${version}"` } });
  };
  return { fetchImpl, envios, actual: () => guardado, cambiarPorFuera: (d) => { version += 1; guardado = d; } };
}

test('sin datos en el servidor carga null y el primer guardado crea', async () => {
  const servidor = servidorFalso();
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl });
  assert.equal(await backend.load(), null);
  assert.equal(await backend.save({ proyectos: [1] }), true);
  assert.deepEqual(servidor.actual(), { proyectos: [1] });
  assert.equal(backend.etagActual(), '"v1"');
});

test('guardados seguidos no chocan entre sí y solo viaja el último pendiente', async () => {
  const servidor = servidorFalso({ inicial: { proyectos: [] } });
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl });
  await backend.load();
  const promesas = [1, 2, 3, 4].map((n) => backend.save({ proyectos: [n] }));
  await Promise.all(promesas);
  assert.deepEqual(servidor.actual(), { proyectos: [4] });
  assert.ok(servidor.envios.length <= 2, `envíos: ${servidor.envios.length}`);
});

test('si otro dispositivo guardó en medio, avisa con un conflicto y no pisa', async () => {
  const servidor = servidorFalso({ inicial: { proyectos: [] } });
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl });
  await backend.load();
  servidor.cambiarPorFuera({ proyectos: ['del iPhone'] });
  await assert.rejects(backend.save({ proyectos: ['de la Mac'] }), (e) => e instanceof ConflictoDeGuardado && e.conflicto);
  assert.deepEqual(servidor.actual(), { proyectos: ['del iPhone'] });
});

test('un error del servidor llega con su mensaje', async () => {
  const backend = crearBackendNube({ fetchImpl: async () => new Response('{"ok":false,"error":"Necesitas iniciar sesión."}', { status: 401 }) });
  await assert.rejects(backend.load(), /Necesitas iniciar sesión/);
});

test('un correo que solo consulta carga la vista recortada y no intenta guardar', async () => {
  const pedidas = [];
  const fetchImpl = async (url, { method = 'GET' } = {}) => {
    pedidas.push(`${method} ${url}`);
    if (url === '/api/datos') return new Response('{"ok":false,"error":"Tu correo puede consultar, pero no editar."}', { status: 403 });
    if (url === '/api/consulta') return new Response(JSON.stringify({ ok: true, datos: { proyectos: [{ id: 'p1' }] } }));
    throw new Error(`inesperada: ${url}`);
  };
  const backend = crearBackendNube({ fetchImpl });
  assert.deepEqual(await backend.load(), { proyectos: [{ id: 'p1' }] });
  assert.equal(backend.soloConsulta(), true);
  await assert.rejects(backend.save({ proyectos: [] }), (e) => e instanceof SoloConsulta && e.soloConsulta);
  assert.deepEqual(pedidas, ['GET /api/datos', 'GET /api/consulta']);
});

test('sin red, la carga falla marcada como sin conexión', async () => {
  const backend = crearBackendNube({ fetchImpl: async () => { throw new TypeError('Failed to fetch'); } });
  await assert.rejects(backend.load(), (e) => e.sinConexion === true);
  const { avisoCargaFallida } = await import('./carga-datos.js');
  const aviso = avisoCargaFallida(Object.assign(new Error('x'), { sinConexion: true }));
  assert.match(JSON.stringify(aviso), /Sin conexión/);
});

test('el canal del reporte en la nube habla con /api/reporte y no maneja claves', async () => {
  const { canalNube } = await import('./reporte-equipo-sync.js');
  const pedidas = [];
  const canal = canalNube(async (url, { method = 'GET', body } = {}) => {
    pedidas.push(`${method} ${url}`);
    if (url.endsWith('/estado')) return new Response('{"ok":true,"configurado":true,"url":"https://reporte.ejemplo.com"}');
    return new Response(JSON.stringify({ ok: true, recibido: body ? JSON.parse(body) : null }));
  });
  assert.deepEqual(await canal.estado(), { configurado: true, url: 'https://reporte.ejemplo.com' });
  assert.equal((await canal.publicar({ hojas: [] })).ok, true);
  assert.equal((await canal.leer('2026-12-01')).ok, true);
  assert.equal((await canal.conectar({ url: 'x', clave: 'y' })).ok, false);
  assert.deepEqual(pedidas, ['GET /api/reporte/estado', 'PUT /api/reporte/hojas', 'GET /api/reporte/reportes?desde=2026-12-01']);
});

test('sin sesión (401) manda a la página de entrar con el enlace personal', async () => {
  let enviado = 0;
  const backend = crearBackendNube({
    fetchImpl: async () => new Response('{"ok":false,"error":"Necesitas iniciar sesión."}', { status: 401 }),
    alSinSesion: () => { enviado += 1; },
  });
  await assert.rejects(backend.load());
  assert.equal(enviado, 1);
});

test('con Access, una sesión vencida (redirección al login) se trata como sin sesión', async () => {
  let salio = 0;
  const opciones = [];
  const backend = crearBackendNube({
    fetchImpl: async (_url, o) => { opciones.push(o); return new Response(null, { status: 302, headers: { location: 'https://equipo.cloudflareaccess.com/cdn-cgi/access/login' } }); },
    alSinSesion: () => { salio += 1; },
  });
  await assert.rejects(backend.load(), /sesión venció/);
  assert.equal(salio, 1);
  assert.equal(opciones[0].redirect, 'manual');
});

test('cada guardado lleva la versión de la app en x-arttracker-version', async () => {
  const cabeceras = [];
  const fetchImpl = async (_url, { method = 'GET', headers = {} } = {}) => {
    if (method === 'GET') return new Response('{}', { headers: { etag: '"v1"' } });
    cabeceras.push(headers);
    return new Response('{"ok":true}', { headers: { etag: '"v2"' } });
  };
  const backend = crearBackendNube({ fetchImpl, version: '1.4.0' });
  await backend.load();
  await backend.save({ proyectos: [] });
  assert.equal(cabeceras[0]['x-arttracker-version'], '1.4.0');
  assert.equal(cabeceras[0]['if-match'], '"v1"');
  assert.equal(cabecerasDeEscritura('2.0.0')['x-arttracker-version'], '2.0.0');
  assert.equal('x-arttracker-version' in cabecerasDeEscritura(null), false);
});

test('una versión vieja (426) se traduce en VersionVieja, avisa una vez y no se reintenta', async () => {
  let puts = 0;
  let avisos = 0;
  const fetchImpl = async (_url, { method = 'GET' } = {}) => {
    if (method === 'GET') return new Response('{}', { headers: { etag: '"v1"' } });
    puts += 1;
    return new Response(JSON.stringify({ ok: false, codigo: 'version_vieja', error: 'Hay una versión nueva de ArtTracker. Recarga para seguir guardando.' }), { status: 426 });
  };
  const backend = crearBackendNube({ fetchImpl, version: '1.0.0', alVersionVieja: () => { avisos += 1; } });
  await backend.load();
  await assert.rejects(backend.save({ proyectos: [1] }), (e) => e instanceof VersionVieja && e.versionVieja && e.codigo === 'version_vieja' && /Recarga/.test(e.message));
  await assert.rejects(backend.save({ proyectos: [2] }), (e) => e instanceof VersionVieja);
  assert.equal(puts, 1);
  assert.equal(avisos, 1);
  assert.equal(backend.versionVieja(), true);
});
