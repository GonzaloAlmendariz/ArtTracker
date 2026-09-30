const test = require('node:test');
const assert = require('node:assert/strict');
const { createReporteRemoto, direccionServicio } = require('./reporte-remoto.cjs');

const CLAVE = 'una-clave-larga-del-dueno';

function montar(responder) {
  let archivo = '';
  const pedidos = [];
  const remoto = createReporteRemoto({
    leer: async () => archivo,
    escribir: async (texto) => { archivo = texto; },
    cifrar: (texto) => `c:${texto}`,
    descifrar: (texto) => texto.slice(2),
    fetchImpl: async (url, opciones) => {
      pedidos.push({ url, ...opciones });
      const [estado, cuerpo] = responder(url, opciones);
      return new Response(JSON.stringify(cuerpo), { status: estado });
    },
  });
  return { remoto, pedidos, archivo: () => archivo };
}

test('solo acepta https, o http en esta misma máquina', () => {
  assert.equal(direccionServicio('https://reporte.ejemplo.workers.dev/'), 'https://reporte.ejemplo.workers.dev');
  assert.equal(direccionServicio('http://localhost:8787'), 'http://localhost:8787');
  assert.equal(direccionServicio('http://reporte.ejemplo.com'), null);
  assert.equal(direccionServicio('https://u:p@x.com'), null);
  assert.equal(direccionServicio('ftp://x.com'), null);
});

test('conectar prueba la clave y la guarda cifrada', async () => {
  const { remoto, pedidos, archivo } = montar(() => [200, { ok: true, avisoTelefono: false }]);
  const res = await remoto.conectar({ url: 'https://r.test', clave: CLAVE });
  assert.equal(res.ok, true);
  assert.equal(pedidos[0].headers.authorization, `Bearer ${CLAVE}`);
  assert.equal(JSON.parse(archivo()).clave, `c:${CLAVE}`);
  assert.deepEqual(await remoto.estado(), { configurado: true, url: 'https://r.test' });
});

test('una clave rechazada no se guarda', async () => {
  const { remoto, archivo } = montar(() => [401, { ok: false }]);
  const res = await remoto.conectar({ url: 'https://r.test', clave: CLAVE });
  assert.deepEqual(res, { ok: false, error: 'La clave del servicio no es correcta.' });
  assert.equal(archivo(), '');
  assert.equal((await remoto.conectar({ url: 'https://r.test', clave: 'corta' })).ok, false);
});

test('publica hojas y trae reportes con la clave guardada', async () => {
  const { remoto, pedidos } = montar((url) => [200, url.includes('reportes') ? { ok: true, reportes: [{ fecha: '2026-09-29' }] } : { ok: true }]);
  assert.equal((await remoto.publicar({ hojas: [] })).ok, false, 'sin conexión no publica');
  await remoto.conectar({ url: 'https://r.test', clave: CLAVE });
  await remoto.publicar({ hojas: [{ fecha: '2026-09-29' }], quitar: ['2026-10-04', 'mal'] });
  const put = pedidos.find((p) => p.method === 'PUT');
  assert.deepEqual(JSON.parse(put.body).quitar, ['2026-10-04']);
  await remoto.leerAvisos('2026-09-22');
  assert.match(pedidos.at(-1).url, /\/api\/dueno\/avisos\?desde=2026-09-22$/);
  const res = await remoto.leerReportes('2026-09-22');
  assert.equal(res.reportes.length, 1);
  assert.match(pedidos.at(-1).url, /desde=2026-09-22$/);
  await remoto.olvidar();
  assert.equal((await remoto.estado()).configurado, false);
});
