import test from 'node:test';
import assert from 'node:assert/strict';
import { SoloConsulta, VersionVieja, cabecerasDeEscritura, crearBackendNube } from './backend-nube.js';
import { aplicarCambios } from './cambios.js';
import { autorDeSesion, fijarAutorSesion, updMacro } from './mutators.js';
import { demoDataset } from './demo-dataset.js';
import { migrarDatos } from './domain.js';

// Servidor falso con las reglas de servicios/web/: GET con etag (304 con
// If-None-Match), PUT solo para crear (If-None-Match: *) y POST /api/cambios
// que aplica sobre lo vigente y fusiona si la base no es la vigente.
function servidorFalso({ inicial = null } = {}) {
  let version = inicial ? 1 : 0;
  let guardado = inicial;
  const envios = [];
  const pedidas = [];
  const fetchImpl = async (url, { method = 'GET', headers = {}, body } = {}) => {
    pedidas.push(`${method} ${url}`);
    if (url === '/api/datos' && method === 'GET') {
      if (!guardado) return new Response('{"ok":false}', { status: 404 });
      if (headers['if-none-match'] === `"v${version}"`) return new Response(null, { status: 304 });
      return new Response(JSON.stringify(guardado), { headers: { etag: `"v${version}"` } });
    }
    if (url === '/api/datos' && method === 'PUT') {
      envios.push({ completo: JSON.parse(body) });
      const crear = headers['if-none-match'] === '*';
      if (crear ? guardado : headers['if-match'] !== `"v${version}"`) {
        return new Response('{"ok":false,"error":"conflicto"}', { status: 412 });
      }
      version += 1;
      guardado = JSON.parse(body);
      return new Response('{"ok":true}', { headers: { etag: `"v${version}"` } });
    }
    if (url === '/api/cambios' && method === 'POST') {
      const cuerpo = JSON.parse(body);
      envios.push(cuerpo);
      await new Promise((r) => setTimeout(r, 5));
      const fusionado = cuerpo.base !== `"v${version}"`;
      const r = aplicarCambios(guardado, cuerpo.cambios);
      version += 1;
      guardado = r.datos;
      const v = `"v${version}"`;
      return new Response(JSON.stringify({
        ok: true, version: v, fusionado, descartados: r.descartados, ...(fusionado ? { datos: guardado } : {}),
      }), { headers: { etag: v } });
    }
    throw new Error(`inesperada: ${method} ${url}`);
  };
  return {
    fetchImpl, envios, pedidas, actual: () => guardado,
    cambiarPorFuera: (f) => { version += 1; guardado = f(guardado); },
  };
}

test('sin datos en el servidor carga null y el primer guardado sube el archivo completo', async () => {
  const servidor = servidorFalso();
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl });
  assert.equal(await backend.load(), null);
  assert.equal(await backend.save({ proyectos: [1] }), true);
  assert.deepEqual(servidor.actual(), { proyectos: [1] });
  assert.equal(backend.etagActual(), '"v1"');
  // Lo siguiente ya viaja como cambios.
  await backend.save({ proyectos: [1, 2] });
  assert.deepEqual(servidor.envios[1], { base: '"v1"', cambios: [{ op: 'poner', ruta: ['proyectos'], valor: [1, 2] }] });
});

test('guardar envía solo los cambios, nunca el documento', async () => {
  const inicial = { proyectos: [{ id: 'p1', nombre: 'Uno', entregables: [{ id: 'e1', estado: 'pendiente' }] }], bitacora: [] };
  const servidor = servidorFalso({ inicial });
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl });
  const leido = await backend.load();
  const nuevo = structuredClone(leido);
  nuevo.proyectos[0].entregables[0].estado = 'entregado';
  await backend.save(nuevo);
  assert.deepEqual(servidor.envios, [{
    base: '"v1"',
    cambios: [{ op: 'poner', ruta: ['proyectos', { id: 'p1' }, 'entregables', { id: 'e1' }, 'estado'], valor: 'entregado' }],
  }]);
  assert.equal(servidor.pedidas.filter((p) => p.startsWith('PUT')).length, 0);
  assert.deepEqual(servidor.actual(), nuevo);
  assert.equal(backend.etagActual(), '"v2"');
});

test('guardar sin cambios no hace ninguna petición', async () => {
  const servidor = servidorFalso({ inicial: { proyectos: [{ id: 'p1' }] } });
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl });
  const leido = await backend.load();
  await backend.save(structuredClone(leido));
  await backend.save(leido);
  assert.deepEqual(servidor.pedidas, ['GET /api/datos']);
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

test('si otro dispositivo guardó en medio, se fusiona y la app recibe los datos sin conflicto', async () => {
  const inicial = { proyectos: [{ id: 'p1', nombre: 'Uno' }, { id: 'p2', nombre: 'Dos' }] };
  const servidor = servidorFalso({ inicial });
  const recibidos = [];
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl, alRecibirDatos: (datos, info) => recibidos.push({ datos, info }) });
  const leido = await backend.load();
  servidor.cambiarPorFuera((d) => ({ ...d, proyectos: d.proyectos.map((p) => (p.id === 'p2' ? { ...p, nombre: 'Del iPhone' } : p)) }));
  const deLaMac = { proyectos: [{ id: 'p1', nombre: 'De la Mac' }, leido.proyectos[1]] };
  assert.equal(await backend.save(deLaMac), true);
  const esperado = { proyectos: [{ id: 'p1', nombre: 'De la Mac' }, { id: 'p2', nombre: 'Del iPhone' }] };
  assert.deepEqual(servidor.actual(), esperado);
  assert.equal(recibidos.length, 1);
  assert.deepEqual(recibidos[0].datos, esperado);
  assert.equal(recibidos[0].info.referencia, deLaMac);
  assert.equal(recibidos[0].info.generacion, 1);
  // El siguiente guardado parte de lo fusionado: no deshace el cambio del iPhone.
  await backend.save({ proyectos: [{ id: 'p1', nombre: 'De la Mac, otra vez' }, { id: 'p2', nombre: 'Del iPhone' }] });
  assert.equal(servidor.actual().proyectos[1].nombre, 'Del iPhone');
  assert.deepEqual(servidor.envios.at(-1).cambios, [{ op: 'poner', ruta: ['proyectos', { id: 'p1' }, 'nombre'], valor: 'De la Mac, otra vez' }]);
});

test('un guardado de antes de adoptar lo fusionado se descarta (la app vuelve a guardar lo adoptado)', async () => {
  const servidor = servidorFalso({ inicial: { proyectos: [{ id: 'p1', n: 0 }, { id: 'p2', n: 0 }] } });
  let generacion = 0;
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl, alRecibirDatos: (_d, info) => { generacion = info.generacion; } });
  await backend.load();
  servidor.cambiarPorFuera((d) => ({ proyectos: [d.proyectos[0], { id: 'p2', n: 9 }] }));
  const primero = backend.save({ proyectos: [{ id: 'p1', n: 1 }, { id: 'p2', n: 0 }] }, 0);
  // Llega mientras viaja el primero, con datos que no incluyen lo del otro.
  const viejo = backend.save({ proyectos: [{ id: 'p1', n: 2 }, { id: 'p2', n: 0 }] }, 0);
  await Promise.all([primero, viejo]);
  assert.equal(generacion, 1);
  assert.equal(servidor.envios.length, 1, 'el guardado viejo no viajó');
  assert.equal(servidor.actual().proyectos[1].n, 9);
  // Lo mismo, ya sobre la generación adoptada, sí viaja.
  await backend.save({ proyectos: [{ id: 'p1', n: 2 }, { id: 'p2', n: 9 }] }, generacion);
  assert.deepEqual(servidor.actual(), { proyectos: [{ id: 'p1', n: 2 }, { id: 'p2', n: 9 }] });
});

test('sin generación, un guardado en cola se rebasa sobre lo fusionado', async () => {
  const servidor = servidorFalso({ inicial: { proyectos: [{ id: 'p1', n: 0 }, { id: 'p2', n: 0 }] } });
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl });
  await backend.load();
  servidor.cambiarPorFuera((d) => ({ proyectos: [d.proyectos[0], { id: 'p2', n: 9 }] }));
  const a = backend.save({ proyectos: [{ id: 'p1', n: 1 }, { id: 'p2', n: 0 }] });
  const b = backend.save({ proyectos: [{ id: 'p1', n: 2 }, { id: 'p2', n: 0 }] });
  await Promise.all([a, b]);
  assert.deepEqual(servidor.actual(), { proyectos: [{ id: 'p1', n: 2 }, { id: 'p2', n: 9 }] });
});

test('refrescar pregunta con If-None-Match: sin cambios no entrega nada; con cambios los entrega', async () => {
  const servidor = servidorFalso({ inicial: { proyectos: [{ id: 'p1', nombre: 'Uno' }] } });
  const recibidos = [];
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl });
  const quitar = backend.alRecibirDatos((datos, info) => recibidos.push({ datos, info }));
  const leido = await backend.load();
  assert.equal(await backend.refrescar(), false);
  assert.equal(recibidos.length, 0);
  servidor.cambiarPorFuera(() => ({ proyectos: [{ id: 'p1', nombre: 'De otro' }] }));
  assert.equal(await backend.refrescar(), true);
  assert.deepEqual(recibidos[0].datos, { proyectos: [{ id: 'p1', nombre: 'De otro' }] });
  assert.equal(recibidos[0].info.referencia, leido, 'la app reaplica sus cambios desde la base anterior');
  assert.equal(backend.etagActual(), '"v2"');
  assert.equal(await backend.refrescar(), false);
  quitar();
  servidor.cambiarPorFuera(() => ({ proyectos: [] }));
  await backend.refrescar();
  assert.equal(recibidos.length, 1);
});

test('vigilarCambios refresca al volver a primer plano y cada intervalo solo si la pestaña se ve', async () => {
  const servidor = servidorFalso({ inicial: { proyectos: [] } });
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl });
  await backend.load();
  const oyentes = {};
  const documento = {
    visibilityState: 'hidden',
    addEventListener: (tipo, f) => { oyentes[tipo] = f; },
    removeEventListener: (tipo) => { delete oyentes[tipo]; },
  };
  const parar = backend.vigilarCambios({ documento, intervaloMs: 10 });
  await new Promise((r) => setTimeout(r, 35));
  assert.equal(servidor.pedidas.length, 1, 'oculta: no pregunta');
  documento.visibilityState = 'visible';
  oyentes.visibilitychange();
  await new Promise((r) => setTimeout(r, 35));
  parar();
  const gets = servidor.pedidas.length;
  assert.ok(gets >= 3, `preguntas: ${gets}`);
  assert.equal(oyentes.visibilitychange, undefined);
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(servidor.pedidas.length, gets, 'detenido');
});

test('la primera subida que choca con otra adopta la del servidor', async () => {
  const servidor = servidorFalso();
  const recibidos = [];
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl, alRecibirDatos: (d) => recibidos.push(d) });
  assert.equal(await backend.load(), null);
  servidor.cambiarPorFuera(() => ({ proyectos: ['de otro'] }));
  assert.equal(await backend.save({ proyectos: ['mío'] }), true);
  assert.deepEqual(recibidos, [{ proyectos: ['de otro'] }]);
  assert.deepEqual(servidor.actual(), { proyectos: ['de otro'] });
});

test('cambios demasiado grandes viajan como archivo completo con If-Match', async () => {
  const servidor = servidorFalso({ inicial: { proyectos: [] } });
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl });
  await backend.load();
  const grande = { proyectos: [], relleno: 'x'.repeat(3.6 * 1024 * 1024) };
  await backend.save(grande);
  assert.deepEqual(servidor.pedidas, ['GET /api/datos', 'PUT /api/datos']);
  assert.deepEqual(servidor.actual(), grande);
  await backend.save({ ...grande, proyectos: [1] });
  assert.equal(servidor.pedidas.at(-1), 'POST /api/cambios');
});

test('el autor de la sesión firma el historial en vez de «Mi perfil»', () => {
  const demo = migrarDatos(demoDataset({ hoy: '2026-07-22' }));
  const d = { ...demo, ajustes: { ...demo.ajustes, miResponsableId: 'r-perfil' } };
  const macro = d.macros.find((x) => updMacro(x.id, { nombre: 'B' })(d) !== d);
  const autorDe = (datos) => datos.macros.find((x) => x.id === macro.id).historial.at(-1).autorId;
  try {
    fijarAutorSesion('r-sesion');
    assert.equal(autorDeSesion(), 'r-sesion');
    const conSesion = updMacro(macro.id, { nombre: 'B' })(d);
    assert.notEqual(conSesion, d);
    assert.equal(autorDe(conSesion), 'r-sesion');
    fijarAutorSesion(null);
    const sinSesion = updMacro(macro.id, { nombre: 'B' })(d);
    assert.equal(autorDe(sinSesion), 'r-perfil');
    assert.equal(autorDeSesion(), null);
  } finally {
    fijarAutorSesion(null);
  }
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
    if (url === '/api/equipo/vista') return new Response('{"ok":false,"codigo":"equipo_cerrado"}', { status: 403 });
    if (url === '/api/consulta') return new Response(JSON.stringify({ ok: true, datos: { proyectos: [{ id: 'p1' }] } }));
    throw new Error(`inesperada: ${url}`);
  };
  const backend = crearBackendNube({ fetchImpl });
  assert.deepEqual(await backend.load(), { proyectos: [{ id: 'p1' }] });
  assert.equal(backend.soloConsulta(), true);
  await assert.rejects(backend.save({ proyectos: [] }), (e) => e instanceof SoloConsulta && e.soloConsulta);
  assert.deepEqual(pedidas, ['GET /api/datos', 'GET /api/equipo/vista', 'GET /api/consulta']);
});

test('quien no edita lee la vista del equipo cuando está abierta', async () => {
  const pedidas = [];
  const fetchImpl = async (url, { method = 'GET' } = {}) => {
    pedidas.push(`${method} ${url}`);
    if (url === '/api/datos') return new Response('{"ok":false}', { status: 403 });
    if (url === '/api/equipo/vista') return new Response(JSON.stringify({ ok: true, rol: 'equipo', datos: { vista: 'equipo', proyectos: [] } }));
    throw new Error(`inesperada: ${url}`);
  };
  const backend = crearBackendNube({ fetchImpl });
  assert.deepEqual(await backend.load(), { vista: 'equipo', proyectos: [] });
  assert.equal(backend.soloConsulta(), true);
  assert.deepEqual(pedidas, ['GET /api/datos', 'GET /api/equipo/vista']);
});

test('«Ver como equipo» carga solo la vista del equipo y no guarda', async () => {
  const pedidas = [];
  const fetchImpl = async (url, { method = 'GET' } = {}) => {
    pedidas.push(`${method} ${url}`);
    if (url === '/api/equipo/vista') return new Response(JSON.stringify({ ok: true, rol: 'coordinacion', datos: { vista: 'equipo', proyectos: [{ id: 'p1' }] } }));
    throw new Error(`inesperada: ${url}`);
  };
  const confirmados = [];
  const backend = crearBackendNube({ fetchImpl, comoEquipo: true, alConfirmar: (d) => confirmados.push(d) });
  assert.deepEqual(await backend.load(), { vista: 'equipo', proyectos: [{ id: 'p1' }] });
  assert.equal(backend.soloConsulta(), true);
  await assert.rejects(backend.save({ proyectos: [] }), (e) => e instanceof SoloConsulta);
  assert.deepEqual(pedidas, ['GET /api/equipo/vista']);
  assert.deepEqual(confirmados, [], 'la vista del equipo nunca pisa la copia local');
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
  const cuerpos = [];
  const fetchImpl = async (_url, { method = 'GET', headers = {}, body } = {}) => {
    if (method === 'GET') return new Response('{"proyectos":[]}', { headers: { etag: '"v1"' } });
    cabeceras.push(headers);
    cuerpos.push(JSON.parse(body));
    return new Response('{"ok":true,"version":"\\"v2\\"","fusionado":false,"descartados":[]}');
  };
  const backend = crearBackendNube({ fetchImpl, version: '1.4.0' });
  await backend.load();
  await backend.save({ proyectos: [1] });
  assert.equal(cabeceras[0]['x-arttracker-version'], '1.4.0');
  assert.equal(cuerpos[0].base, '"v1"');
  assert.equal(backend.etagActual(), '"v2"');
  assert.equal(cabecerasDeEscritura('2.0.0')['x-arttracker-version'], '2.0.0');
  assert.equal('x-arttracker-version' in cabecerasDeEscritura(null), false);
});

test('una versión vieja (426) se traduce en VersionVieja, avisa una vez y no se reintenta', async () => {
  let puts = 0;
  let avisos = 0;
  const fetchImpl = async (_url, { method = 'GET' } = {}) => {
    if (method === 'GET') return new Response('{"proyectos":[]}', { headers: { etag: '"v1"' } });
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

test('el tope de keepalive se mide en bytes: un texto con tildes que pasa los 60 KB no usa keepalive', async () => {
  const servidor = servidorFalso({ inicial: { proyectos: [{ id: 'p1', nombre: 'Uno' }] } });
  const opciones = [];
  const fetchImpl = (url, op = {}) => { if (op.method === 'POST') opciones.push(op); return servidor.fetchImpl(url, op); };
  const backend = crearBackendNube({ fetchImpl });
  const leido = await backend.load();
  const nuevo = structuredClone(leido);
  nuevo.proyectos[0].nombre = 'á'.repeat(40000); // 40 000 caracteres, unos 80 KB
  await backend.save(nuevo);
  assert.equal(opciones.length, 1);
  assert.equal(opciones[0].keepalive, undefined);
});

test('alConfirmar recibe cada estado que el servidor confirma: carga, guardado, fusión y refresco', async () => {
  const inicial = { proyectos: [{ id: 'p1', nombre: 'Uno' }, { id: 'p2', nombre: 'Dos' }] };
  const servidor = servidorFalso({ inicial });
  const confirmados = [];
  const backend = crearBackendNube({ fetchImpl: servidor.fetchImpl, alConfirmar: (d) => confirmados.push(structuredClone(d)) });
  const leido = await backend.load();
  assert.deepEqual(confirmados.at(-1), inicial, 'carga');
  const editado = { proyectos: [{ id: 'p1', nombre: 'Editado' }, leido.proyectos[1]] };
  await backend.save(editado);
  assert.deepEqual(confirmados.at(-1), editado, 'guardado');
  servidor.cambiarPorFuera((d) => ({ ...d, proyectos: d.proyectos.map((p) => (p.id === 'p2' ? { ...p, nombre: 'Otro' } : p)) }));
  await backend.refrescar();
  assert.deepEqual(confirmados.at(-1), servidor.actual(), 'refresco');
  servidor.cambiarPorFuera((d) => ({ ...d, proyectos: d.proyectos.map((p) => (p.id === 'p2' ? { ...p, nombre: 'Fuera' } : p)) }));
  await backend.save({ proyectos: [{ id: 'p1', nombre: 'Mac' }, { id: 'p2', nombre: 'Otro' }] });
  assert.deepEqual(confirmados.at(-1), servidor.actual(), 'fusión');
  assert.equal(confirmados.length, 4);
});

test('drive lee la carpeta del proyecto y «Actualizar ahora» la pide con POST', async () => {
  const pedidas = [];
  const fetchImpl = async (url, { method = 'GET' } = {}) => {
    pedidas.push(`${method} ${url}`);
    if (url === '/api/drive/proyectos/p%201') return new Response(JSON.stringify({ ok: true, lectura: { carpetas: [] }, desdeCopia: true }));
    if (url === '/api/drive/proyectos/p%201/actualizar') return new Response(JSON.stringify({ ok: false, codigo: 'sin_configurar', error: 'Drive no está conectado en el servidor.' }), { status: 409 });
    throw new Error(`inesperada: ${method} ${url}`);
  };
  const backend = crearBackendNube({ fetchImpl, alSinSesion: () => {} });
  const leida = await backend.drive('p 1');
  assert.equal(leida.ok, true);
  assert.equal(leida.desdeCopia, true);
  const forzada = await backend.drive('p 1', { forzar: true });
  assert.deepEqual([forzada.ok, forzada.codigo], [false, 'sin_configurar']);
  assert.deepEqual(pedidas, ['GET /api/drive/proyectos/p%201', 'POST /api/drive/proyectos/p%201/actualizar']);
  const sinRed = await crearBackendNube({ fetchImpl: async () => { throw new TypeError('red'); }, alSinSesion: () => {} }).drive('x');
  assert.equal(sinRed.codigo, 'red');
});

test('el chat por IPC (app de escritorio) no abre WebSocket y pregunta cada pocos segundos', () => {
  const backend = crearBackendNube({ fetchImpl: async () => new Response('{}'), chatEnVivo: false });
  assert.equal(backend.chat.vivo(() => {}), null);
});

test('lo del equipo va a /api/equipo/operaciones y trae la vista de nuevo (tanda 7)', async () => {
  const pedidas = [];
  const fetchImpl = async (url, { method = 'GET', body } = {}) => {
    pedidas.push(`${method} ${url}`);
    if (url === '/api/equipo/operaciones') {
      const { operaciones } = JSON.parse(body);
      if (operaciones[0].op === 'entregable.eliminar') return new Response('{"ok":false,"codigo":"no_permitida","errores":["no está"]}', { status: 403 });
      return new Response('{"ok":true,"resultados":[{"op":"x"}]}');
    }
    if (url === '/api/equipo/vista') return new Response('{"ok":true,"datos":{"vista":"equipo"}}');
    return new Response('{}', { status: 404 });
  };
  const backend = crearBackendNube({ fetchImpl, alSinSesion: () => {} });
  const r = await backend.equipo.operar([{ op: 'equipo.enviar_version', args: {} }]);
  assert.deepEqual([r.ok, r.datos.vista], [true, 'equipo']);
  assert.deepEqual(pedidas, ['POST /api/equipo/operaciones', 'GET /api/equipo/vista']);
  const mala = await backend.equipo.operar([{ op: 'entregable.eliminar', args: {} }]);
  assert.deepEqual([mala.ok, mala.codigo, mala.error], [false, 'no_permitida', 'no está']);
});

test('las rutinas de la persona se leen de /api/equipo/mio (tanda 12)', async () => {
  const fetchImpl = async (url) => (url === '/api/equipo/mio'
    ? new Response('{"ok":true,"personaId":"r1","reporte":null,"pregunta":{"abierta":true,"proyectos":[]}}')
    : new Response('{"ok":false,"codigo":"equipo_cerrado"}', { status: 403 }));
  const backend = crearBackendNube({ fetchImpl, alSinSesion: () => {} });
  const r = await backend.equipo.rutinas();
  assert.deepEqual([r.ok, r.personaId, r.pregunta.abierta], [true, 'r1', true]);
  const cerrado = crearBackendNube({ fetchImpl: async () => new Response('{"ok":false,"codigo":"equipo_cerrado"}', { status: 403 }), alSinSesion: () => {} });
  assert.deepEqual(await cerrado.equipo.rutinas().then((x) => [x.ok, x.codigo]), [false, 'equipo_cerrado']);
});
