import test from 'node:test';
import assert from 'node:assert/strict';
import { migrarDatos } from '../domain.js';
import { aplicar, previsualizar } from './index.js';
import { campoEnCurso, ritmoDeCampo } from './campo.js';
import { resumenManana } from './consultas.js';
import { propuestasDeCorreo } from './correo.js';
import { anotarAlGuardar } from './nota-al-guardar.js';
import { crearServicio } from './servicio.js';
import { crearManejadorMcp } from './mcp.js';

// Cartera ficticia: un estudio con su macro de campo del 1 al 20 dic.
const datos = (proyecto = {}) => migrarDatos({
  version: 2,
  responsables: [],
  proyectos: [{ id: 'p-1', nombre: 'Estudio ficticio', codigo: 'FIC', estado: 'activo', etapas: [], insumos: [], entregables: [], ...proyecto }],
  macros: [{ id: 'm-campo', proyectoId: 'p-1', nombre: 'Trabajo de campo', inicio: '2026-12-01', fin: '2026-12-20', estado: 'en_curso' }],
  micros: [], bitacora: [], eventos: [],
});
const ctx = { canal: 'api', autor: 'prueba', hoy: '2026-12-12', ahora: '2026-12-12T15:00:00.000Z' };
const registrar = (d, args) => aplicar(d, { op: 'campo.registrar_avance', args: { proyectoId: 'p-1', ...args } }, ctx);

test('registrar efectivas o acumulado: la app resta lo ya registrado', () => {
  let d = datos();
  const vista = previsualizar(d, { op: 'campo.registrar_avance', args: { proyectoId: 'p-1', fecha: '2026-12-10', efectivas: 40 } }, ctx);
  assert.equal(vista.ok, true, JSON.stringify(vista));
  assert.equal(vista.resumen, 'Campo de "Estudio ficticio": 40 efectivas el 2026-12-10');
  assert.equal(d.proyectos[0].campoRegistros, undefined, 'la vista previa no guarda');

  d = registrar(d, { fecha: '2026-12-10', efectivas: 40 }).datos;
  const r = registrar(d, { fecha: '2026-12-11', acumulado: 100, nota: 'Parte del supervisor' });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.datos.proyectos[0].campoRegistros.map((x) => [x.fecha, x.efectivas]), [['2026-12-10', 40], ['2026-12-11', 60]]);
  // Sobrevive a guardar y abrir.
  assert.equal(migrarDatos(JSON.parse(JSON.stringify(r.datos))).proyectos[0].campoRegistros.length, 2);

  assert.equal(registrar(r.datos, { acumulado: 90 }).codigo, 'conflicto', 'el acumulado no baja');
  assert.equal(registrar(r.datos, { acumulado: 100 }).codigo, 'sin_efecto');
  assert.equal(registrar(r.datos, { efectivas: 5, acumulado: 105 }).codigo, 'invalida', 'uno de los dos');
  assert.equal(registrar(r.datos, { fecha: '2026-12-13', efectivas: 5 }).codigo, 'invalida', 'no hay partes del futuro');
});

test('la meta y quitar un registro son solo de la app', () => {
  const d = datos();
  assert.equal(aplicar(d, { op: 'campo.definir_meta', args: { proyectoId: 'p-1', meta: 400 } }, ctx).codigo, 'no_permitida');
  const conMeta = aplicar(d, { op: 'campo.definir_meta', args: { proyectoId: 'p-1', meta: 400, unidad: 'encuestas' } }, { ...ctx, canal: 'interfaz' });
  assert.deepEqual(conMeta.datos.proyectos[0].campo, { meta: 400, unidad: 'encuestas' });
  const conRegistro = registrar(conMeta.datos, { efectivas: 10 }).datos;
  const id = conRegistro.proyectos[0].campoRegistros[0].id;
  assert.equal(aplicar(conRegistro, { op: 'campo.quitar_registro', args: { proyectoId: 'p-1', registroId: id } }, ctx).codigo, 'no_permitida');
  const sin = aplicar(conRegistro, { op: 'campo.quitar_registro', args: { proyectoId: 'p-1', registroId: id } }, { ...ctx, canal: 'interfaz' });
  assert.deepEqual(sin.datos.proyectos[0].campoRegistros, []);
  const sinMeta = aplicar(conMeta.datos, { op: 'campo.definir_meta', args: { proyectoId: 'p-1', meta: 0 } }, { ...ctx, canal: 'interfaz' });
  assert.equal(sinMeta.datos.proyectos[0].campo, undefined);
});

test('ritmo: por día, días sin avance y proyección contra el fin del campo', () => {
  // 12 días de campo (1–12 dic), 240 efectivas, la última el 11.
  const registros = [['2026-12-02', 60], ['2026-12-05', 60], ['2026-12-08', 60], ['2026-12-11', 60]]
    .map(([fecha, efectivas], i) => ({ id: `c${i}`, fecha, efectivas }));
  const r = ritmoDeCampo(datos({ campo: { meta: 400, unidad: 'encuestas' }, campoRegistros: registros }), 'p-1', { hoy: ctx.hoy });
  assert.equal(r.total, 240);
  assert.equal(r.porcentaje, 60);
  assert.equal(r.inicio, '2026-12-01');
  assert.equal(r.fin, '2026-12-20');
  assert.equal(r.porDia, 20);
  assert.equal(r.porDiaReciente, 17.1); // 120 en los últimos 7 días
  assert.equal(r.diasSinAvance, 1);
  assert.equal(r.proyeccion, '2026-12-22'); // 160 / 17,1 = 10 días
  assert.equal(r.necesarioPorDia, 18); // 160 en 9 días
  assert.equal(r.llegaAlFin, false);
  assert.equal(r.estado, 'atrasado');

  const detenido = ritmoDeCampo(datos({ campo: { meta: 400 }, campoRegistros: registros.slice(0, 2) }), 'p-1', { hoy: ctx.hoy });
  assert.equal(detenido.diasSinAvance, 7);
  assert.equal(detenido.estado, 'detenido');

  const completo = ritmoDeCampo(datos({ campo: { meta: 200 }, campoRegistros: registros }), 'p-1', { hoy: ctx.hoy });
  assert.equal(completo.estado, 'completo');
  assert.equal(completo.llegaAlFin, true);

  const sinMeta = ritmoDeCampo(datos({ campoRegistros: registros }), 'p-1', { hoy: ctx.hoy });
  assert.equal(sinMeta.estado, 'sin_meta');
  assert.equal(sinMeta.proyeccion, null);

  // Sin campo, el proyecto no aparece.
  assert.deepEqual(campoEnCurso(datos(), { hoy: ctx.hoy }), []);
});

test('el parte de campo en un correo o una nota se propone (si el proyecto lleva campo)', () => {
  const sinCampo = datos();
  const correo = { asunto: 'FIC: avance de campo', texto: 'Hola, les cuento:\nLima Sur: 320 de 400 encuestas.\nSaludos', fecha: '2026-12-11' };
  assert.deepEqual(propuestasDeCorreo(sinCampo, correo, ctx), [], 'sin meta ni registros, solo se lee');

  const d = datos({ campo: { meta: 800 }, campoRegistros: [{ id: 'c0', fecha: '2026-12-05', efectivas: 200, segmento: 'Lima Sur' }] });
  const [p] = propuestasDeCorreo(d, correo, ctx);
  assert.deepEqual(p.operaciones, [{ op: 'campo.registrar_avance', args: { proyectoId: 'p-1', fecha: '2026-12-11', acumulado: 320, segmento: 'Lima Sur' } }]);
  assert.match(p.resumen, /120 nuevas/);
  assert.equal(p.evidencia.extracto, 'Lima Sur: 320 de 400 encuestas.');
  assert.equal(aplicar(d, p.operaciones[0], ctx).datos.proyectos[0].campoRegistros.at(-1).efectivas, 120);

  const nota = anotarAlGuardar(d, { texto: 'FIC\n- Lima Sur: 320 de 400 encuestas', fecha: '2026-12-11' }, ctx);
  const propuesta = nota.propuestas.find((x) => x.op === 'campo.registrar_avance');
  assert.ok(propuesta, JSON.stringify(nota.propuestas));
  assert.equal(propuesta.confianza, 'media');
  assert.equal(propuesta.marcada, false, 'media: no va marcada');
  // Un porcentaje solo no da cifra: no se propone nada.
  assert.ok(!anotarAlGuardar(d, { texto: 'FIC\n- Lima Sur vamos 85% de la cuota', fecha: '2026-12-11' }, ctx).propuestas.some((x) => x.op === 'campo.registrar_avance'));
});

test('el resumen de la mañana, la API y el MCP muestran el campo', async () => {
  const registros = [{ id: 'c0', fecha: '2026-12-02', efectivas: 100 }];
  const m = resumenManana(datos({ campo: { meta: 400, unidad: 'encuestas' }, campoRegistros: registros }), { hoy: ctx.hoy });
  assert.equal(m.totales.campo, 1);
  assert.match(m.texto, /\*\*Campo\*\*\n- FIC: 100 de 400 encuestas \(25 %\), sin avance hace 10 días/);

  let doc = { datos: datos({ campo: { meta: 400 } }), version: '1' };
  const almacen = { leer: async () => doc, escribir: async ({ datos: nuevos }) => { doc = { datos: nuevos, version: String(Number(doc.version) + 1) }; return { version: doc.version }; } };
  const servicio = crearServicio({ almacen, reloj: () => new Date(ctx.ahora) });
  assert.equal((await servicio.consultar('campo')).resultado[0].estado, 'sin_registros');

  const mcp = crearManejadorMcp({ almacen, autenticar: async () => ({ id: 'k', alcance: ['leer', 'escribir'] }), reloj: () => new Date(ctx.ahora) });
  const llamar = async (cuerpo) => (await mcp(new Request('https://x/mcp', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer at_x', 'mcp-protocol-version': '2025-06-18' }, body: JSON.stringify(cuerpo) }))).json();
  const nombres = (await llamar({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).result.tools.map((t) => t.name);
  assert.ok(nombres.includes('avance_campo') && nombres.includes('campo_registrar_avance'));
  assert.ok(!nombres.includes('campo_definir_meta') && !nombres.includes('campo_quitar_registro'));
  const r = await llamar({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'campo_registrar_avance', arguments: { proyectoId: 'p-1', efectivas: 35 } } });
  assert.ok(!r.result.isError, JSON.stringify(r));
  const leido = await llamar({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'avance_campo', arguments: {} } });
  const [campo] = JSON.parse(leido.result.content[0].text).resultados;
  assert.equal(campo.total, 35);
  assert.equal(campo.ultimoAvance, '2026-12-12');
});
