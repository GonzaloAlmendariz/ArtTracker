// Lo que el equipo puede hacer (tanda 7): POST /api/equipo/operaciones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearWorker } from '../src/worker.js';
import { VERSION_SERVIDA } from '../src/version.js';
import { _olvidarLlaves } from '../src/acceso.js';
import { r2Falso } from './r2-falso.mjs';

const EQUIPO = 'equipo-prueba';
const AUD = 'aud-prueba';
const EDITOR = 'editor@ejemplo.com';
const ANA = 'ana@ejemplo.org';
const BETO = 'beto@ejemplo.org';
const AJENO = 'ajeno@ejemplo.org';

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
  if (cuerpo !== undefined) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(`https://arttracker.ejemplo.com${ruta}`, {
    method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  }), env);
}
const operar = (env, correo, operaciones) => pedir(env, '/api/equipo/operaciones', { metodo: 'POST', correo, cuerpo: { operaciones } });
const leerDatos = async (env) => (await (await pedir(env, '/api/datos')).json());

const datos = (equipoAbierto = true) => ({
  version: 8,
  proyectos: [{
    id: 'p1', nombre: 'Estudio Alfa', estado: 'en_curso',
    entregables: [
      { id: 'e1', nombre: 'Instrumento', fecha: '2027-01-20', estado: 'en_curso', responsableIds: ['r-ana'] },
      { id: 'e2', nombre: 'Base de datos', fecha: '2027-01-25', estado: 'en_curso', responsableIds: ['r-beto'] },
      {
        id: 'e3', nombre: 'Informe', fecha: '2027-02-01', estado: 'en_curso', responsableIds: ['r-ana'],
        rondas: [{ enviadoEn: '2026-12-01T15:00:00.000Z', enviadoPor: 'r-ana', revisionDesde: '2026-12-01T16:00:00.000Z', resultado: 'comentarios', cerradaEn: '2026-12-02T15:00:00.000Z', observaciones: [{ id: 'o1', texto: 'Revisar la pregunta 12', estado: 'pendiente' }] }],
      },
    ],
  }],
  responsables: [
    { id: 'r-ana', nombre: 'Ana', correo: ANA, estado: 'activo' },
    { id: 'r-beto', nombre: 'Beto', correo: BETO, estado: 'activo' },
  ],
  ajustes: { espacio: { equipoAbierto } },
});

async function preparar(equipoAbierto = true, extra = {}) {
  _olvidarLlaves();
  const env = { ACCESS_EQUIPO: EQUIPO, ACCESS_AUD: AUD, EDITORES: EDITOR, DATOS: r2Falso() };
  const r = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: { ...datos(equipoAbierto), ...extra }, cabeceras: { 'if-none-match': '*' } });
  assert.ok(r.ok, await r.text());
  return env;
}
const entregable = (d, id) => d.proyectos[0].entregables.find((e) => e.id === id);

test('con la app cerrada al equipo, nada se aplica', async () => {
  const env = await preparar(false);
  const r = await operar(env, ANA, [{ op: 'equipo.enviar_version', args: { proyectoId: 'p1', entregableId: 'e1' } }]);
  assert.equal(r.status, 403);
  assert.equal((await r.json()).codigo, 'equipo_cerrado');
});

test('envía una versión de lo suyo, firmada con su persona, y la retira', async () => {
  const env = await preparar();
  const r = await operar(env, ANA, [{ op: 'equipo.enviar_version', args: { proyectoId: 'p1', entregableId: 'e1' } }]);
  assert.equal(r.status, 200, await r.clone().text());
  let d = await leerDatos(env);
  assert.equal(entregable(d, 'e1').estado, 'en_revision');
  assert.equal(entregable(d, 'e1').rondas.at(-1).enviadoPor, 'r-ana');
  // Beto no puede retirar el envío de Ana (ni es suyo el producto).
  assert.equal((await operar(env, BETO, [{ op: 'equipo.retirar_envio', args: { proyectoId: 'p1', entregableId: 'e1' } }])).status, 403);
  const retirado = await operar(env, ANA, [{ op: 'equipo.retirar_envio', args: { proyectoId: 'p1', entregableId: 'e1' } }]);
  assert.equal(retirado.status, 200, await retirado.clone().text());
  d = await leerDatos(env);
  assert.equal(entregable(d, 'e1').estado, 'en_curso');
  assert.equal(entregable(d, 'e1').rondas?.length ?? 0, 0);
  // El registro de actividad firma con su persona.
  const { actividad } = await (await pedir(env, '/api/actividad')).json();
  assert.ok(actividad.some((e) => e.accion === 'equipo.enviar_version' && e.quien.personaId === 'r-ana'));
});

test('no envía lo que no tiene a cargo ni usa operaciones fuera de la lista', async () => {
  const env = await preparar();
  const ajeno = await operar(env, ANA, [{ op: 'equipo.enviar_version', args: { proyectoId: 'p1', entregableId: 'e2' } }]);
  assert.equal(ajeno.status, 403);
  assert.match((await ajeno.json()).errores[0], /a cargo/);
  const fuera = await operar(env, ANA, [{ op: 'entregable.mover_fecha', args: { proyectoId: 'p1', entregableId: 'e1', fecha: '2027-03-01' } }]);
  assert.equal(fuera.status, 403);
  const sinPersona = await operar(env, AJENO, [{ op: 'entregable.comentar', args: { proyectoId: 'p1', entregableId: 'e1', texto: 'hola' } }]);
  assert.equal(sinPersona.status, 403);
  // Sigue sin poder usar la ruta de coordinación.
  assert.equal((await pedir(env, '/api/operaciones', { metodo: 'POST', correo: ANA, cuerpo: { operaciones: [] } })).status, 403);
});

test('comenta en cualquier producto y marca una observación atendida', async () => {
  const env = await preparar();
  const c = await operar(env, BETO, [{ op: 'entregable.comentar', args: { proyectoId: 'p1', entregableId: 'e1', texto: '¿Va la versión corta?' } }]);
  assert.equal(c.status, 200, await c.clone().text());
  const a = await operar(env, ANA, [{ op: 'equipo.marcar_atendida', args: { proyectoId: 'p1', entregableId: 'e3', observacionId: 'o1' } }]);
  assert.equal(a.status, 200, await a.clone().text());
  const d = await leerDatos(env);
  assert.equal(entregable(d, 'e1').conversacion.at(-1).autorId, 'r-beto');
  const o = entregable(d, 'e3').rondas[0].observaciones[0];
  assert.equal(o.atendidaPor, 'r-ana');
  assert.equal(o.estado, 'pendiente', 'coordinación la confirma después');
  // La vista del equipo muestra la marca.
  const vista = await (await pedir(env, '/api/equipo/vista', { correo: BETO })).json();
  assert.equal(entregable(vista.datos, 'e3').rondas[0].observaciones[0].atendidaPor, 'r-ana');
});

test('pedir más plazo deja una propuesta en la bandeja sin mover la fecha', async () => {
  const env = await preparar();
  const r = await operar(env, ANA, [{ op: 'equipo.pedir_plazo', args: { proyectoId: 'p1', entregableId: 'e1', fecha: '2027-01-27', motivo: 'El cliente cambió el cuestionario' } }]);
  assert.equal(r.status, 200, await r.clone().text());
  const d = await leerDatos(env);
  assert.equal(entregable(d, 'e1').fecha, '2027-01-20');
  const propuesta = d.propuestas.at(-1);
  assert.equal(propuesta.estado, 'pendiente');
  assert.equal(propuesta.operaciones[0].op, 'entregable.mover_fecha');
  assert.equal(propuesta.operaciones[0].args.fecha, '2027-01-27');
});

test('el equipo lee la carpeta de Drive solo de un proyecto en que participa (tanda 7)', async () => {
  const env = await preparar();
  const d = datos();
  d.proyectos.push({ id: 'p2', nombre: 'Otro', estado: 'en_curso', entregables: [{ id: 'x', nombre: 'X', fecha: '2027-01-01', estado: 'en_curso', responsableIds: ['r-beto'] }] });
  const actual = await (await pedir(env, '/api/datos')).json();
  const etag = (await pedir(env, '/api/datos')).headers.get('etag');
  await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: { ...actual, proyectos: d.proyectos }, cabeceras: { 'if-match': etag } });
  // Ana participa en p1: pasa el permiso (sin Drive configurado responde 409).
  assert.equal((await pedir(env, '/api/drive/proyectos/p1', { correo: ANA })).status, 409);
  // En p2 no participa: se niega.
  assert.equal((await pedir(env, '/api/drive/proyectos/p2', { correo: ANA })).status, 403);
  // El estado de la conexión y «Actualizar ahora» siguen siendo de coordinación.
  assert.equal((await pedir(env, '/api/drive', { correo: ANA })).status, 403);
  assert.equal((await pedir(env, '/api/drive/proyectos/p1/actualizar', { correo: ANA, metodo: 'POST', cuerpo: {} })).status, 403);
});

test('con la app cerrada al equipo, tampoco lee Drive', async () => {
  const env = await preparar(false);
  assert.equal((await pedir(env, '/api/drive/proyectos/p1', { correo: ANA })).status, 403);
});

// ── Versión 2, tanda 12: pregunta semanal y reporte del día ────────────────
// La pregunta sale hoy a las 00:00 (todos los días son de trabajo) y la
// reunión es mañana: así está abierta sin depender del día en que corre.
const diaLimaHoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
async function prepararPregunta() {
  _olvidarLlaves();
  const env = { ACCESS_EQUIPO: EQUIPO, ACCESS_AUD: AUD, EDITORES: EDITOR, DATOS: r2Falso() };
  const hoy = new Date(`${diaLimaHoy()}T12:00:00Z`).getUTCDay();
  const d = datos();
  d.ajustes.espacio = {
    equipoAbierto: true,
    jornada: { dias: [0, 1, 2, 3, 4, 5, 6], inicio: '00:00', fin: '23:59' },
    preguntaSemanal: { activa: true, dia: hoy, hora: '00:00' },
    estadoSemanal: { dia: (hoy + 1) % 7, hora: '10:00' },
  };
  const r = await pedir(env, '/api/datos', { metodo: 'PUT', cuerpo: d, cabeceras: { 'if-none-match': '*' } });
  assert.ok(r.ok, await r.text());
  return env;
}

test('GET /api/equipo/mio trae la pregunta de la persona de la sesión, y nada de otros', async () => {
  const env = await prepararPregunta();
  const r = await pedir(env, '/api/equipo/mio', { correo: ANA });
  assert.equal(r.status, 200);
  const cuerpo = await r.json();
  assert.equal(cuerpo.personaId, 'r-ana');
  assert.equal(cuerpo.pregunta.abierta, true);
  assert.deepEqual(cuerpo.pregunta.proyectos.map((p) => p.id), ['p1']);
  assert.equal(cuerpo.reporte, null, 'sin el reporte encendido');
  const ajeno = await (await pedir(env, '/api/equipo/mio', { correo: AJENO })).json();
  assert.equal(ajeno.personaId, null);
  assert.equal(ajeno.pregunta, null);
});

test('responde la pregunta semanal y la respuesta no viaja en la vista del equipo', async () => {
  const env = await prepararPregunta();
  const r = await operar(env, ANA, [{ op: 'equipo.responder_semana', args: { proyectoId: 'p1', estado: 'dudas', nota: 'Falta la muestra' } }]);
  assert.equal(r.status, 200, await r.clone().text());
  const guardada = (await leerDatos(env)).respuestasSemana;
  assert.equal(guardada.length, 1);
  assert.equal(guardada[0].personaId, 'r-ana');
  assert.equal(guardada[0].nota, 'Falta la muestra');
  const vista = await (await pedir(env, '/api/equipo/vista', { correo: BETO })).json();
  assert.equal(vista.datos.respuestasSemana, undefined);
  const mio = await (await pedir(env, '/api/equipo/mio', { correo: ANA })).json();
  assert.equal(mio.pregunta.proyectos[0].respuesta.estado, 'dudas');
});

test('con la app cerrada al equipo, /api/equipo/mio no responde al equipo', async () => {
  const env = await preparar(false);
  const r = await pedir(env, '/api/equipo/mio', { correo: ANA });
  assert.equal(r.status, 403);
});

test('la persona marca sus pasos y avisa que terminó, sin cerrar la actividad; la de otra persona, no', async () => {
  const actividad = (id, quien) => ({ id, proyectoId: 'p1', macroId: 'ma', nombre: `Tarea ${id}`, fecha: '2027-01-12', dias: 1, estado: 'pendiente', responsableIds: [quien], pasos: [{ id: 'x1', texto: 'Listar', hecho: false }] });
  const env = await preparar(true, {
    macros: [{ id: 'ma', proyectoId: 'p1', nombre: 'Campo', inicio: '2027-01-11', fin: '2027-01-15', estado: 'pendiente', responsableIds: ['r-ana'] }],
    micros: [actividad('t1', 'r-ana'), actividad('t2', 'r-beto')],
  });
  const op = (id, nombre = 'equipo.avisar_terminada', mas = {}) => [{ op: nombre, args: { tipo: 'micro', id, ...mas } }];
  assert.equal((await operar(env, ANA, op('t1', 'equipo.marcar_paso', { pasoId: 'x1' }))).status, 200);
  assert.equal((await operar(env, ANA, op('t1'))).status, 200);
  assert.equal((await operar(env, ANA, op('t2'))).status, 403);
  const micros = (await leerDatos(env)).micros;
  assert.equal(micros.find((mi) => mi.id === 't1').estado, 'pendiente');
  assert.equal(micros.find((mi) => mi.id === 't1').avisoListo.por, 'r-ana');
  assert.equal(micros.find((mi) => mi.id === 't1').pasos[0].hecho, true);
  assert.equal(micros.find((mi) => mi.id === 't2').estado, 'pendiente');
});
