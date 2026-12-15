import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from '../demo-dataset.js';
import { crearManejadorApi } from './http.js';
import { crearManejadorMcp } from './mcp.js';
import { autenticadorPorClaves, generarClave, hashDeClave } from './servicio.js';

const HOY = '2026-07-22';
const reloj = () => new Date('2026-07-22T15:00:00.000Z');

async function montar() {
  let estado = { datos: demoDataset({ hoy: HOY }), version: 1 };
  const registros = [];
  const almacen = {
    leer: async () => ({ datos: estado.datos, version: String(estado.version) }),
    escribir: async ({ datos, versionAnterior, registros: nuevos }) => {
      if (String(estado.version) !== String(versionAnterior)) throw Object.assign(new Error('conflicto'), { codigo: 'conflicto_version' });
      estado = { datos, version: estado.version + 1 };
      registros.push(...nuevos);
      return { version: String(estado.version) };
    },
  };
  const escritura = await generarClave();
  const lectura = await generarClave();
  const revocada = await generarClave();
  const autenticar = autenticadorPorClaves([
    { id: 'k1', nombre: 'Agente de prueba', hash: escritura.hash, alcance: ['leer', 'escribir'] },
    { id: 'k2', nombre: 'Solo lectura', hash: lectura.hash, alcance: ['leer'] },
    { id: 'k3', nombre: 'Revocada', hash: revocada.hash, alcance: ['leer', 'escribir'], revocada: true },
  ]);
  return {
    api: crearManejadorApi({ almacen, autenticar, reloj }),
    mcp: crearManejadorMcp({ almacen, autenticar, reloj }),
    claves: { escritura: escritura.clave, lectura: lectura.clave, revocada: revocada.clave },
    estado: () => estado,
    registros,
  };
}

const pedir = (manejador, ruta, { clave, metodo = 'GET', cuerpo, cabeceras = {} } = {}) => manejador(new Request(`https://ejemplo.test${ruta}`, {
  method: metodo,
  headers: { ...(clave ? { authorization: `Bearer ${clave}` } : {}), ...(cuerpo ? { 'content-type': 'application/json' } : {}), ...cabeceras },
  ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
}));

test('claves: formato, hash y comparación', async () => {
  const { clave, hash } = await generarClave();
  assert.match(clave, /^at_[A-Za-z0-9_-]{40,}$/);
  assert.equal(hash, await hashDeClave(clave));
  assert.equal(hash.length, 64);
});

test('API: sin clave 401, revocada 401, openapi público', async () => {
  const { api, claves } = await montar();
  assert.equal((await pedir(api, '/api/v1/hoy')).status, 401);
  assert.equal((await pedir(api, '/api/v1/hoy', { clave: claves.revocada })).status, 401);
  const spec = await (await pedir(api, '/api/v1/openapi.json')).json();
  assert.equal(spec.openapi, '3.1.0');
  assert.ok(spec.paths['/operaciones/nota.registrar']);
  assert.ok(!Object.keys(spec.paths).some((ruta) => /eliminar/.test(ruta)));
});

test('API: lecturas sin secretos ni módulos opcionales', async () => {
  const { api, claves } = await montar();
  const hoy = await pedir(api, '/api/v1/hoy', { clave: claves.lectura });
  assert.equal(hoy.status, 200);
  assert.equal(hoy.headers.get('etag'), '"1"');
  const cuerpo = await hoy.json();
  assert.equal(cuerpo.hoy, HOY);
  const proyectos = await (await pedir(api, '/api/v1/proyectos', { clave: claves.lectura })).json();
  const detalle = await (await pedir(api, `/api/v1/proyectos/${proyectos[0].id}`, { clave: claves.lectura })).json();
  assert.ok(detalle.macros.length > 0);
  const todo = JSON.stringify([cuerpo, proyectos, detalle]);
  for (const prohibido of ['presupuesto', 'propuesta', 'riesgos', 'valorEstimado', 'enlaces', 'calendarioExternoUrl', 'preimage', '"fuente"', 'importSource']) {
    assert.ok(!todo.includes(prohibido), prohibido);
  }
  assert.equal((await pedir(api, '/api/v1/proyectos/nada', { clave: claves.lectura })).status, 404);
});

test('API: vista previa no guarda; aplicar guarda y registra', async () => {
  const { api, claves, estado, registros } = await montar();
  const proyectoId = estado().datos.proyectos[0].id;
  const args = { proyectoId, texto: 'Llamada con el cliente: muestra confirmada', tipo: 'decision' };
  const previa = await pedir(api, '/api/v1/operaciones/nota.registrar?vista_previa=1', { clave: claves.lectura, metodo: 'POST', cuerpo: { args } });
  assert.equal(previa.status, 200);
  assert.equal((await previa.json()).vista_previa, true);
  assert.equal(estado().version, 1);
  assert.equal((await pedir(api, '/api/v1/operaciones/nota.registrar', { clave: claves.lectura, metodo: 'POST', cuerpo: { args } })).status, 403);
  const hecha = await pedir(api, '/api/v1/operaciones/nota.registrar', { clave: claves.escritura, metodo: 'POST', cuerpo: { args, motivo: 'prueba' } });
  assert.equal(hecha.status, 200);
  const r = await hecha.json();
  assert.equal(r.version, '2');
  assert.ok(estado().datos.bitacora.some((n) => n.id === r.id));
  assert.equal(registros[0].canal, 'api');
  assert.equal(registros[0].autor, 'Agente de prueba');
});

test('API: errores con código y estado HTTP', async () => {
  const { api, claves } = await montar();
  const invalida = await pedir(api, '/api/v1/operaciones/nota.registrar', { clave: claves.escritura, metodo: 'POST', cuerpo: { args: { texto: '' } } });
  assert.equal(invalida.status, 422);
  assert.equal((await invalida.json()).codigo, 'invalida');
  assert.equal((await pedir(api, '/api/v1/operaciones/actividad.eliminar', { clave: claves.escritura, metodo: 'POST', cuerpo: { args: {} } })).status, 403);
  const vieja = await pedir(api, '/api/v1/operaciones/evento.crear', { clave: claves.escritura, metodo: 'POST', cuerpo: { args: { titulo: 'X', fecha: HOY } }, cabeceras: { 'if-match': '"0"' } });
  assert.equal(vieja.status, 412);
  const roto = await api(new Request('https://ejemplo.test/api/v1/lote', { method: 'POST', headers: { authorization: `Bearer ${claves.escritura}` }, body: '{' }));
  assert.equal(roto.status, 422);
});

test('API: lote con referencias y anotador', async () => {
  const { api, claves, estado } = await montar();
  const macro = estado().datos.macros.find((m) => !m.evento && m.estado !== 'hecha');
  const lote = await pedir(api, '/api/v1/lote', {
    clave: claves.escritura, metodo: 'POST',
    cuerpo: { operaciones: [
      { op: 'micro.crear', args: { macroId: macro.id, nombre: 'Enviar base limpia', fecha: macro.inicio } },
      { op: 'entregable.crear', args: { proyectoId: macro.proyectoId, nombre: 'Base limpia', microId: { $creado: 0 } } },
    ] },
  });
  const r = await lote.json();
  assert.equal(lote.status, 200, JSON.stringify(r));
  const micro = estado().datos.micros.find((m) => m.nombre === 'Enviar base limpia');
  assert.ok(estado().datos.proyectos.find((p) => p.id === macro.proyectoId).entregables.some((e) => e.microId === micro.id));
  const anotado = await (await pedir(api, '/api/v1/anotador', { clave: claves.lectura, metodo: 'POST', cuerpo: { texto: 'Encuesta de satisfacción ciudadana:\n- Bruno envía la base limpia el viernes.', tipo: 'reporte' } })).json();
  assert.ok(anotado.propuestas.length >= 1);
});

test('API: reintenta si otro escribió en medio', async () => {
  const { claves, estado } = await montar();
  let primera = true;
  let version = 1;
  let datos = estado().datos;
  const almacen = {
    leer: async () => ({ datos, version: String(version) }),
    escribir: async ({ datos: nuevos, versionAnterior }) => {
      if (primera) { primera = false; version += 1; throw Object.assign(new Error('x'), { codigo: 'conflicto_version' }); }
      assert.equal(versionAnterior, String(version));
      datos = nuevos; version += 1;
      return { version: String(version) };
    },
  };
  const { clave, hash } = await generarClave();
  const api = crearManejadorApi({ almacen, autenticar: autenticadorPorClaves([{ id: 'k', nombre: 'k', hash, alcance: ['leer', 'escribir'] }]), reloj });
  const r = await pedir(api, '/api/v1/operaciones/evento.crear', { clave, metodo: 'POST', cuerpo: { args: { titulo: 'Estatus', fecha: HOY } } });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).version, '3');
  assert.ok(claves);
});

const rpc = (mcp, clave, mensaje) => pedir(mcp, '/mcp', { clave, metodo: 'POST', cuerpo: { jsonrpc: '2.0', ...mensaje } });

test('MCP: initialize (2025) y server/discover (2026)', async () => {
  const { mcp, claves } = await montar();
  const init = await (await rpc(mcp, claves.lectura, { id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } } })).json();
  assert.equal(init.result.protocolVersion, '2025-06-18');
  assert.equal(init.result.serverInfo.name, 'arttracker');
  assert.equal((await rpc(mcp, claves.lectura, { method: 'notifications/initialized' })).status, 202);
  const descubre = await (await rpc(mcp, claves.lectura, { id: 2, method: 'server/discover', params: { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } } })).json();
  assert.ok(descubre.result.supportedVersions.includes('2026-07-28'));
  assert.equal(descubre.result.resultType, 'complete');
  const vieja = await rpc(mcp, claves.lectura, { id: 3, method: 'tools/list', params: { _meta: { 'io.modelcontextprotocol/protocolVersion': '1900-01-01' } } });
  assert.equal(vieja.status, 400);
  assert.equal((await vieja.json()).error.code, -32022);
  assert.equal((await rpc(mcp, null, { id: 4, method: 'tools/list' })).status, 401);
  assert.equal((await mcp(new Request('https://ejemplo.test/mcp'))).status, 405);
});

test('MCP: herramientas, lectura, vista previa y escritura', async () => {
  const { mcp, claves, estado } = await montar();
  const lista = await (await rpc(mcp, claves.escritura, { id: 1, method: 'tools/list' })).json();
  const nombres = lista.result.tools.map((t) => t.name);
  for (const n of ['resumen_hoy', 'ver_proyecto', 'nota_registrar', 'actividad_mover', 'aplicar_lote', 'anotar']) assert.ok(nombres.includes(n), n);
  assert.ok(!nombres.some((n) => /eliminar/.test(n)));
  const hoy = await (await rpc(mcp, claves.lectura, { id: 2, method: 'tools/call', params: { name: 'resumen_hoy', arguments: {} } })).json();
  assert.equal(hoy.result.structuredContent.hoy, HOY);
  const proyectoId = estado().datos.proyectos[0].id;
  const soloLectura = await (await rpc(mcp, claves.lectura, { id: 3, method: 'tools/call', params: { name: 'nota_registrar', arguments: { proyectoId, texto: 'x' } } })).json();
  assert.equal(soloLectura.result.isError, true);
  const previa = await (await rpc(mcp, claves.lectura, { id: 4, method: 'tools/call', params: { name: 'nota_registrar', arguments: { proyectoId, texto: 'Avance de campo', vista_previa: true } } })).json();
  assert.equal(previa.result.structuredContent.vista_previa, true);
  assert.equal(estado().version, 1);
  const hecha = await (await rpc(mcp, claves.escritura, { id: 5, method: 'tools/call', params: { name: 'nota_registrar', arguments: { proyectoId, texto: 'Avance de campo' } } })).json();
  assert.equal(hecha.result.isError, undefined);
  assert.equal(estado().version, 2);
  const recursos = await (await rpc(mcp, claves.lectura, { id: 6, method: 'resources/list' })).json();
  const leido = await (await rpc(mcp, claves.lectura, { id: 7, method: 'resources/read', params: { uri: recursos.result.resources[0].uri } })).json();
  assert.match(leido.result.contents[0].text, /#/);
  const desconocida = await (await rpc(mcp, claves.lectura, { id: 8, method: 'tools/call', params: { name: 'actividad_eliminar', arguments: {} } })).json();
  assert.equal(desconocida.error.code, -32602);
});

test('agenda: una serie que empezó antes aparece en su fecha dentro del rango', async () => {
  const { agenda } = await import('./consultas.js');
  const d = { ...demoDataset({ hoy: HOY }), eventos: [{ id: 'ev-serie', titulo: 'Estatus', tipo: 'reunion', fecha: '2026-07-15', recurrencia: 'semanal', recurrenciaHasta: '2026-08-31', estado: 'pendiente', responsableIds: [] }] };
  const eventos = agenda(d, { desde: HOY, hasta: '2026-07-28' }).filter((e) => e.id === 'ev-serie');
  assert.deepEqual(eventos.map((e) => e.fecha), ['2026-07-22']);
  assert.equal(eventos[0].serieDesde, '2026-07-15');
});

test('un lote de más de 50 operaciones se rechaza entero', async () => {
  const { api, mcp, claves, estado } = await montar();
  const proyectoId = estado().datos.proyectos[0].id;
  const operaciones = Array.from({ length: 51 }, (_, i) => ({ op: 'nota.registrar', args: { proyectoId, texto: `n${i}` } }));
  const r = await pedir(api, '/api/v1/lote', { clave: claves.escritura, metodo: 'POST', cuerpo: { operaciones } });
  assert.equal(r.status, 422);
  const m = await (await rpc(mcp, claves.escritura, { id: 1, method: 'tools/call', params: { name: 'aplicar_lote', arguments: { operaciones } } })).json();
  assert.equal(m.result.isError, true);
  assert.equal(estado().version, 1);
});

test('resumen de la mañana por API y MCP, con el texto armado', async () => {
  const { api, mcp, claves } = await montar();
  const r = await (await pedir(api, '/api/v1/manana', { clave: claves.lectura })).json();
  assert.match(r.texto, /^# Resumen de la mañana · 22 jul/);
  assert.match(r.texto, /\*\*Atrasado\*\*/);
  assert.match(r.texto, /\*\*Esperas vencidas\*\*/);
  assert.equal(r.esperasVencidas.length, r.totales.esperasVencidas > 5 ? 5 : r.totales.esperasVencidas);
  assert.ok(!/presupuesto|enlaces|calendarioExternoUrl/.test(JSON.stringify(r)));
  const m = await (await rpc(mcp, claves.lectura, { id: 1, method: 'tools/call', params: { name: 'resumen_manana', arguments: {} } })).json();
  assert.equal(m.result.content[0].text, r.texto);
  assert.equal(m.result.structuredContent.hoy, HOY);
});

test('resumen de la mañana sin nada pendiente lo dice', async () => {
  const { resumenManana } = await import('./consultas.js');
  const vacio = { proyectos: [], macros: [], micros: [], bitacora: [], eventos: [], responsables: [] };
  assert.match(resumenManana(vacio, { hoy: HOY }).texto, /Nada atrasado/);
});
