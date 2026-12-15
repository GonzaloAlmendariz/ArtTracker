import test from 'node:test';
import assert from 'node:assert/strict';
import {
  URL_DESCARGA_APP, abrirConServidor, avisoServidor, cuandoSeSincronizo, fetchPorIpc, textoSinConexion, versionDesactualizada,
} from './servidor-escritorio.js';
import { crearBackendNube } from './backend-nube.js';

// 15 dic 2026, 3:40 p. m. en Lima (UTC-5).
const AHORA = new Date('2026-12-15T21:00:00.000Z');
const COPIA = { datos: { proyectos: [{ id: 'p1', nombre: 'De la copia' }] }, sincronizado: '2026-12-15T20:40:00.000Z' };

test('fetchPorIpc arma Response desde lo que devuelve el proceso principal', async () => {
  const pedidos = [];
  const fetchImpl = fetchPorIpc(async (ruta, opciones) => {
    pedidos.push({ ruta, opciones });
    if (opciones.headers['if-none-match']) return { status: 304, headers: { etag: '"v1"' }, body: '' };
    return { status: 200, headers: { etag: '"v1"', 'content-type': 'application/json' }, body: '{"ok":true}' };
  });
  const r = await fetchImpl('/api/datos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}', credentials: 'same-origin', keepalive: true });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('etag'), '"v1"');
  assert.deepEqual(await r.json(), { ok: true });
  assert.deepEqual(pedidos[0], { ruta: '/api/datos', opciones: { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' } });
  assert.equal((await fetchImpl('/api/datos', { headers: { 'if-none-match': '"v1"' } })).status, 304, '304 sin cuerpo');
});

test('fetchPorIpc: sin red rechaza como fetch; sin sesión responde 401', async () => {
  await assert.rejects(fetchPorIpc(async () => ({ error: 'sin_conexion' }))('/api/datos'), TypeError);
  assert.equal((await fetchPorIpc(async () => ({ error: 'no_conectado' }))('/api/datos')).status, 401);
});

test('versión: la app vieja no alcanza la mínima del servidor', () => {
  assert.equal(versionDesactualizada('1.0.0', '1.1.0'), true);
  assert.equal(versionDesactualizada('1.1.0', '1.1.0'), false);
  assert.equal(versionDesactualizada('1.10.0', '1.9.0'), false);
  assert.equal(versionDesactualizada('1.0.0', null), false, 'sin mínima no se bloquea');
});

// Un servidor falso detrás del IPC: /api/version y /api/datos.
function servidorIpc({ minima = '1.0.0', datos = { proyectos: [] }, caido = false, estadoDatos = 200 } = {}) {
  return async (ruta) => {
    if (caido) return { error: 'sin_conexion' };
    if (ruta === '/api/version') return { status: 200, headers: {}, body: JSON.stringify({ ok: true, minima, servida: minima }) };
    if (ruta === '/api/datos') {
      if (estadoDatos !== 200) return { status: estadoDatos, headers: {}, body: '{"ok":false,"error":"x"}' };
      return { status: 200, headers: { etag: '"v1"' }, body: JSON.stringify(datos) };
    }
    return { status: 404, headers: {}, body: '{}' };
  };
}

function abrir(opciones, { version = '1.0.0', copia = COPIA } = {}) {
  let sinSesion = false;
  const fetchImpl = fetchPorIpc(servidorIpc(opciones));
  const backend = crearBackendNube({ fetchImpl, alSinSesion: () => { sinSesion = true; }, alVersionVieja: () => {}, version });
  return abrirConServidor({ fetchImpl, backend, version, leerCopia: async () => copia, sinSesion: () => sinSesion });
}

test('conectado y al día: abre lo del servidor en modo normal', async () => {
  const r = await abrir({ datos: { proyectos: [{ id: 'p1', nombre: 'Del servidor' }] } });
  assert.equal(r.modo, 'servidor');
  assert.equal(r.datos.proyectos[0].nombre, 'Del servidor');
});

test('versión vieja: abre lo del servidor, pero en modo lectura con aviso de versión nueva', async () => {
  const r = await abrir({ minima: '2.0.0', datos: { proyectos: [{ id: 'p1', nombre: 'Del servidor' }] } }, { version: '1.0.0' });
  assert.equal(r.modo, 'version-vieja');
  const aviso = avisoServidor(r, AHORA);
  assert.equal(aviso.titulo, 'Hay una versión nueva de ArtTracker.');
  assert.equal(aviso.accion?.url ?? null, URL_DESCARGA_APP);
});

test('sin conexión: abre la copia local en solo lectura con la hora', async () => {
  const r = await abrir({ caido: true });
  assert.deepEqual({ modo: r.modo, motivo: r.motivo }, { modo: 'sin-conexion', motivo: 'red' });
  assert.equal(r.datos.proyectos[0].nombre, 'De la copia');
  assert.equal(avisoServidor(r, AHORA).titulo, 'Sin conexión. Datos de las 3:40 p. m.');
});

test('sesión vencida o servidor vacío: también la copia, con el motivo', async () => {
  assert.equal((await abrir({ estadoDatos: 401 })).motivo, 'sesion');
  assert.equal((await abrir({ estadoDatos: 404 })).motivo, 'vacio');
  assert.equal((await abrir({ estadoDatos: 500 })).motivo, 'error');
});

test('sin conexión y sin copia: la carga falla marcada como sin conexión (no se guarda nada)', async () => {
  await assert.rejects(abrir({ caido: true }, { copia: null }), (e) => e.sinConexion === true);
});

test('la hora de la copia, en hora de Lima', () => {
  assert.equal(cuandoSeSincronizo('2026-12-15T20:40:00.000Z', AHORA), 'las 3:40 p. m.');
  assert.equal(cuandoSeSincronizo('2026-12-15T18:05:00.000Z', AHORA), 'la 1:05 p. m.');
  assert.equal(cuandoSeSincronizo('2026-12-15T14:00:00.000Z', AHORA), 'las 9:00 a. m.');
  assert.equal(textoSinConexion('2026-12-12T20:40:00.000Z', AHORA), 'Sin conexión. Datos del 12 dic a las 3:40 p. m.');
  assert.equal(textoSinConexion('2025-12-12T20:40:00.000Z', AHORA), 'Sin conexión. Datos del 12 dic de 2025 a las 3:40 p. m.');
  // 11 p. m. en Lima del 15 = 04:00 UTC del 16: sigue siendo «hoy» en Lima.
  assert.equal(cuandoSeSincronizo('2026-12-16T04:00:00.000Z', new Date('2026-12-16T04:30:00.000Z')), 'las 11:00 p. m.');
  assert.equal(textoSinConexion(null, AHORA), 'Sin conexión.');
});

test('en modo servidor no hay aviso', () => {
  assert.equal(avisoServidor({ modo: 'servidor' }), null);
  assert.equal(avisoServidor(null), null);
});
