import test from 'node:test';
import assert from 'node:assert/strict';
import { conciliarConElExcel, conLoLeido } from './schedule-import-conciliar.js';
import { aplicarReimportacion } from './operaciones/reimportar.js';
import { aplicarImportacionCronograma } from './schedule-import-apply.js';

const fila = (row, name, start, end, extra = {}) => ({
  key: `C:${row}`, signature: `campo|${name}`.toLowerCase(), row, name, phase: 'Trabajo de campo', phaseInferred: false, start, end,
  responsibleId: 'r-1', responsibleRaw: 'Bruno', responsibilityType: 'internal', product: '', dateEvidence: 'columns', dateConfidence: 0.9,
  externalGate: false, deliverableCandidate: false, include: true, ...extra,
});
const excel = (...activities) => conLoLeido({ fileName: 'plan.xlsx', sheet: 'C', version: '1', format: 'structured', confidence: 'high', activities });
const V1 = [
  fila(2, 'Trabajo de campo', '2027-01-11', '2027-01-29'),
  fila(3, 'Limpieza de la base', '2027-02-01', '2027-02-05'),
  fila(4, 'Informe final', '2027-02-08', '2027-02-19'),
];
const cargado = () => aplicarImportacionCronograma({
  version: 2, responsables: [{ id: 'r-1', nombre: 'Bruno' }, { id: 'r-2', nombre: 'Carla' }],
  proyectos: [{ id: 'p', nombre: 'Estudio', codigo: 'E', deadline: '2027-03-31', estado: 'activo', responsableIds: [], asignaciones: [], etapas: [], entregables: [] }],
  macros: [], micros: [], bitacora: [], eventos: [],
}, { projectId: 'p', plan: excel(...V1), mode: 'create', appliedAt: '2026-12-01T12:00:00Z' });
const cambiar = (d, nombre, campos) => ({ ...d, macros: d.macros.map((m) => (m.nombre === nombre ? { ...m, ...campos } : m)) });
const enLaApp = () => cambiar(cambiar(cargado(), 'Trabajo de campo', { inicio: '2027-01-18', fin: '2027-02-05', responsableId: 'r-2', responsableIds: ['r-2'] }),
  'Limpieza de la base', { nombre: 'Limpieza y codificación de la base' });
const cargar = (d, plan, elecciones) => aplicarReimportacion(d, { proyectoId: 'p', plan, elecciones, hoy: '2026-12-23', ahora: '2026-12-23T12:00:00Z' }).datos;
const como = (d) => d.macros.map((m) => [m.nombre, m.inicio, m.fin, m.responsableId].join(' '));

test('volver a cargar el Excel conserva lo cambiado en ArtTracker y aplica solo lo que cambió en el Excel', () => {
  const d = enLaApp();
  const v2 = excel(V1[0], V1[1], { ...V1[2], end: '2027-02-22' });
  assert.deepEqual(como(cargar(d, v2)), [
    'Trabajo de campo 2027-01-18 2027-02-05 r-2',
    'Limpieza y codificación de la base 2027-02-01 2027-02-05 r-1',
    'Informe final 2027-02-08 2027-02-22 r-1',
  ]);
  const c = conciliarConElExcel(d, 'p', v2);
  assert.deepEqual(c.cambios.map((x) => [x.nombre, x.campos.map((y) => y.campo)]), [['Informe final', ['fechas']]]);
  assert.deepEqual(c.conservadas.map((x) => x.nombre).sort(), ['Limpieza y codificación de la base', 'Trabajo de campo']);
});

test('lo que cambió en los dos lados se pregunta, con ArtTracker elegido', () => {
  const d = enLaApp();
  const v2 = excel({ ...V1[0], end: '2027-02-02' }, V1[1], V1[2]);
  const [campo] = conciliarConElExcel(d, 'p', v2).cambios;
  assert.deepEqual(campo.campos.filter((x) => x.pregunta).map((x) => [x.campo, x.elegido]), [['fechas', 'app']]);
  assert.match(como(cargar(d, v2))[0], /2027-01-18 2027-02-05/);
  assert.match(como(cargar(d, v2, { 'C:2:fechas': 'excel' }))[0], /2027-01-11 2027-02-02 r-2/);
  // Contestado una vez, el mismo Excel no lo vuelve a preguntar.
  assert.equal(conciliarConElExcel(cargar(d, v2), 'p', v2).cambios.length, 0);
});

test('un nombre cambiado en el Excel no repite la macro, salvo que se diga que es otra', () => {
  const d = cargado();
  const v2 = excel(V1[0], V1[1], { ...V1[2], name: 'Informe final de resultados', signature: 'campo|informe final de resultados' });
  assert.equal(conciliarConElExcel(d, 'p', v2).cambios[0].misma.nombre, 'Informe final');
  const misma = cargar(d, v2);
  assert.equal(misma.macros.length, 3);
  assert.equal(misma.macros.find((m) => m.nombre === 'Informe final de resultados').id, d.macros.find((m) => m.nombre === 'Informe final').id);
  assert.equal(cargar(d, v2, { 'C:4:misma': 'no' }).macros.length, 4);
});

test('un plan cargado antes de guardar lo que traía el Excel pregunta por todo lo distinto', () => {
  const d = enLaApp();
  const viejo = { ...d, macros: d.macros.map(({ importSource: { traia: _t, ...fuente }, ...m }) => ({ ...m, importSource: fuente })) };
  const v2 = excel(V1[0], V1[1], { ...V1[2], end: '2027-02-22' });
  const c = conciliarConElExcel(viejo, 'p', v2);
  assert.ok(c.cambios.every((x) => x.campos.every((y) => y.pregunta && y.elegido === 'app')));
  assert.equal(c.cambios.length, 3);
  assert.deepEqual(como(cargar(viejo, v2)), como(viejo));
});

test('lo corregido a mano en la revisión se aplica sin preguntar', () => {
  const d = enLaApp();
  const v2 = excel(...V1);
  v2.activities[0] = { ...v2.activities[0], start: '2027-01-12', end: '2027-01-30', aMano: ['fechas'] };
  assert.match(como(cargar(d, v2))[0], /2027-01-12 2027-01-30 r-2/);
});

test('dejar a mano una actividad sin responsable se respeta', () => {
  const d = cargado();
  const v2 = excel(...V1);
  v2.activities[0] = { ...v2.activities[0], responsibleId: null, aMano: ['responsable'] };
  assert.equal(cargar(d, v2).macros.find((m) => m.nombre === 'Trabajo de campo').responsableId, null);
  v2.activities[0] = { ...v2.activities[0], aMano: [] };
  assert.ok(cargar(d, v2).macros.find((m) => m.nombre === 'Trabajo de campo').responsableId);
});
