import test from 'node:test';
import assert from 'node:assert/strict';
import { entregaDeFila, lineaDeProyecto, lineaEnTexto, lugarEn, planPorMacro, ventanaDeLineas } from './linea-proyecto.js';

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

test('lo que ya se entregó a revisión no sale como entrega vencida', () => {
  const con = (extra) => lineaDeProyecto({ macros: [], micros: [] }, { id: 'p', entregables: [{ id: 'e', nombre: 'Informe', fecha: '2026-12-10', estado: 'en_elaboracion', ...extra }] }, '2026-12-23').siguiente.estado;
  assert.equal(con({}), 'atrasada');
  assert.equal(con({ estado: 'en_revision', rondas: [{ entregadaEn: '2026-12-09T15:00:00.000Z' }] }), 'por-venir');
  assert.equal(con({ estado: 'aprobado' }), 'por-venir');
});
test('lo que espera a alguien de fuera no va tarde y lo que ya no aplica no se dibuja', () => {
  const p = { id: 'p1', entregables: [{ id: 'x', nombre: 'X', fecha: '2026-12-01', estado: 'pendiente', noAplica: { en: '2026-12-02' } }] };
  const m = { proyectoId: 'p1', inicio: '2026-12-01', fin: '2026-12-10', estado: 'pendiente' };
  const linea = lineaDeProyecto({ macros: [
    { ...m, id: 'a', nombre: 'A', espera: { de: 'Cliente', que: 'La base', desde: '2026-12-05' } },
    { ...m, id: 'b', nombre: 'B' }, { ...m, id: 'c', nombre: 'C', estado: 'hecha', noAplica: { en: '2026-12-02' } },
  ], micros: [] }, p, HOY);
  assert.deepEqual(linea.tramos.map((t) => [t.nombre, t.estado]), [['A', 'en-curso'], ['B', 'atrasada']]);
  assert.deepEqual(linea.entregas, []);
});

test('una entrega fuera de toda actividad tiene su propia fila, en orden de fecha', () => {
  const p = { id: 'p1', entregables: [{ id: 'a', nombre: 'Anexo', fecha: '2027-01-05', estado: 'pendiente' }, { id: 'b', nombre: 'Informe', fecha: '2027-02-05', estado: 'pendiente' }] };
  const filas = planPorMacro(lineaDeProyecto(data, p, HOY), p, [], [{ id: 'control:x', nombre: 'Control', inicio: '2027-01-02', fin: '2027-01-02', entregas: [], suelta: 'control' }]);
  assert.deepEqual(filas.map((f) => f.id), ['m0', 'm1', 'control:x', 'entregable:a', 'm2']);
  assert.equal(entregaDeFila(filas[3]), null);
  assert.equal(entregaDeFila(filas[4]), 'Entrega: Informe');
});

test('con varias entregas dice cuántas faltan y la próxima', () => {
  const e = (fecha, estado = 'por-venir') => ({ nombre: 'Reporte', fecha, estado });
  assert.equal(entregaDeFila({ nombre: 'Campo', fin: '2027-01-30', entregas: [e('2026-12-01', 'hecha'), e('2027-01-08'), e('2027-01-15')] }), '2 entregas, la próxima el 8 ene');
  assert.equal(entregaDeFila({ nombre: 'Reporte', fin: '2027-01-30', entregas: [e('2027-01-15')] }), 'Entrega el 15 ene');
});
