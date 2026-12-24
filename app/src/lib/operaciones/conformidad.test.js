import test from 'node:test';
import assert from 'node:assert/strict';
import { entregableConConformidad, entregableEsperandoConformidad, migrarDatos } from '../domain.js';
import { aplicar, previsualizar } from './index.js';
import { esperandoConformidad, resumenManana } from './consultas.js';
import { crearServicio } from './servicio.js';
import { crearManejadorMcp } from './mcp.js';

// Cartera ficticia: un entregable entregado (sin conformidad), uno en
// revisión y uno entregado que ya no aplica.
const datos = () => migrarDatos({
  version: 2,
  responsables: [{ id: 'r-1', nombre: 'Persona Uno', rol: 'analista' }],
  proyectos: [{
    id: 'p-1', nombre: 'Estudio ficticio', codigo: 'FIC', estado: 'activo', etapas: [], insumos: [],
    entregables: [
      { id: 'd-inf', nombre: 'Informe final', fecha: '2026-11-28', estado: 'entregado', clase: 'cliente', transiciones: [{ de: 'aprobado', a: 'entregado', fecha: '2026-11-30T23:30:00.000Z' }] },
      { id: 'd-base', nombre: 'Base de datos', fecha: '2026-12-15', estado: 'en_revision' },
      { id: 'd-acta', nombre: 'Acta', fecha: '2026-11-20', estado: 'entregado', clase: 'cliente', noAplica: { en: '2026-12-01' } },
    ],
  }],
  macros: [], micros: [], bitacora: [], eventos: [],
});
const ctx = { canal: 'api', autor: 'prueba', hoy: '2026-12-12', ahora: '2026-12-12T15:00:00.000Z' };
const de = (d, id) => d.proyectos[0].entregables.find((e) => e.id === id);

test('entregado sin conformidad = esperando conformidad (y nada se marca solo)', () => {
  const d = datos();
  assert.ok(entregableEsperandoConformidad(de(d, 'd-inf')));
  assert.ok(!entregableEsperandoConformidad(de(d, 'd-base')));
  assert.ok(!entregableEsperandoConformidad(de(d, 'd-acta')), 'lo que no aplica no espera nada');
  const lista = esperandoConformidad(d, { hoy: ctx.hoy });
  assert.deepEqual(lista.map((e) => e.id), ['d-inf']);
  // Se entregó el 30 nov a las 18:30 en Lima (23:30 UTC): cuenta ese día.
  assert.equal(lista[0].entregadoEl, '2026-11-30');
  assert.equal(lista[0].diasEsperando, 12);
});

test('registrar la conformidad con vista previa, y deshacerla', () => {
  const d = datos();
  const pedido = { op: 'entregable.registrar_conformidad', args: { proyectoId: 'p-1', entregableId: 'd-inf', nota: 'Correo del cliente' } };
  const vista = previsualizar(d, pedido, ctx);
  assert.equal(vista.ok, true, JSON.stringify(vista));
  assert.equal(vista.resumen, 'Conformidad del cliente para "Informe final" (2026-12-12)');
  assert.ok(!entregableConConformidad(de(d, 'd-inf')), 'la vista previa no guarda');

  const r = aplicar(d, pedido, ctx);
  assert.deepEqual(de(r.datos, 'd-inf').conformidad, { en: '2026-12-12', nota: 'Correo del cliente' });
  assert.equal(de(r.datos, 'd-inf').estado, 'entregado');
  assert.deepEqual(esperandoConformidad(r.datos, { hoy: ctx.hoy }), []);
  // Sobrevive a guardar y abrir.
  assert.deepEqual(de(migrarDatos(JSON.parse(JSON.stringify(r.datos))), 'd-inf').conformidad.en, '2026-12-12');
  assert.equal(aplicar(r.datos, pedido, ctx).codigo, 'conflicto');

  const quitar = aplicar(r.datos, { op: 'entregable.quitar_conformidad', args: { proyectoId: 'p-1', entregableId: 'd-inf' } }, ctx);
  assert.equal(quitar.ok, true);
  assert.ok(!entregableConConformidad(de(quitar.datos, 'd-inf')));
  assert.deepEqual(esperandoConformidad(quitar.datos, { hoy: ctx.hoy }).map((e) => e.id), ['d-inf']);
});

test('sin datos falsos: no hay conformidad sin entrega, y si vuelve a revisión se va', () => {
  const d = datos();
  const enRevision = aplicar(d, { op: 'entregable.registrar_conformidad', args: { proyectoId: 'p-1', entregableId: 'd-base' } }, ctx);
  assert.equal(enRevision.codigo, 'conflicto');
  assert.equal(aplicar(d, { op: 'entregable.registrar_conformidad', args: { proyectoId: 'p-1', entregableId: 'd-acta' } }, ctx).codigo, 'conflicto');
  const con = aplicar(d, { op: 'entregable.registrar_conformidad', args: { proyectoId: 'p-1', entregableId: 'd-inf', fecha: '2026-12-03' } }, ctx).datos;
  const devuelto = aplicar(con, { op: 'entregable.cambiar_estado', args: { proyectoId: 'p-1', entregableId: 'd-inf', estado: 'en_revision' } }, ctx).datos;
  assert.ok(!entregableConConformidad(de(devuelto, 'd-inf')));
});

test('el resumen de la mañana, la API y el MCP muestran lo que espera conformidad', async () => {
  const m = resumenManana(datos(), { hoy: ctx.hoy });
  assert.equal(m.totales.esperandoConformidad, 1);
  assert.match(m.texto, /\*\*Esperando conformidad del cliente\*\*\n- Informe final \(FIC\), entregado el 30 nov/);

  let doc = { datos: datos(), version: '1' };
  const almacen = { leer: async () => doc, escribir: async (datos, { versionEsperada } = {}) => { doc = { datos, version: String(Number(doc.version) + 1) }; return { version: doc.version, versionEsperada }; } };
  const servicio = crearServicio({ almacen, reloj: () => new Date(ctx.ahora) });
  const { resultado } = await servicio.consultar('conformidad');
  assert.deepEqual(resultado.map((e) => e.id), ['d-inf']);

  const mcp = crearManejadorMcp({ almacen, autenticar: async () => ({ id: 'k', alcance: ['leer', 'escribir'] }), reloj: () => new Date(ctx.ahora) });
  const llamar = async (cuerpo) => (await mcp(new Request('https://x/mcp', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer at_x', 'mcp-protocol-version': '2025-06-18' }, body: JSON.stringify(cuerpo) }))).json();
  const lista = await llamar({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const nombres = lista.result.tools.map((t) => t.name);
  assert.ok(nombres.includes('esperando_conformidad') && nombres.includes('entregable_registrar_conformidad') && nombres.includes('entregable_quitar_conformidad'));
  const r = await llamar({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'esperando_conformidad', arguments: {} } });
  assert.deepEqual(JSON.parse(r.result.content[0].text).resultados.map((e) => e.id), ['d-inf']);
});

test('"no aprobó" no se lee como conformidad del cliente', async () => {
  const { esConformidad } = await import('./anotador.js');
  for (const si of ['el cliente aprobo el informe', 'dio su conformidad', 'aprobaron el cuestionario']) assert.equal(esConformidad(si), true, si);
  for (const no of ['el cliente aun no aprobo el informe', 'todavia no nos dio su conformidad', 'falta que el cliente de su conformidad']) assert.equal(esConformidad(no), false, no);
});
