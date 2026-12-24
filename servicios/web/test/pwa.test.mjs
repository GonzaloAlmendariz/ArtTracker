import test from 'node:test';
import assert from 'node:assert/strict';
import { serviceWorker } from '../../../app/pwa/plugin.js';

// Ejecuta el service worker generado con un «self» falso y devuelve su manejador de fetch.
function cargarSw(codigo) {
  const oyentes = {};
  const self = { location: { origin: 'https://arttracker.ejemplo.com' }, addEventListener: (tipo, fn) => { oyentes[tipo] = fn; } };
  new Function('self', 'caches', 'fetch', codigo)(self, { match: async () => null }, async () => null);
  return oyentes;
}
const pedido = (ruta, { method = 'GET', mode = 'cors' } = {}) => ({ url: `https://arttracker.ejemplo.com${ruta}`, method, mode });

test('el service worker nunca responde por /api, /mcp ni escrituras', () => {
  const { fetch: alPedir } = cargarSw(serviceWorker('v1', ['./assets/index.js']));
  for (const req of [pedido('/api/datos'), pedido('/api/v1/hoy'), pedido('/mcp'), pedido('/cdn-cgi/access/login'), pedido('/assets/index.js', { method: 'PUT' })]) {
    let respondio = false;
    alPedir({ request: req, respondWith: () => { respondio = true; } });
    assert.equal(respondio, false, `${req.method} ${req.url}`);
  }
  let respondio = false;
  alPedir({ request: pedido('/assets/index.js'), respondWith: () => { respondio = true; } });
  assert.equal(respondio, true, 'los archivos de la app sí salen de la caché');
});

test('cada build usa su propia caché y lista la app', () => {
  const codigo = serviceWorker('abc', ['./assets/a.js']);
  assert.match(codigo, /arttracker-app-abc/);
  assert.match(codigo, /"\.\/","\.\/assets\/a\.js"/);
});

// Avisos con la app cerrada: el aviso llega vacío y el texto se pide con la sesión.
function swConAvisos({ ventanas = [], respuesta, agente = 'Mozilla/5.0 Chrome/140 Safari/537' }) {
  const oyentes = {};
  const hecho = { mostrados: [], abiertas: [], bajas: 0 };
  const self = {
    location: { origin: 'https://arttracker.ejemplo.com' },
    navigator: { userAgent: agente },
    addEventListener: (tipo, fn) => { oyentes[tipo] = fn; },
    clients: { matchAll: async () => ventanas, openWindow: async (url) => hecho.abiertas.push(url) },
    registration: {
      showNotification: async (titulo, o) => { hecho.mostrados.push([titulo, o.body]); },
      pushManager: { getSubscription: async () => ({ unsubscribe: async () => { hecho.bajas += 1; } }) },
    },
  };
  new Function('self', 'caches', 'fetch', serviceWorker('v1', []))(self, {}, respuesta);
  const lanzar = async (tipo, evento = {}) => { let espera; oyentes[tipo]({ ...evento, waitUntil: (p) => { espera = p; } }); await espera; };
  return { hecho, lanzar };
}
const conAviso = async () => Response.json({ ok: true, aviso: { titulo: 'Ana', cuerpo: 'Mensaje nuevo', ruta: '/equipo/chat?canal=d', etiqueta: 'd' } });

test('un aviso muestra lo que dice el servidor; sin conexión, el general; sin sesión, se da de baja', async () => {
  const bien = swConAvisos({ respuesta: conAviso });
  await bien.lanzar('push');
  assert.deepEqual(bien.hecho.mostrados, [['Ana', 'Mensaje nuevo']]);
  const sinRed = swConAvisos({ respuesta: async () => { throw new Error('red'); } });
  await sinRed.lanzar('push');
  assert.deepEqual(sinRed.hecho.mostrados, [['ArtTracker', 'Mensaje nuevo']]);
  const sinSesion = swConAvisos({ respuesta: async () => new Response('', { status: 401 }) });
  await sinSesion.lanzar('push');
  assert.equal(sinSesion.hecho.bajas, 1);
});

test('con la app a la vista no avisa, salvo en Safari, que lo exige', async () => {
  const ventanas = [{ focused: true, url: 'https://arttracker.ejemplo.com/#/hoy' }];
  const chrome = swConAvisos({ ventanas, respuesta: conAviso });
  await chrome.lanzar('push');
  assert.equal(chrome.hecho.mostrados.length, 0);
  const safari = swConAvisos({ ventanas, respuesta: conAviso, agente: 'Mozilla/5.0 (iPhone) Version/18 Safari/605' });
  await safari.lanzar('push');
  assert.equal(safari.hecho.mostrados.length, 1);
});

test('tocar el aviso abre su conversación, en la app abierta o en una nueva', async () => {
  const notification = { close() {}, data: { ruta: '/equipo/chat?canal=d' } };
  const nueva = swConAvisos({ respuesta: conAviso });
  await nueva.lanzar('notificationclick', { notification });
  assert.deepEqual(nueva.hecho.abiertas, ['./?aviso#/equipo/chat?canal=d']);
  const recibido = [];
  const abierta = swConAvisos({ respuesta: conAviso, ventanas: [{ url: 'https://arttracker.ejemplo.com/#/hoy', postMessage: (m) => recibido.push(m), focus: async () => {} }] });
  await abierta.lanzar('notificationclick', { notification });
  assert.deepEqual(recibido, [{ tipo: 'abrir-aviso', ruta: '/equipo/chat?canal=d' }]);
});
