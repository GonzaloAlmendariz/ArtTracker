import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { AlmacenArtTracker, bucketDO, nucleoAlmacen } from '../src/almacen-do.js';
import { CLAVE_DATOS, escribir, leer, listarRespaldos } from '../src/datos.js';

// ctx.storage.sql sobre node:sqlite: exec(q, ...v) → { toArray() }.
const sqlFalso = () => {
  const db = new DatabaseSync(':memory:');
  return { exec: (q, ...v) => { const filas = db.prepare(q).all(...v); return { toArray: () => filas }; } };
};

// Un namespace de Durable Objects en memoria: un solo objeto por nombre.
const espacioFalso = () => {
  const objetos = new Map();
  return {
    idFromName: (nombre) => nombre,
    get: (id) => {
      if (!objetos.has(id)) objetos.set(id, new AlmacenArtTracker({ storage: { sql: sqlFalso() } }));
      const objeto = objetos.get(id);
      return { fetch: (url, init) => objeto.fetch(new Request(url, init)) };
    },
  };
};

const cartera = (nombre) => JSON.stringify({ proyectos: [{ id: 'p1', nombre }] });

test('el almacén crea, lee y respeta el etag como R2', async () => {
  const bucket = bucketDO(espacioFalso());
  assert.equal(await leer(bucket), null);
  const creado = await escribir(bucket, cartera('Alfa'), { crear: true });
  assert.equal(creado.ok, true);
  assert.equal((await escribir(bucket, cartera('Otra'), { crear: true })).estado, 412, 'crear dos veces no pisa');
  const leido = await leer(bucket);
  assert.equal(JSON.parse(leido.texto).proyectos[0].nombre, 'Alfa');
  assert.equal(leido.etag, creado.etag);
  const nuevo = await escribir(bucket, cartera('Beta'), { etag: leido.etag });
  assert.equal(nuevo.ok, true);
  assert.equal((await escribir(bucket, cartera('Gamma'), { etag: leido.etag })).estado, 412, 'etag viejo no escribe');
  assert.equal((await escribir(bucket, cartera('Gamma'), { etag: '"humo-nunca-coincide"' })).estado, 412);
  assert.equal(JSON.parse((await leer(bucket)).texto).proyectos[0].nombre, 'Beta');
  const respaldos = await listarRespaldos(bucket);
  assert.equal(respaldos.length, 1, 'el primer guardado de la hora deja respaldo');
});

test('un documento de varios MB se parte en trozos y vuelve igual', async () => {
  const bucket = bucketDO(espacioFalso());
  const grande = JSON.stringify({ proyectos: [{ id: 'p1', nombre: 'Ñandú ✓ '.repeat(400000) }] });
  assert.ok(grande.length > 3 * 1024 * 1024);
  assert.equal((await escribir(bucket, grande, { crear: true })).ok, true);
  assert.equal((await bucket.get(CLAVE_DATOS)).size, new TextEncoder().encode(grande).length);
  assert.equal((await leer(bucket)).texto, grande);
});

test('un emoji justo donde se parte el texto vuelve entero', async () => {
  const bucket = bucketDO(espacioFalso());
  const largo = 512 * 1024;
  for (const antes of [largo - 1, largo, 2 * largo - 2, 2 * largo - 1]) {
    const texto = `${'x'.repeat(antes)}👍${'y'.repeat(largo)}`;
    await bucket.put('prueba', texto); // eslint-disable-line no-await-in-loop
    assert.ok((await (await bucket.get('prueba')).text()) === texto, `emoji en ${antes}`); // eslint-disable-line no-await-in-loop
  }
});

test('list pagina por prefijo y la retención poda lo viejo', () => {
  let reloj = Date.UTC(2026, 0, 1);
  const nucleo = nucleoAlmacen(sqlFalso(), { ahora: () => reloj });
  nucleo.put('respaldos/viejo.json', '{}');
  reloj += 91 * 86400000;
  for (let i = 0; i < 3; i += 1) nucleo.put(`respaldos/r${i}.json`, '{}');
  nucleo.put('otro/x.json', '{}');
  assert.equal(nucleo.get('respaldos/viejo.json'), null, 'pasados 90 días se borra');
  const primera = nucleo.list({ prefijo: 'respaldos/', limite: 2 });
  assert.deepEqual(primera.objetos.map((o) => o.clave), ['respaldos/r0.json', 'respaldos/r1.json']);
  const segunda = nucleo.list({ prefijo: 'respaldos/', desde: primera.siguiente, limite: 2 });
  assert.deepEqual(segunda.objetos.map((o) => o.clave), ['respaldos/r2.json']);
  assert.equal(segunda.siguiente, null);
  assert.ok(nucleo.get('otro/x.json'), 'lo que no es respaldo ni operación no se poda');
});
