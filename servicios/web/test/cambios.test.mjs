// POST /api/cambios: guardar por cambios pequeños que el servidor fusiona.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { generarToken, hashToken } from '../src/enlaces.js';
import { CLAVE_DATOS } from '../src/datos.js';
import { r2Falso } from './r2-falso.mjs';
import { carteraFicticia } from '../../../app/src/lib/fixtures/cartera-ficticia.js';
import { migrarDatos } from '../../../app/src/lib/domain.js';
import { calcularCambios } from '../../../app/src/lib/cambios.js';

const TOKEN_DUENO = generarToken();
const DUENO = 'dueno@ejemplo.com';
const worker = crearWorker();
const BASE = 'https://arttracker.ejemplo.com';

const entorno = async () => ({
  ENLACE_DUENO_HASH: await hashToken(TOKEN_DUENO),
  SESION_FIRMA: 'f'.repeat(48),
  EDITORES: DUENO,
  DATOS: r2Falso(),
  ASSETS: { fetch: async () => new Response('<!doctype html>app') },
});

function pedir(env, ruta, { metodo = 'GET', cuerpo, cookie, cabeceras = {} } = {}) {
  const headers = new Headers({ 'sec-fetch-site': 'same-origin', 'cf-connecting-ip': '1.1.1.1', 'x-arttracker-version': VERSION_SERVIDA, ...cabeceras });
  if (cookie) headers.set('cookie', cookie);
  if (cuerpo !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(`${BASE}${ruta}`, {
    method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  }), env);
}
const entrar = async (env, token) => {
  const r = await pedir(env, '/api/entrar', { metodo: 'POST', cuerpo: { token } });
  assert.equal(r.status, 200);
  return (r.headers.get('set-cookie') ?? '').split(';')[0];
};
const cartera = () => {
  const d = migrarDatos(carteraFicticia());
  d.responsables = d.responsables.map((r) => ({ ...r, correo: { 'r-fic-ana': DUENO, 'r-fic-carla': 'carla@ejemplo.com' }[r.id] ?? null }));
  return d;
};
async function preparar() {
  const env = await entorno();
  const dueno = await entrar(env, TOKEN_DUENO);
  const inicial = cartera();
  const subida = await pedir(env, '/api/datos', { metodo: 'PUT', cookie: dueno, cuerpo: inicial, cabeceras: { 'if-none-match': '*' } });
  assert.equal(subida.status, 200);
  // Lo que la app tiene tras leer: el JSON tal cual se guardó.
  const leido = await pedir(env, '/api/datos', { cookie: dueno });
  return { env, dueno, base: await leido.json(), etag: leido.headers.get('etag') };
}
const vigente = async (env) => JSON.parse(await (await env.DATOS.get(CLAVE_DATOS)).text());
const enviar = (env, cookie, cuerpo, cabeceras) => pedir(env, '/api/cambios', { metodo: 'POST', cookie, cuerpo, cabeceras });

test('con la versión vigente aplica directo y no devuelve los datos', async () => {
  const { env, dueno, base, etag } = await preparar();
  const nuevo = structuredClone(base);
  nuevo.proyectos[0].nombre = 'Renombrado';
  const r = await enviar(env, dueno, { base: etag, cambios: calcularCambios(base, nuevo) });
  assert.equal(r.status, 200);
  const cuerpo = await r.json();
  assert.equal(cuerpo.ok, true);
  assert.equal(cuerpo.fusionado, false);
  assert.equal('datos' in cuerpo, false);
  assert.deepEqual(cuerpo.descartados, []);
  assert.notEqual(cuerpo.version, etag);
  assert.equal(r.headers.get('etag'), cuerpo.version);
  assert.deepEqual(await vigente(env), nuevo);
});

test('dos escritores con la misma base que cambian cosas distintas: quedan los dos', async () => {
  const { env, dueno, base, etag } = await preparar();
  const carla = await entrar(env, (await (await pedir(env, '/api/enlaces', { metodo: 'POST', cookie: dueno, cuerpo: { personaId: 'r-fic-carla', editor: true } })).json()).url.split('#')[1]);
  const deA = structuredClone(base);
  deA.proyectos[0].nombre = 'Cambio de A';
  const deC = structuredClone(base);
  deC.bitacora = [...deC.bitacora, { id: 'b-de-c', proyectoId: base.proyectos[1].id, tipo: 'avance', texto: 'Nota de C', fecha: '2026-12-15' }];
  const [rA, rC] = await Promise.all([
    enviar(env, dueno, { base: etag, cambios: calcularCambios(base, deA) }),
    enviar(env, carla, { base: etag, cambios: calcularCambios(base, deC) }),
  ]);
  assert.equal(rA.status, 200);
  assert.equal(rC.status, 200);
  const [cA, cC] = [await rA.json(), await rC.json()];
  assert.equal([cA.fusionado, cC.fusionado].filter(Boolean).length, 1, 'el segundo se fusiona');
  const final = await vigente(env);
  assert.equal(final.proyectos[0].nombre, 'Cambio de A');
  assert.ok(final.bitacora.some((e) => e.id === 'b-de-c'));
  const fusion = cA.fusionado ? cA : cC;
  assert.deepEqual(fusion.datos, final, 'la respuesta fusionada trae lo vigente');
  // La versión devuelta es la vigente.
  const ultima = cA.fusionado ? cA.version : cC.version;
  assert.equal((await pedir(env, '/api/datos', { cookie: dueno, cabeceras: { 'if-none-match': ultima } })).status, 304);
});

test('uno borra lo que el otro edita: no se rompe y descartados lo dice', async () => {
  const { env, dueno, base, etag } = await preparar();
  const borrado = base.bitacora[0].id;
  const sinEntrada = structuredClone(base);
  sinEntrada.bitacora = sinEntrada.bitacora.filter((e) => e.id !== borrado);
  assert.equal((await enviar(env, dueno, { base: etag, cambios: calcularCambios(base, sinEntrada) })).status, 200);
  const editada = structuredClone(base);
  editada.bitacora[0].texto = 'Edición sobre algo borrado';
  editada.proyectos[0].nombre = 'Esto sí queda';
  const r = await enviar(env, dueno, { base: etag, cambios: calcularCambios(base, editada) });
  assert.equal(r.status, 200);
  const cuerpo = await r.json();
  assert.equal(cuerpo.fusionado, true);
  assert.equal(cuerpo.descartados.length, 1);
  assert.deepEqual(cuerpo.descartados[0].ruta, ['bitacora', { id: borrado }, 'texto']);
  const final = await vigente(env);
  assert.ok(!final.bitacora.some((e) => e.id === borrado));
  assert.equal(final.proyectos[0].nombre, 'Esto sí queda');
});

test('si otro guarda entre la lectura y la escritura, reintenta sobre lo nuevo', async () => {
  const { env, dueno, base, etag } = await preparar();
  const put = env.DATOS.put.bind(env.DATOS);
  let colado = false;
  env.DATOS.put = async (clave, texto, opciones) => {
    if (clave === CLAVE_DATOS && !colado) {
      colado = true;
      const otro = structuredClone(base);
      otro.proyectos[1].nombre = 'Se coló';
      await put(clave, JSON.stringify(otro));
    }
    return put(clave, texto, opciones);
  };
  const nuevo = structuredClone(base);
  nuevo.proyectos[0].nombre = 'Mío';
  const r = await enviar(env, dueno, { base: etag, cambios: calcularCambios(base, nuevo) });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).fusionado, true);
  const final = await vigente(env);
  assert.equal(final.proyectos[0].nombre, 'Mío');
  assert.equal(final.proyectos[1].nombre, 'Se coló');
});

test('versión vieja (426), no editor (403), otro origen, no JSON, método y forma no válida', async () => {
  const { env, dueno, base, etag } = await preparar();
  const nuevo = structuredClone(base);
  nuevo.proyectos[0].nombre = 'No debería guardarse';
  const cuerpo = { base: etag, cambios: calcularCambios(base, nuevo) };
  const vieja = await enviar(env, dueno, cuerpo, { 'x-arttracker-version': '0.0.1' });
  assert.equal(vieja.status, 426);
  assert.equal((await vieja.json()).codigo, 'version_vieja');
  const lector = await entrar(env, (await (await pedir(env, '/api/enlaces', { metodo: 'POST', cookie: dueno, cuerpo: { personaId: 'r-fic-carla' } })).json()).url.split('#')[1]);
  assert.equal((await enviar(env, lector, cuerpo)).status, 403);
  assert.equal((await enviar(env, dueno, cuerpo, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await enviar(env, dueno, cuerpo, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await pedir(env, '/api/cambios', { cookie: dueno })).status, 405);
  assert.equal((await enviar(env, undefined, cuerpo)).status, 401);
  assert.equal((await enviar(env, dueno, { base: etag, cambios: [{ op: 'poner', ruta: ['__proto__', 'x'], valor: 1 }] })).status, 400);
  assert.equal((await enviar(env, dueno, { base: etag, cambios: 'todo' })).status, 400);
  const grande = { base: etag, cambios: [{ op: 'poner', ruta: ['relleno'], valor: 'x'.repeat(4 * 1024 * 1024 + 10) }] };
  assert.equal((await enviar(env, dueno, grande)).status, 413);
  assert.equal((await vigente(env)).proyectos[0].nombre, base.proyectos[0].nombre);
});

test('sin datos en el servidor pide la primera subida completa', async () => {
  const env = await entorno();
  const dueno = await entrar(env, TOKEN_DUENO);
  const r = await enviar(env, dueno, { base: null, cambios: [{ op: 'poner', ruta: ['x'], valor: 1 }] });
  assert.equal(r.status, 409);
});

test('cada guardado por cambios deja una entrada de actividad con quién, resumen y objetivo', async () => {
  const { env, dueno, base, etag } = await preparar();
  const nuevo = structuredClone(base);
  nuevo.proyectos[0].nombre = 'Uno';
  nuevo.proyectos[1].nombre = 'Dos';
  nuevo.proyectos[2].nombre = 'Tres';
  nuevo.bitacora = nuevo.bitacora.slice(1);
  assert.equal((await enviar(env, dueno, { base: etag, cambios: calcularCambios(base, nuevo) })).status, 200);
  const { actividad } = await (await pedir(env, '/api/actividad', { cookie: dueno })).json();
  const entrada = actividad.find((e) => e.accion === 'cambios');
  assert.ok(entrada);
  assert.equal(entrada.canal, 'guardado');
  assert.deepEqual(entrada.quien, { correo: DUENO, personaId: 'r-fic-ana', nombre: 'Ana Ficticia' });
  assert.equal(entrada.resumen, '3 cambios en proyectos, 1 en bitacora');
  assert.deepEqual(entrada.objetivo, { tipo: 'proyectos', id: base.proyectos[0].id });
});

test('GET /api/datos con If-None-Match responde 304 si no cambió', async () => {
  const { env, dueno, etag } = await preparar();
  const r = await pedir(env, '/api/datos', { cookie: dueno, cabeceras: { 'if-none-match': etag } });
  assert.equal(r.status, 304);
  assert.equal(r.headers.get('etag'), etag);
  assert.equal((await pedir(env, '/api/datos', { cookie: dueno, cabeceras: { 'if-none-match': '"otra"' } })).status, 200);
});

test('el módulo principal del Worker solo exporta funciones y clases (workerd no arranca con otra cosa)', async () => {
  const modulo = await import('../src/worker.js');
  for (const [nombre, valor] of Object.entries(modulo)) {
    if (nombre === 'default') continue;
    assert.equal(typeof valor, 'function', `${nombre} no es una función ni una clase`);
  }
});
