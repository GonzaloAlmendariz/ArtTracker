import test from 'node:test';
import assert from 'node:assert/strict';
import { enFrase, normalizarPiezas, piezaDeArchivo, piezasDe, piezasDelNombre, repartir } from './piezas-de-entrega.js';
import { aplicarLote } from './operaciones/index.js';
import { normalizarRondas } from './revision.js';

const TRES = ['Base', 'Libro de códigos', 'Script'];
const f = (nombre, extra = {}) => ({ id: nombre, nombre, ...extra });

test('el nombre dice qué incluye, sin confundir lo que solo menciona', () => {
  assert.deepEqual(piezasDelNombre('Base limpia y codificada con su libro de códigos'), ['Base', 'Libro de códigos']);
  assert.deepEqual(piezasDelNombre('Informe en PPT, script y bitácora'), ['Script', 'Presentación', 'Bitácora']);
  assert.deepEqual(piezasDelNombre('Propuesta de estructura del informe'), []);
  assert.deepEqual(piezasDelNombre('Tablas a partir de la base'), ['Tablas']);
});
test('una sola pieza en el nombre no pide nada, y lo que fija coordinación manda', () => {
  assert.deepEqual(piezasDe({ nombre: 'Informe final' }), []);
  assert.deepEqual(piezasDe({ nombre: 'Informe final', incluye: ['Informe'] }), ['Informe']);
  assert.deepEqual(piezasDe({ nombre: 'Base con libro de códigos', incluye: [] }), []);
});
test('reconoce los archivos por su nombre y extensión', () => {
  const casos = [['base_limpia.xlsx', 'Base'], ['Base_docentes_FINAL(1).sav', 'Base'], ['LimpiezaV2.qmd', 'Script'], ['consistencia.sps', 'Script'],
    ['Libro de códigos.pdf', 'Libro de códigos'], ['LibroCodigos_v2.xlsx', 'Libro de códigos'], ['diccionario de variables.xlsx', 'Libro de códigos'],
    ['Anexo 1.pdf', null], ['IMG_2033.jpg', null]];
  for (const [nombre, pieza] of casos) assert.equal(piezaDeArchivo(nombre, TRES), pieza, nombre);
  assert.equal(piezaDeArchivo('manual_campo_v2.pdf', ['Manual de campo']), 'Manual de campo');
});
test('dice cuál falta, y lo que eligió la persona manda', () => {
  assert.deepEqual(repartir(TRES, [f('base_limpia.xlsx'), f('LimpiezaV2.qmd')]).faltan, ['Libro de códigos']);
  const corregido = repartir(TRES, [f('base_limpia.xlsx'), f('LimpiezaV2.qmd'), f('codigos.xlsx', { pieza: '' })]);
  assert.deepEqual([corregido.faltan, corregido.otros.length], [['Libro de códigos'], 1]);
});
test('un archivo sin reconocer ocupa el único lugar vacío', () => {
  assert.deepEqual(repartir(TRES, [f('base.xlsx'), f('x.R'), f('Anexo 1.pdf')]).faltan, []);
  assert.deepEqual(repartir(TRES, [f('base.xlsx'), f('Anexo 1.pdf')]).faltan, ['Libro de códigos', 'Script']);
});
test('sin repetidas, y en una frase', () => {
  assert.deepEqual(normalizarPiezas([' Base ', 'base', '', 3, 'Script']), ['Base', 'Script']);
  assert.equal(enFrase(['Libro de códigos', 'Script']), 'libro de códigos y script');
  assert.equal(enFrase(['PPT']), 'PPT');
});

const datos = () => ({
  proyectos: [{ id: 'p1', nombre: 'Estudio', codigo: 'E-1', estado: 'ejecucion', deadline: '2027-03-31', etapas: [], insumos: [], controles: [], riesgos: [],
    entregables: [{ id: 'e1', nombre: 'Base con libro de códigos', fecha: '2027-01-20', estado: 'pendiente', responsableIds: ['ana'] }] }],
  macros: [], micros: [], responsables: [{ id: 'ana', nombre: 'Ana' }, { id: 'yo', nombre: 'Yo' }], eventos: [], bitacora: [], ajustes: { miResponsableId: 'yo' },
});
const ids = { proyectoId: 'p1', entregableId: 'e1' };
const correr = (d, op, args, ctx = {}) => aplicarLote(d, [{ op, args: { ...ids, ...args } }], { canal: 'interfaz', hoy: '2027-01-11', ahora: '2027-01-11T15:00:00.000Z', ...ctx });
const e1 = (r) => r.datos.proyectos[0].entregables[0];

test('coordinación fija lo que incluye, y también que no incluye nada en particular', () => {
  const r = correr(datos(), 'entregable.fijar_contenido', { incluye: ['Base', ' base', 'Manual de campo'] });
  assert.equal(r.ok, true);
  assert.deepEqual(e1(r).incluye, ['Base', 'Manual de campo']);
  assert.deepEqual(e1(correr(r.datos, 'entregable.fijar_contenido', { incluye: [] })).incluye, []);
  assert.equal(correr(r.datos, 'entregable.fijar_contenido', { incluye: ['Base', 'Manual de campo'] }).ok, false);
});
test('se envía sin una pieza y la versión lo dice', () => {
  const adjunto = { id: 'ad-12345678', nombre: 'datos.xlsx', bytes: 10, pieza: 'Base' };
  const r = correr(datos(), 'equipo.enviar_version', { adjuntos: [adjunto], noVa: ['Libro de códigos'] }, { autorId: 'ana' });
  assert.equal(r.ok, true, r.errores?.join());
  const [ronda] = normalizarRondas(e1(r).rondas);
  assert.deepEqual([ronda.noVa, ronda.adjuntos[0].pieza], [['Libro de códigos'], 'Base']);
});
