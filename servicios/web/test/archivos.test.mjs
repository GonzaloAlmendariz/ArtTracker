// Archivos que se entregan por la app (21 dic): POST /api/archivos y GET /api/archivos/<id>.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { _olvidarLlaves } from '../src/acceso.js';
import { aBase64, deBase64 } from '../src/archivos.js';
import { r2Falso } from './r2-falso.mjs';

const EQUIPO = 'equipo-prueba';
const AUD = 'aud-prueba';
const EDITOR = 'editor@ejemplo.com';
const ANA = 'ana@ejemplo.org';
const BETO = 'beto@ejemplo.org';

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
async function pedir(env, ruta, { correo = EDITOR, metodo = 'GET', cuerpo, cabeceras = {} } = {}) {
  const headers = new Headers({ 'x-arttracker-version': VERSION_SERVIDA, ...cabeceras });
  headers.set('cf-access-jwt-assertion', await firmar(correo));
  const body = cuerpo === undefined ? undefined : (cuerpo instanceof Uint8Array ? cuerpo : JSON.stringify(cuerpo));
  if (cuerpo !== undefined && !(cuerpo instanceof Uint8Array)) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(`https://arttracker.ejemplo.com${ruta}`, { method: metodo, headers, body }), env);
}
const subir = (env, correo, bytes, { nombre = 'base_limpia.xlsx', proyecto = 'p1', entregable = 'e1', cabeceras = {} } = {}) => pedir(env, `/api/archivos?proyecto=${proyecto}&entregable=${entregable}`, {
  metodo: 'POST', correo, cuerpo: bytes,
  cabeceras: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'x-nombre': encodeURIComponent(nombre), ...cabeceras },
});

const datos = (equipoAbierto = true) => ({
  version: 8,
  proyectos: [
    { id: 'p1', nombre: 'Estudio Alfa', estado: 'en_curso', entregables: [{ id: 'e1', nombre: 'Base', fecha: '2027-01-20', estado: 'en_curso', responsableIds: ['r-ana'] }] },
    { id: 'p2', nombre: 'Estudio Beta', estado: 'en_curso', entregables: [{ id: 'e2', nombre: 'Informe', fecha: '2027-01-25', estado: 'en_curso', responsableIds: ['r-beto'] }] },
  ],
  responsables: [
    { id: 'r-ana', nombre: 'Ana', correo: ANA, estado: 'activo' },
    { id: 'r-beto', nombre: 'Beto', correo: BETO, estado: 'activo' },
  ],
  ajustes: { espacio: { equipoAbierto } },
});
async function preparar(equipoAbierto = true) {
  _olvidarLlaves();
  const env = { ACCESS_EQUIPO: EQUIPO, ACCESS_AUD: AUD, EDITORES: EDITOR, DATOS: r2Falso() };
  const r = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: datos(equipoAbierto), cabeceras: { 'if-none-match': '*' } });
  assert.ok(r.ok, await r.text());
  return env;
}

test('base64 de ida y vuelta, también con bytes altos y archivos largos', () => {
  const bytes = new Uint8Array(100_000).map((_, i) => (i * 7919) % 256);
  assert.deepEqual(deBase64(aBase64(bytes)), bytes);
});

test('quien participa sube un archivo, lo envía con la versión y coordinación lo descarga igual', async () => {
  const env = await preparar();
  const bytes = new Uint8Array(5000).map((_, i) => i % 251);
  const r = await subir(env, ANA, bytes, { nombre: 'Limpieza «V2».qmd' });
  assert.equal(r.status, 200, await r.clone().text());
  const { archivo } = await r.json();
  assert.match(archivo.id, /^ad-/);
  assert.equal(archivo.nombre, 'Limpieza «V2».qmd');
  assert.equal(archivo.bytes, 5000);
  assert.equal(archivo.subidoPor, 'r-ana');

  const op = await pedir(env, '/api/equipo/operaciones', {
    metodo: 'POST', correo: ANA,
    cuerpo: { operaciones: [{ op: 'equipo.enviar_version', args: { proyectoId: 'p1', entregableId: 'e1', adjuntos: [archivo], cambios: 'Base y script' } }] },
  });
  assert.equal(op.status, 200, await op.clone().text());
  const leidos = await (await pedir(env, '/api/datos')).json();
  const ronda = leidos.proyectos[0].entregables[0].rondas[0];
  assert.equal(ronda.adjuntos[0].id, archivo.id);
  assert.equal(ronda.cambios, 'Base y script');

  const d = await pedir(env, `/api/archivos/${archivo.id}`);
  assert.equal(d.status, 200);
  assert.equal(d.headers.get('content-type'), 'application/octet-stream');
  assert.match(d.headers.get('content-disposition'), /^attachment; filename="Limpieza _V2_.qmd"; filename\*=UTF-8''Limpieza%20%C2%ABV2%C2%BB\.qmd$/);
  assert.deepEqual(new Uint8Array(await d.arrayBuffer()), bytes);
  // Quien la envió también la vuelve a bajar.
  assert.equal((await pedir(env, `/api/archivos/${archivo.id}`, { correo: ANA })).status, 200);
});

test('nadie sube ni baja en proyectos en que no participa', async () => {
  const env = await preparar();
  assert.equal((await subir(env, BETO, new Uint8Array([1, 2, 3]))).status, 403);
  const { archivo } = await (await subir(env, ANA, new Uint8Array([1, 2, 3]))).json();
  assert.equal((await pedir(env, `/api/archivos/${archivo.id}`, { correo: BETO })).status, 403);
});

test('con la app cerrada al equipo, el equipo no sube; coordinación sí', async () => {
  const env = await preparar(false);
  const r = await subir(env, ANA, new Uint8Array([1]));
  assert.equal(r.status, 403);
  assert.equal((await r.json()).codigo, 'equipo_cerrado');
  assert.equal((await subir(env, EDITOR, new Uint8Array([1]))).status, 200);
});

test('rechaza lo vacío, lo muy grande, sin nombre, de otro sitio o a un producto que no existe', async () => {
  const env = await preparar();
  assert.equal((await subir(env, ANA, new Uint8Array(0))).status, 400);
  assert.equal((await subir(env, ANA, new Uint8Array([1]), { nombre: '' })).status, 400);
  assert.equal((await subir(env, ANA, new Uint8Array([1]), { entregable: 'no-existe' })).status, 404);
  assert.equal((await subir(env, ANA, new Uint8Array([1]), { cabeceras: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  const grande = await subir(env, ANA, new Uint8Array(20 * 1024 * 1024 + 1));
  assert.equal(grande.status, 413);
  assert.equal((await grande.json()).codigo, 'muy_grande');
  assert.equal((await pedir(env, '/api/archivos/ad-noexiste000')).status, 404);
});

test('enviar con un archivo que no se reconoce falla y no abre la ronda', async () => {
  const env = await preparar();
  const op = await pedir(env, '/api/equipo/operaciones', {
    metodo: 'POST', correo: ANA,
    cuerpo: { operaciones: [{ op: 'equipo.enviar_version', args: { proyectoId: 'p1', entregableId: 'e1', adjuntos: [{ id: 'otro', nombre: 'x' }] } }] },
  });
  assert.equal(op.status, 422);
  const leidos = await (await pedir(env, '/api/datos')).json();
  assert.equal(leidos.proyectos[0].entregables[0].rondas, undefined);
});

test('un archivo subido para un producto no se entrega en otro', async () => {
  const env = await preparar();
  const { archivo } = await (await subir(env, EDITOR, new Uint8Array([1, 2, 3]), { nombre: 'Base.xlsx', proyecto: 'p2', entregable: 'e2' })).json();
  const op = await pedir(env, '/api/equipo/operaciones', {
    metodo: 'POST', correo: ANA,
    cuerpo: { operaciones: [{ op: 'equipo.enviar_version', args: { proyectoId: 'p1', entregableId: 'e1', adjuntos: [archivo] } }] },
  });
  assert.equal(op.status, 409);
  assert.match(await op.text(), /Base\.xlsx.*se subió para otro producto/);
  const leidos = await (await pedir(env, '/api/datos')).json();
  assert.equal(leidos.proyectos[0].entregables[0].rondas, undefined);
});

test('una entrega se baja completa en un zip, con los mismos permisos', async () => {
  const env = await preparar();
  const uno = new Uint8Array(3000).map((_, i) => i % 256);
  const a = (await (await subir(env, ANA, uno, { nombre: 'base.xlsx' })).json()).archivo;
  const b = (await (await subir(env, ANA, new Uint8Array([9, 8, 7]), { nombre: 'base.xlsx' })).json()).archivo;
  const ruta = `/api/archivos/zip?ids=${a.id},${b.id}&nombre=${encodeURIComponent('1er entregable: base')}`;
  const r = await pedir(env, ruta, { correo: ANA });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-disposition'), /filename="1er entregable base\.zip"/);
  const zip = Buffer.from(await r.arrayBuffer());
  assert.equal(zip.length, Number(r.headers.get('content-length')));
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  assert.ok(zip.includes(Buffer.from(uno)));
  assert.ok(zip.includes('base (2).xlsx'), 'el nombre repetido no pisa al primero');

  assert.equal((await pedir(env, ruta, { correo: BETO })).status, 403);
  const deBeto = (await (await subir(env, BETO, new Uint8Array([1]), { proyecto: 'p2', entregable: 'e2' })).json()).archivo;
  assert.equal((await pedir(env, `/api/archivos/zip?ids=${a.id},${deBeto.id}`, { correo: ANA })).status, 403, 'basta uno ajeno para negarlo');
  assert.equal((await pedir(env, '/api/archivos/zip')).status, 400);
  assert.equal((await pedir(env, `/api/archivos/zip?ids=${a.id},ad-noexiste000`)).status, 404);
  assert.equal((await pedir(env, `/api/archivos/zip?ids=${Array.from({ length: 13 }, (_, i) => `ad-abcdefgh${i}`).join(',')}`)).status, 400);
});

test('una clave que lee ve las entregas y las baja, pero no sube; queda registrado', async () => {
  const env = await preparar();
  const { archivo } = await (await subir(env, ANA, new Uint8Array([1, 2, 3]))).json();
  const otro = (await (await subir(env, ANA, new Uint8Array([4]), { nombre: 'script.qmd' })).json()).archivo;
  await pedir(env, '/api/equipo/operaciones', {
    metodo: 'POST', correo: ANA,
    cuerpo: { operaciones: [{ op: 'equipo.enviar_version', args: { proyectoId: 'p1', entregableId: 'e1', adjuntos: [archivo, otro], cambios: 'Base y script' } }] },
  });
  const { clave } = await (await pedir(env, '/api/claves', { metodo: 'POST', cuerpo: { nombre: 'Agente', alcance: ['leer'] } })).json();
  const conClave = (ruta, opciones = {}) => worker.fetch(new Request(`https://arttracker.ejemplo.com${ruta}`, { headers: { authorization: `Bearer ${clave}` }, ...opciones }), env);

  const [entrega, ...resto] = await (await conClave('/api/v1/entregas')).json();
  assert.equal(resto.length, 0);
  assert.equal(entrega.enviadoPor, 'Ana');
  assert.equal(entrega.resultado, null);
  assert.deepEqual(entrega.archivos.map((x) => x.nombre), ['base_limpia.xlsx', 'script.qmd']);
  assert.deepEqual(await (await conClave('/api/v1/entregas?proyecto=p2')).json(), []);

  const uno = await conClave(entrega.archivos[0].url);
  assert.deepEqual(new Uint8Array(await uno.arrayBuffer()), new Uint8Array([1, 2, 3]));
  const zip = await conClave(entrega.zip);
  assert.equal(zip.status, 200);
  assert.match(zip.headers.get('content-disposition'), /Base\.zip/);
  await zip.arrayBuffer();

  assert.equal((await conClave(`/api/v1/archivos/${archivo.id}`, { method: 'DELETE' })).status, 405);
  assert.equal((await conClave('/api/v1/archivos?proyecto=p1&entregable=e1', { method: 'POST', body: '{}' })).status, 403);
  for (const ruta of ['/api/v1/entregas', entrega.archivos[0].url, entrega.zip]) {
    const r = await worker.fetch(new Request(`https://arttracker.ejemplo.com${ruta}`), env);
    assert.equal(r.status, 401);
  }
  const { actividad } = await (await pedir(env, '/api/actividad')).json();
  assert.ok(actividad.some((x) => x.accion === 'archivo_descargado' && x.quien?.nombre === 'Agente'));
});
