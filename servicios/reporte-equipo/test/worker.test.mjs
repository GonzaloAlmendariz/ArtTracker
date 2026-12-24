import test from 'node:test';
import assert from 'node:assert/strict';
import { atender, avisarSiToca, fechaLima, textoAviso } from '../src/worker.js';
import { kvEnMemoria } from '../scripts/kv-memoria.mjs';

const CLAVE = 'clave-del-dueno';
const TOKEN_K = 'a'.repeat(32);
const TOKEN_R = 'b'.repeat(32);
// Sábado 3 de octubre de 2026, 4:00 p. m. en Lima.
const AHORA = Date.parse('2026-10-03T16:00:00-05:00');
const FECHA = '2026-10-03';

const hoja = (fecha = FECHA, personas = null) => ({
  fecha,
  horaLimite: '17:40',
  proyectos: [{ id: 'p1', nombre: 'Encuesta Lima', codigo: 'EL', color: '#2a7' }, { id: 'p2', nombre: 'Estudio Sur', codigo: 'ES', color: '#a72' }],
  personas: personas ?? [
    { token: TOKEN_K, responsableId: 'r-kamila', nombre: 'Carla', tareas: [
      { clave: 'micro:m1', tipo: 'micro', titulo: 'Limpiar base', proyectoId: 'p1', plazo: 'Día 2 de 4',
        fase: { id: 'f1', nombre: 'Procesamiento y sistematización' },
        macro: { id: 'ma1', nombre: 'Procesamiento' }, companeros: ['Sergio'],
        entregables: [{ id: 'd1', nombre: 'Base depurada', fecha: '2026-10-05', estado: 'en_curso', estadoTexto: 'En curso' }] },
      { clave: 'fija:f1', tipo: 'fija', titulo: 'Pasar fichas', proyectoId: null, plazo: 'Todos los días' },
    ] },
    { token: TOKEN_R, responsableId: 'r-renzo', nombre: 'Sergio', tareas: [] },
  ],
});

const pedir = (env, metodo, ruta, cuerpo, { dueno = false, ahora = AHORA } = {}) => atender(new Request(`https://x.test${ruta}`, {
  method: metodo,
  headers: { 'content-type': 'application/json', ...(dueno ? { authorization: `Bearer ${CLAVE}` } : {}) },
  body: cuerpo ? JSON.stringify(cuerpo) : undefined,
}), env, ahora);

const nuevoEnv = () => ({ REPORTES: kvEnMemoria(), CLAVE_DUENO: CLAVE });

test('fechaLima usa UTC−5', () => {
  assert.equal(fechaLima(Date.parse('2026-10-04T03:00:00Z')), '2026-10-03');
});

test('las rutas del dueño exigen la clave', async () => {
  const env = nuevoEnv();
  assert.equal((await pedir(env, 'GET', '/api/dueno/estado')).status, 401);
  const ok = await pedir(env, 'GET', '/api/dueno/estado', null, { dueno: true });
  assert.equal(ok.status, 200);
});

test('publicar la hoja, abrir el enlace, enviar y leer el reporte', async () => {
  const env = nuevoEnv();
  const pub = await (await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [hoja()] }, { dueno: true })).json();
  assert.deepEqual(pub.publicadas, [FECHA]);

  const abierta = await (await pedir(env, 'GET', `/api/r/${TOKEN_K}`)).json();
  assert.equal(abierta.nombre, 'Carla');
  assert.equal(abierta.tareas.length, 2);
  assert.equal(abierta.proyectos[0].id, 'p1', 'primero el proyecto donde tiene tareas');
  assert.equal(abierta.reporte, null);

  const envio = await pedir(env, 'POST', `/api/r/${TOKEN_K}`, {
    fecha: FECHA,
    proyectos: ['p1', 'p2', 'inventado'],
    tareas: [
      { clave: 'micro:m1', avance: 'avance', nota: 'Revisé 40 casos' },
      { clave: 'fija:f1', avance: 'terminada' },
      { clave: 'micro:ajena', avance: 'avance' },
    ],
    extras: [{ proyectoId: 'p2', nota: 'Ayudé con la muestra' }],
    general: 'Todo bien',
  });
  assert.equal(envio.status, 200);
  const { reporte } = await envio.json();
  assert.equal(reporte.tareas.length, 2, 'se descartan tareas que no son suyas');
  assert.deepEqual(reporte.proyectos, ['p1', 'p2']);
  assert.equal(reporte.aTiempo, true);
  assert.equal(reporte.envios, 1);

  const lista = await (await pedir(env, 'GET', `/api/dueno/reportes?desde=${FECHA}`, null, { dueno: true })).json();
  assert.equal(lista.reportes.length, 1);
  assert.equal(lista.reportes[0].tareas[0].titulo, 'Limpiar base');
});

test('corregir después de la hora conserva el primer envío y marca tarde', async () => {
  const env = nuevoEnv();
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [hoja()] }, { dueno: true });
  await pedir(env, 'POST', `/api/r/${TOKEN_K}`, { fecha: FECHA, general: 'Primero' });
  const tarde = Date.parse('2026-10-03T18:05:00-05:00');
  const { reporte } = await (await pedir(env, 'POST', `/api/r/${TOKEN_K}`, { fecha: FECHA, general: 'Corregido' }, { ahora: tarde })).json();
  assert.equal(reporte.envios, 2);
  assert.equal(reporte.aTiempo, false);
  assert.equal(reporte.primeroEn, new Date(AHORA).toISOString());
});

test('«Me trabé» sin motivo y un reporte vacío se rechazan', async () => {
  const env = nuevoEnv();
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [hoja()] }, { dueno: true });
  assert.equal((await pedir(env, 'POST', `/api/r/${TOKEN_K}`, { fecha: FECHA, tareas: [{ clave: 'micro:m1', avance: 'trabada' }] })).status, 422);
  assert.equal((await pedir(env, 'POST', `/api/r/${TOKEN_K}`, { fecha: FECHA })).status, 422);
  assert.equal((await pedir(env, 'POST', `/api/r/${TOKEN_K}`, { fecha: '2026-10-02', general: 'x' })).status, 409);
});

test('un evento se informa como realizado o reprogramado, con la nueva fecha', async () => {
  const env = nuevoEnv();
  const conEvento = hoja(FECHA, [{ token: TOKEN_K, responsableId: 'r-kamila', nombre: 'Carla', tareas: [
    { clave: 'macro:cap', tipo: 'macro', evento: true, titulo: 'Capacitación de encuestadores', proyectoId: 'p1', plazo: 'Para hoy' },
    { clave: 'micro:m1', tipo: 'micro', titulo: 'Limpiar base', proyectoId: 'p1', plazo: 'Día 2 de 4' },
  ] }]);
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [conEvento] }, { dueno: true });
  const abierta = await (await pedir(env, 'GET', `/api/r/${TOKEN_K}`)).json();
  assert.equal(abierta.tareas.find((t) => t.clave === 'macro:cap').evento, true);
  assert.equal(abierta.tareas.find((t) => t.clave === 'micro:m1').evento, false);
  const sinFecha = await pedir(env, 'POST', `/api/r/${TOKEN_K}`, { fecha: FECHA, tareas: [{ clave: 'macro:cap', avance: 'reprogramada' }] });
  assert.equal(sinFecha.status, 422);
  const envio = await pedir(env, 'POST', `/api/r/${TOKEN_K}`, { fecha: FECHA, tareas: [
    { clave: 'macro:cap', avance: 'reprogramada', nota: 'Jueves 8, por cambio del local' },
    { clave: 'micro:m1', avance: 'reprogramada', nota: 'no aplica' },
  ] });
  assert.equal(envio.status, 200);
  const { reporte } = await envio.json();
  assert.deepEqual(reporte.tareas.map((t) => [t.clave, t.avance]), [['macro:cap', 'reprogramada']], 'solo un evento se reprograma');
});

test('un evento también se informa como cualquier tarea', async () => {
  const env = nuevoEnv();
  const conEvento = hoja(FECHA, [{ token: TOKEN_K, responsableId: 'r-kamila', nombre: 'Carla', tareas: [
    { clave: 'macro:cap', tipo: 'macro', evento: true, titulo: 'Capacitación de encuestadores', proyectoId: 'p1', plazo: 'Hoy a las 09:00' },
  ] }]);
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [conEvento] }, { dueno: true });
  const envio = await pedir(env, 'POST', `/api/r/${TOKEN_K}`, { fecha: FECHA, tareas: [
    { clave: 'macro:cap', avance: 'avance', nota: 'Primer grupo capacitado' },
  ] });
  assert.equal(envio.status, 200);
  const { reporte } = await envio.json();
  assert.deepEqual(reporte.tareas.map((t) => [t.clave, t.avance]), [['macro:cap', 'avance']]);
});

test('la hoja dice si exige todas las tareas; por defecto no', async () => {
  const env = nuevoEnv();
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [hoja()] }, { dueno: true });
  assert.equal((await (await pedir(env, 'GET', `/api/r/${TOKEN_K}`)).json()).obligatorio, false);
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [{ ...hoja(), obligatorio: true }] }, { dueno: true });
  assert.equal((await (await pedir(env, 'GET', `/api/r/${TOKEN_K}`)).json()).obligatorio, true);
  const parcial = await pedir(env, 'POST', `/api/r/${TOKEN_K}`, { fecha: FECHA, tareas: [{ clave: 'fija:f1', avance: 'terminada' }] });
  assert.equal(parcial.status, 200, 'un reporte con una sola de sus tareas se acepta');
});

test('un enlace sin hoja hoy avisa cuándo le toca, y uno desconocido no existe', async () => {
  const env = nuevoEnv();
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [hoja('2026-10-05')] }, { dueno: true });
  const cuerpo = await (await pedir(env, 'GET', `/api/r/${TOKEN_K}`)).json();
  assert.equal(cuerpo.hoyNoToca, true);
  assert.equal(cuerpo.proximo, '2026-10-05');
  assert.equal((await pedir(env, 'GET', `/api/r/${'c'.repeat(32)}`)).status, 404);
  assert.equal((await pedir(env, 'GET', '/api/r/corto')).status, 404);
});

test('quitar una fecha borra su hoja', async () => {
  const env = nuevoEnv();
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [hoja()] }, { dueno: true });
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [], quitar: [FECHA] }, { dueno: true });
  assert.equal(await env.REPORTES.get(`hoja:${FECHA}`), null);
});

test('la página del formulario se entrega con política de contenido estricta', async () => {
  const res = await pedir(nuevoEnv(), 'GET', `/r/${TOKEN_K}`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
  assert.match(await res.text(), /Reporte diario/);
});

test('texto del aviso nombra a quién envió y a quién falta', () => {
  const h = hoja();
  assert.equal(textoAviso(h, [{ responsableId: 'r-kamila' }]), 'Recibidos: Carla. Pendientes: Sergio.');
  assert.equal(textoAviso(h, []), 'Ningún reporte recibido. Pendientes: Carla, Sergio.');
  assert.equal(textoAviso(h, [{ responsableId: 'r-kamila' }, { responsableId: 'r-renzo' }]), 'Reportes completos: Carla, Sergio.');
});

test('el aviso al teléfono sale una sola vez, después de la hora límite', async () => {
  const env = { ...nuevoEnv(), AVISO_NTFY: 'https://ntfy.sh/tema' };
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [hoja()] }, { dueno: true });
  const enviados = [];
  const fetchFalso = async (url, opciones) => { enviados.push({ url, body: opciones.body }); return new Response('ok'); };
  assert.equal((await avisarSiToca(env, AHORA, fetchFalso)).motivo, 'temprano');
  const despues = Date.parse('2026-10-03T17:45:00-05:00');
  // Un rechazo del servicio de avisos no cuenta como avisado.
  assert.equal((await avisarSiToca(env, despues, async () => ({ ok: false }))).motivo, 'rechazado');
  assert.equal((await avisarSiToca(env, despues, fetchFalso)).avisado, true);
  assert.equal((await avisarSiToca(env, despues + 600000, fetchFalso)).motivo, 'ya-avisado');
  assert.equal(enviados.length, 1);
  assert.match(enviados[0].body, /Pendientes: Carla, Sergio/);
});

test('la hoja trae lo que la persona contó de cada tarea la última vez', async () => {
  const env = nuevoEnv();
  const ayer = '2026-10-02';
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [hoja(ayer), hoja()] }, { dueno: true });
  const ahoraAyer = Date.parse('2026-10-02T16:00:00-05:00');
  await pedir(env, 'POST', `/api/r/${TOKEN_K}`, { fecha: ayer, tareas: [{ clave: 'micro:m1', avance: 'trabada', nota: 'Sin muestra' }] }, { ahora: ahoraAyer });
  const abierta = await (await pedir(env, 'GET', `/api/r/${TOKEN_K}`)).json();
  assert.deepEqual(abierta.tareas[0].anterior, { fecha: ayer, avance: 'trabada', nota: 'Sin muestra' });
  assert.equal(abierta.tareas[1].anterior, undefined);
});

test('la página de ejemplo se entrega sin tocar los datos', async () => {
  const env = nuevoEnv();
  const res = await pedir(env, 'GET', '/demo');
  assert.equal(res.status, 200);
  assert.equal(env.REPORTES.datos.size, 0);
});

test('la hoja conserva fase, compañeros y entregables, y el reporte informa su estado', async () => {
  const env = nuevoEnv();
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [{ ...hoja(), personas: hoja().personas.map((p) => ({ ...p, cargo: 'Practicante', funciones: { p1: ['Ejecuta'] } })) }] }, { dueno: true });
  const abierta = await (await pedir(env, 'GET', `/api/r/${TOKEN_K}`)).json();
  assert.equal(abierta.tareas[0].macro.nombre, 'Procesamiento');
  assert.equal(abierta.tareas[0].fase.nombre, 'Procesamiento y sistematización');
  assert.deepEqual(abierta.tareas[0].companeros, ['Sergio']);
  assert.equal(abierta.tareas[0].entregables[0].nombre, 'Base depurada');
  assert.equal(abierta.cargo, 'Practicante');
  assert.deepEqual(abierta.funciones, { p1: ['Ejecuta'] });
  const { reporte } = await (await pedir(env, 'POST', `/api/r/${TOKEN_K}`, {
    fecha: FECHA, entregables: [{ id: 'd1', estado: 'en_revision' }, { id: 'ajeno', estado: 'entregado' }, { id: 'd1', estado: 'aprobado' }],
  })).json();
  assert.deepEqual(reporte.entregables, [{ id: 'd1', nombre: 'Base depurada', tareaClave: 'micro:m1', estado: 'en_revision' }]);
});

test('el enlace del equipo lista quién reporta hoy y quién ya envió', async () => {
  const env = nuevoEnv();
  const EQUIPO = 'e'.repeat(32);
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [{ ...hoja(), equipo: EQUIPO }] }, { dueno: true });
  await pedir(env, 'POST', `/api/r/${TOKEN_K}`, { fecha: FECHA, general: 'Listo' });
  const lista = await (await pedir(env, 'GET', `/api/equipo/${EQUIPO}`)).json();
  assert.deepEqual(lista.personas.map((p) => [p.nombre, Boolean(p.enviadoEn)]), [['Carla', true], ['Sergio', false]]);
  assert.equal(lista.personas[0].token, TOKEN_K);
  assert.equal((await pedir(env, 'GET', `/api/equipo/${'f'.repeat(32)}`)).status, 404);
  assert.equal((await pedir(env, 'GET', `/equipo/${EQUIPO}`)).status, 200);
});

test('el aviso de producto listo sale en el momento y el dueño lo lee', async () => {
  const env = nuevoEnv();
  await pedir(env, 'PUT', '/api/dueno/hojas', { hojas: [hoja()] }, { dueno: true });
  const res = await pedir(env, 'POST', `/api/r/${TOKEN_K}/listo`, { entregableId: 'd1' });
  assert.equal(res.status, 200);
  assert.equal((await pedir(env, 'POST', `/api/r/${TOKEN_K}/listo`, { entregableId: 'ajeno' })).status, 404);
  assert.equal((await pedir(env, 'GET', `/api/dueno/avisos?desde=${FECHA}`)).status, 401);
  const { avisos } = await (await pedir(env, 'GET', `/api/dueno/avisos?desde=${FECHA}`, null, { dueno: true })).json();
  assert.deepEqual(avisos.map((a) => [a.nombre, a.entregable, a.tareaClave, a.proyectoId]), [['Carla', 'Base depurada', 'micro:m1', 'p1']]);
});
