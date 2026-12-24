import test from 'node:test';
import assert from 'node:assert/strict';
import { lineaDeProyecto, lineaEnTexto, lugarEn, planPorMacro, ventanaDeLineas } from './linea-proyecto.js';

const HOY = '2026-12-22';
const proyecto = {
  id: 'p1', deadline: '2027-02-05',
  entregables: [
    { id: 'e2', nombre: 'Informe', fecha: '2027-02-05', estado: 'pendiente' },
    { id: 'e1', nombre: 'Base', fecha: '2026-12-18', estado: 'pendiente' },
    { id: 'e0', nombre: 'Plan', fecha: '2026-12-01', estado: 'entregado' },
    { id: 'e3', nombre: 'Anexo', fecha: '2027-01-01', estado: 'pendiente', porDefinir: true },
  ],
};
const data = {
  proyectos: [proyecto],
  macros: [
    { id: 'm2', proyectoId: 'p1', nombre: 'Análisis', inicio: '2027-01-11', fin: '2027-02-05', estado: 'pendiente' },
    { id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-06-01', fin: '2026-12-30', estado: 'pendiente' },
    { id: 'm0', proyectoId: 'p1', nombre: 'Diseño', inicio: '2026-05-01', fin: '2026-05-20', estado: 'pendiente' },
  ],
  micros: [],
};

test('los tramos y las entregas dicen si van a tiempo, corren hoy o se atrasaron', () => {
  const linea = lineaDeProyecto(data, proyecto, HOY);
  assert.deepEqual(linea.tramos.map((t) => [t.nombre, t.estado]), [['Diseño', 'atrasada'], ['Campo', 'en-curso'], ['Análisis', 'por-venir']]);
  assert.deepEqual(linea.entregas.map((e) => [e.id, e.estado]), [['e0', 'hecha'], ['e1', 'atrasada'], ['e2', 'por-venir']]);
  assert.equal(linea.siguiente.id, 'e1');
  assert.match(lineaEnTexto(linea), /^Entregas: Base, .+; Informe, /);
});

test('la escala no se estira hacia un inicio lejano y rotula cada mes', () => {
  const ventana = ventanaDeLineas([lineaDeProyecto(data, proyecto, HOY)], HOY);
  assert.ok(ventana.desde > '2026-11-20' && ventana.desde < HOY, ventana.desde);
  assert.ok(ventana.hasta > '2027-02-05');
  assert.deepEqual(ventana.meses.map((m) => m.etiqueta), ['nov', 'dic', 'ene', 'feb']);
  assert.equal(lugarEn(ventana, '2026-05-01'), 0);
  assert.ok(lugarEn(ventana, HOY) > 0 && lugarEn(ventana, HOY) < 50);
});

test('sin fechas no hay escala', () => {
  const vacio = { id: 'p2', entregables: [] };
  const linea = lineaDeProyecto({ macros: [], micros: [] }, vacio, HOY);
  assert.equal(ventanaDeLineas([linea], HOY), null);
  assert.equal(lineaEnTexto(linea), 'Sin entregas con fecha');
});

test('cada entrega va en la fila de su macro, también desde una micro', () => {
  const p = { ...proyecto, entregables: [
    { id: 'a', nombre: 'A', fecha: '2027-01-20', estado: 'pendiente', microId: 'mi1' },
    { id: 'b', nombre: 'B', fecha: '2027-01-20', estado: 'pendiente' },
    { id: 'c', nombre: 'C', fecha: '2026-12-10', estado: 'pendiente', macroId: 'm2' },
  ] };
  const filas = planPorMacro(lineaDeProyecto(data, p, HOY), p, [{ id: 'mi1', macroId: 'm1' }]);
  assert.deepEqual(filas.map((f) => [f.id, f.entregas.map((e) => e.id)]), [['m0', []], ['m1', ['a']], ['m2', ['c', 'b']]]);
});

test('un proyecto que solo tiene fases dibuja sus fases', () => {
  const conFases = { id: 'p3', etapas: [{ id: 'f1', nombre: 'Diseño', inicio: '2026-12-01', fin: '2026-12-30' }, { id: 'f2', nombre: 'Sin fechas' }] };
  assert.deepEqual(lineaDeProyecto({ macros: [], micros: [] }, conFases, HOY).tramos.map((t) => [t.nombre, t.estado, t.fase]), [['Diseño', 'en-curso', true]]);
});

test('un plan terminado se ve entero aunque sea de hace meses', () => {
  const p = { id: 'p1', deadline: '2026-07-30', entregables: [] };
  const terminado = { macros: [{ id: 'm', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-03-02', fin: '2026-07-20', estado: 'hecha' }], micros: [] };
  const ventana = ventanaDeLineas([lineaDeProyecto(terminado, p, HOY)], HOY, { entera: true });
  assert.ok(ventana.desde <= '2026-03-02' && ventana.hasta >= '2026-07-30' && ventana.hasta < HOY, `${ventana.desde} a ${ventana.hasta}`);
});
