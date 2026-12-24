import test from 'node:test';
import assert from 'node:assert/strict';
import { textoADocumento } from './bitacora-richtext.js';
import { demoDataset } from './demo-dataset.js';
import { updMacro } from './mutators.js';
import { deIso } from './notas-plan/dias.js';
import { leerDocumento } from './notas-plan/documento.js';
import { pedidosDeNota } from './notas-plan/guardar.js';
import { crearTaller, leerNota } from './notas-plan/nota.js';
import { aplicarLote } from './operaciones/index.js';
import { conEncabezados, desdeBorradorAnterior, diaPorProyecto, notasDelReporte, notasGenerales, pasoEnElDia } from './reporte-del-dia.js';

const HOY = '2026-12-22';
const data = demoDataset({ hoy: HOY, conReporte: true });
const proyecto = (codigo) => data.proyectos.find((p) => p.codigo === codigo);
const taller = crearTaller(data, { hoy: deIso(HOY) });

function guardar(texto, { base = null } = {}) {
  const doc = textoADocumento(texto);
  const documento = leerDocumento(doc);
  const nota = leerNota(taller, documento.texto, { base, aparte: true });
  const r = pedidosDeNota({ data, taller, doc, documento, nota, hoy: deIso(HOY), reporte: true });
  return { ...r, nota, despues: r.error ? data : aplicarLote(data, r.pedidos, { canal: 'interfaz' }).datos };
}

test('de cada proyecto, lo que pasó ese día y lo que viene, sin repetir', () => {
  const filas = diaPorProyecto(data, { fecha: HOY });
  assert.ok(filas.some((f) => f.paso.length));
  assert.ok(filas.some((f) => f.viene.length));
  for (const f of filas) {
    const nombres = f.paso.filter((c) => c.nombre && c.que !== 'fecha').map((c) => c.nombre);
    assert.equal(new Set(nombres).size, nombres.length, f.proyecto.nombre);
  }
  const reportado = filas.flatMap((f) => f.paso).find((c) => c.quienes?.length && c.motivo);
  assert.ok(reportado, 'lo que avisó el equipo, con su nota');
});

test('un cambio cuenta en su día y no en el siguiente', () => {
  const macro = data.macros.find((m) => m.proyectoId === proyecto('SAT-2026').id && m.estado !== 'hecha' && m.fin > HOY);
  const movida = updMacro(macro.id, { fin: '2027-02-10' }, { motivo: 'Falta la autorización' })(data);
  const conDia = (cuando) => ({ ...movida, macros: movida.macros.map((m) => (m.id === macro.id ? { ...m, historial: m.historial.map((h, i, todos) => (i === todos.length - 1 ? { ...h, cuando } : h)) } : m)) });
  const paso = (cuando, fecha) => pasoEnElDia(conDia(cuando), proyecto('SAT-2026'), fecha).filter((c) => c.que === 'fecha' && c.nombre === macro.nombre);
  assert.deepEqual(paso('2026-12-21T15:00:00.000Z', '2026-12-21').map((c) => [c.a, c.motivo]), [['2027-02-10', 'Falta la autorización']]);
  assert.deepEqual(paso('2026-12-21T15:00:00.000Z', '2026-12-22'), []);
  assert.deepEqual(paso('2026-12-22T15:00:00.000Z', '2026-12-21'), []);
});

test('una sola hoja deja una nota tipo reporte en cada proyecto y mueve su plan', () => {
  const r = guardar('SAT-2026:\nEl trabajo de campo termina el 29 de enero porque faltan encuestadores.\n\nDIG-2026:\nSe revisó el cuestionario.');
  assert.equal(r.error, undefined);
  assert.deepEqual(notasDelReporte(r.despues, HOY).map((n) => [n.proyectoId, n.texto]), [
    [proyecto('SAT-2026').id, 'El trabajo de campo termina el 29 de enero porque faltan encuestadores.'],
    [proyecto('DIG-2026').id, 'Se revisó el cuestionario.'],
  ]);
  assert.equal(r.despues.macros.find((m) => m.proyectoId === proyecto('SAT-2026').id && m.nombre === 'Trabajo de campo').fin, '2027-01-29');
});

test('lo que va antes de un proyecto, o bajo "Adicionales", espera a que se diga de cuál es', () => {
  const { nota } = guardar('Llamé al proveedor.\nSAT-2026:\nTodo en orden.\nAdicionales:\nPreparar la charla.');
  const de = (t) => nota.partes.find((p) => p.t.includes(t)).pid;
  assert.equal(de('proveedor'), null);
  assert.equal(de('Todo en orden'), proyecto('SAT-2026').id);
  assert.equal(de('charla'), null);
  // En una nota suelta "Varios:" sigue siendo de su proyecto.
  const suelta = leerNota(taller, 'SAT-2026:\nTodo en orden.\nVarios:\nPreparar la charla.', { base: null });
  assert.equal(suelta.partes.find((p) => p.t.includes('charla')).pid, proyecto('SAT-2026').id);
});

test('un reporte pegado reconoce sus títulos, se escriban como se escriban', () => {
  const nombre = proyecto('DIG-2026').nombre;
  const texto = conEncabezados(`1. Proyecto ${nombre}\n- Se revisó el cuestionario\n\n**SAT 2026:** el campo sigue\nEnviar la base a SAT-2026.\n## ${nombre.toUpperCase()}\nOtra cosa`, data.proyectos);
  assert.equal(texto, 'DIG-2026:\n- Se revisó el cuestionario\n\nSAT-2026:\nel campo sigue\nEnviar la base a SAT-2026.\nDIG-2026:\nOtra cosa');
});

test('lo que estaba a medio escribir pasa a la hoja nueva', () => {
  const [sat, dig] = [proyecto('SAT-2026'), proyecto('DIG-2026')];
  const texto = desdeBorradorAnterior({
    proyectoIds: [sat.id, dig.id, 'borrado'], textos: { [sat.id]: '- Uno\n- Dos', [dig.id]: ' ', borrado: 'x' }, texto: '', sinProyecto: [{ titulo: 'Adicionales', texto: 'Tres' }],
  }, data.proyectos);
  assert.equal(texto, 'SAT-2026:\n- Uno\n- Dos\n\nAdicionales:\nTres');
  assert.equal(desdeBorradorAnterior(null, data.proyectos), '');
});

test('la nota general de cada persona sale en su día', () => {
  const generales = notasGenerales(data, HOY);
  assert.ok(generales.length > 0);
  assert.ok(generales.every((n) => n.texto && data.responsables.some((r) => r.id === n.responsableId)));
  assert.deepEqual(notasGenerales(data, '2026-12-01'), []);
  assert.deepEqual(notasGenerales({ reportesDia: [{ fecha: HOY, responsableId: 'r', general: '  ' }] }, HOY), []);
});
