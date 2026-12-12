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
