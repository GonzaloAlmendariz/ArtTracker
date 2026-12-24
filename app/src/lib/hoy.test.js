import test from 'node:test';
import assert from 'node:assert/strict';
import { entregasDeLaSemana, fecharCierre, pedidosDeLote, pedidosRapidos, resumenDeHoy, textoRapido, urgenciasDeHoy } from './hoy.js';
import { demoDataset } from './demo-dataset.js';

const proyecto = (entregables) => ({
  id: 'p1', nombre: 'Estudio', codigo: 'E-1', estado: 'ejecucion', deadline: '2026-12-31',
  etapas: [], entregables, controles: [], riesgos: [],
});

test('las entregas de la semana incluyen las atrasadas y no las entregadas', () => {
  const data = { proyectos: [proyecto([
    { id: 'a', nombre: 'Atrasada', fecha: '2026-12-01', estado: 'pendiente' },
    { id: 'b', nombre: 'Esta semana', fecha: '2026-12-15', estado: 'pendiente' },
    { id: 'c', nombre: 'Lejana', fecha: '2026-12-30', estado: 'pendiente' },
    { id: 'd', nombre: 'Entregada', fecha: '2026-12-14', estado: 'entregado' },
  ])], macros: [], micros: [], responsables: [] };
  const items = entregasDeLaSemana(data, '2026-12-11');
  assert.deepEqual(items.map((i) => i.nombre), ['Atrasada', 'Esta semana']);
  assert.equal(items[0].vencida, true);
});

test('la frase de Hoy dice lo que hay y, sin nada, lo dice también', () => {
  const vacio = resumenDeHoy({ proyectos: [], macros: [], micros: [], responsables: [] }, '2026-12-11');
  assert.match(vacio.frase, /^Nada urgente/);
  const data = { proyectos: [proyecto([{ id: 'b', nombre: 'Informe', fecha: '2026-12-15', estado: 'pendiente' }])], macros: [], micros: [], responsables: [] };
  assert.equal(resumenDeHoy(data, '2026-12-11').frase, '1 entrega esta semana.');
});

test('con la demo, Hoy reúne revisión, esperas y entregas', () => {
  const hoy = '2026-09-28';
  const r = resumenDeHoy(demoDataset({ hoy }), hoy);
  assert.ok(r.total > 0);
  assert.ok(r.frase.endsWith('.'));
});


test('pedidosDeLote: hecho y mover para micros, macros y entregables', () => {
  const items = [
    { lote: { tipo: 'micro', id: 'mi1' } },
    { lote: { tipo: 'macro', id: 'ma1', inicio: '2026-12-20' } },
    { lote: { tipo: 'entregable', proyectoId: 'p1', entregableId: 'e1' } },
    { titulo: 'sin lote' },
  ];
  const hecha = pedidosDeLote(items, 'hecha');
  assert.deepEqual(hecha.map((p) => p.op), ['vencidos.resolver', 'entregable.cambiar_estado']);
  assert.deepEqual(hecha[0].args.items.map((i) => [i.tipo, i.accion]), [['micro', 'hecha'], ['macro', 'hecha']]);
  assert.equal(hecha[1].args.estado, 'entregado');
  const noAplica = pedidosDeLote(items, 'no_aplica');
  assert.deepEqual(noAplica.map((p) => p.op), ['vencidos.resolver']);
  assert.equal(noAplica[0].args.items[0].accion, 'no_aplica');
  const mover = pedidosDeLote(items, 'mover', '2026-12-18');
  assert.equal(mover[0].args.fecha, '2026-12-18');
  assert.deepEqual([mover[1].args.inicio, mover[1].args.fin], ['2026-12-18', '2026-12-18']);
  assert.equal(mover[2].op, 'entregable.mover_fecha');
  assert.deepEqual(pedidosDeLote(items, 'mover', null), []);
});

test('un producto en revisión sale una vez en Hoy, con «Revisar», y la agenda no repite la lista', () => {
  const hoy = '2026-12-21';
  const micro = (id, nombre, responsableId, estado = 'pendiente') => ({ id, nombre, proyectoId: 'p1', macroId: 'm1', fecha: hoy, dias: 1, estado, responsableIds: [responsableId] });
  const data = {
    proyectos: [proyecto([{ id: 'e1', nombre: 'Base limpia', fecha: '2026-12-22', estado: 'en_revision', microId: 'mi3', responsableIds: ['ana'], rondas: [{ n: 1, enviadoPor: 'ana', enviadoEn: '2026-12-21T15:00:00.000Z' }] }])],
    macros: [{ id: 'm1', nombre: 'Base', proyectoId: 'p1', inicio: hoy, fin: '2026-12-22', estado: 'pendiente' }],
    micros: [micro('mi1', 'Borrador', 'ana', 'hecha'), micro('mi2', 'Revisión', 'yo'), micro('mi3', 'Envío', 'yo')],
    responsables: [{ id: 'ana', nombre: 'Ana' }, { id: 'yo', nombre: 'Yo' }], eventos: [],
  };
  const r = urgenciasDeHoy(data, hoy);
  assert.deepEqual(r.grupos.hoy.map((i) => i.titulo).sort(), ['Envío', 'Revisar: Base limpia']);
  const revisar = r.grupos.hoy.find((i) => i.tipo === 'revision');
  assert.equal(revisar.accion, 'Revisar');
  assert.deepEqual(revisar.responsableIds, ['ana']);
  assert.deepEqual(r.agenda, []);
});

test('urgenciasDeHoy: una micro vencida va a Atrasado con lote', () => {
  const data = {
    proyectos: [{ id: 'p1', nombre: 'Estudio', estado: 'activo', entregables: [], insumos: [] }],
    macros: [{ id: 'ma1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-12-01', fin: '2026-12-31', estado: 'en_curso' }],
    micros: [{ id: 'mi1', proyectoId: 'p1', macroId: 'ma1', nombre: 'Piloto', fecha: '2026-12-02', estado: 'pendiente' }],
    eventos: [],
  };
  const r = urgenciasDeHoy(data, '2026-12-10');
  const piloto = r.grupos.atrasado.find((i) => i.titulo === 'Piloto');
  assert.ok(piloto);
  assert.deepEqual(piloto.lote, { tipo: 'micro', id: 'mi1', inicio: null, entregablesPendientes: 0 });
});

test('un producto aprobado y sin enviar sale una sola vez en Hoy, no también como paso y como macro', () => {
  const hoy = '2026-12-23';
  const micro = (id, nombre, estado) => ({ id, nombre, proyectoId: 'p1', macroId: 'm1', fecha: '2026-12-22', dias: 1, estado, responsableIds: ['yo'] });
  const data = {
    proyectos: [proyecto([{ id: 'e1', nombre: 'Base limpia', fecha: '2026-12-22', estado: 'aprobado', microId: 'mi2', responsableIds: ['ana'], rondas: [{ enviadoPor: 'ana', enviadoEn: '2026-12-22T15:00:00.000Z', cerradaEn: '2026-12-22T18:00:00.000Z', resultado: 'visto_bueno' }] }])],
    macros: [{ id: 'm1', nombre: 'Primer producto', proyectoId: 'p1', inicio: '2026-12-18', fin: '2026-12-22', estado: 'pendiente' }],
    micros: [micro('mi1', 'Revisión', 'hecha'), micro('mi2', 'Envío', 'en_curso')],
    responsables: [{ id: 'ana', nombre: 'Ana' }, { id: 'yo', nombre: 'Yo' }], eventos: [],
  };
  assert.deepEqual(urgenciasDeHoy(data, hoy).grupos.atrasado.map((i) => i.titulo), ['Base limpia']);
  // Quien lo hizo ya terminó: lo que falta es de quien lo envía.
  assert.deepEqual(urgenciasDeHoy(data, hoy).grupos.atrasado[0].responsableIds, ['yo']);
  // Sin nada abierto a la vista, la macro vencida sí se dice.
  const sola = { ...data, proyectos: [proyecto([])], micros: [] };
  assert.deepEqual(urgenciasDeHoy(sola, hoy).grupos.atrasado.map((i) => i.titulo), ['Primer producto']);
});

test('pedidosRapidos: un toque cierra la fila según lo que es', () => {
  const entregable = { grupo: 'atrasado', lote: { tipo: 'entregable', proyectoId: 'p1', entregableId: 'e1' } };
  assert.equal(textoRapido(entregable), 'Entregado');
  assert.deepEqual(pedidosRapidos(entregable), [{ op: 'entregable.cambiar_estado', args: { proyectoId: 'p1', entregableId: 'e1', estado: 'entregado' } }]);
  const vencida = { grupo: 'atrasado', lote: { tipo: 'micro', id: 'mi1', entregablesPendientes: 0 } };
  assert.equal(textoRapido(vencida), 'Hecho');
  assert.equal(pedidosRapidos(vencida)[0].op, 'vencidos.resolver');
  const deHoy = { grupo: 'hoy', lote: { tipo: 'micro', id: 'mi2', entregablesPendientes: 0 } };
  assert.deepEqual(pedidosRapidos(deHoy), [{ op: 'actividad.marcar_hecha', args: { tipo: 'micro', id: 'mi2' } }]);
  assert.deepEqual(pedidosRapidos({}), []);
});

test('fecharCierre: «fue otro día» fecha la última transición del entregable', () => {
  const data = { proyectos: [proyecto([{ id: 'e1', nombre: 'Informe', fecha: '2026-12-01', estado: 'entregado', transiciones: [{ de: 'pendiente', a: 'entregado', fecha: '2026-12-12T09:00:00.000Z' }] }])] };
  const item = { lote: { tipo: 'entregable', proyectoId: 'p1', entregableId: 'e1' } };
  const fechada = fecharCierre(data, item, '2026-11-30');
  assert.equal(fechada.proyectos[0].entregables[0].transiciones[0].fecha, '2026-11-30T12:00:00.000Z');
  assert.equal(fecharCierre(data, { lote: { tipo: 'micro', id: 'x' } }, '2026-11-30'), data);
});

test('conformidadesPendientes: lo entregado sin conformidad de las últimas semanas, con su pedido', async () => {
  const { conformidadesPendientes, pedidoConformidad } = await import('./hoy.js');
  const data = {
    proyectos: [{ ...proyecto([
      { id: 'e1', nombre: 'Informe', fecha: '2026-12-01', estado: 'entregado', clase: 'cliente', transiciones: [{ a: 'entregado', fecha: '2026-12-02T15:00:00.000Z' }] },
      { id: 'e2', nombre: 'Base', fecha: '2026-09-01', estado: 'entregado', clase: 'cliente', transiciones: [{ a: 'entregado', fecha: '2026-09-02T15:00:00.000Z' }] },
      { id: 'e3', nombre: 'Ficha', fecha: '2026-12-01', estado: 'entregado', clase: 'cliente', conformidad: { en: '2026-12-05' } },
    ]) }],
  };
  const lista = conformidadesPendientes(data, '2026-12-11');
  assert.deepEqual(lista.map((i) => i.titulo), ['Informe']);
  assert.deepEqual(pedidoConformidad(lista[0], '2026-12-10'), [{ op: 'entregable.registrar_conformidad', args: { proyectoId: 'p1', entregableId: 'e1', fecha: '2026-12-10' } }]);
});

test('un proyecto en pausa no pide su trabajo en Hoy, pero sí lo que se espera de otros', () => {
  const data = {
    proyectos: [{ id: 'p1', nombre: 'Estudio', estado: 'activo', condicionOperativa: 'pausado', insumos: [], entregables: [{ id: 'e1', nombre: 'Informe', fecha: '2026-12-02', estado: 'pendiente' }] }],
    macros: [{ id: 'ma1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-12-01', fin: '2026-12-03', estado: 'en_curso' }],
    micros: [{ id: 'mi1', proyectoId: 'p1', macroId: 'ma1', nombre: 'Permisos', fecha: '2026-12-02', estado: 'pendiente', espera: { de: 'Cliente', que: 'La carta', desde: '2026-11-20', hasta: '2026-12-01' } }],
    eventos: [],
  };
  const titulos = (d) => Object.values(urgenciasDeHoy(d, '2026-12-10').grupos).flat().map((i) => i.titulo).sort();
  assert.deepEqual(titulos(data), ['La carta']);
  assert.deepEqual(titulos({ ...data, proyectos: [{ ...data.proyectos[0], condicionOperativa: 'operativo' }] }), ['Campo', 'Informe', 'La carta']);
});
