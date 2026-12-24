import test from 'node:test';
import assert from 'node:assert/strict';
import * as mut from './mutators.js';
import { bandejaRevision, fechaRevision, textoDeProducto } from './revision.js';
import { estadoLlano } from './que-te-toca.js';

const ids = { proyectoId: 'p1', entregableId: 'e1' };
const base = () => ({
  ajustes: {}, responsables: [], eventos: [], bitacora: [],
  proyectos: [{
    id: 'p1', nombre: 'Estudio', estado: 'iniciado', etapas: [], insumos: [], asignaciones: [],
    entregables: [{
      id: 'e1', nombre: 'Informe', fecha: '2026-12-30', estado: 'en_revision', microId: 'revisar', clase: 'interno',
      rondas: [{ n: 1, enviadoEn: '2026-12-20T15:00:00.000Z', enviadoPor: null, revisionDesde: '2026-12-21T15:00:00.000Z', adjuntos: [{ id: 'ad-0000000000000001', nombre: 'Informe.docx', bytes: 10, subidoEn: '2026-12-20T15:00:00.000Z' }] }],
    }],
  }],
  macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Informe', inicio: '2026-12-14', fin: '2026-12-30', estado: 'en_curso' }],
  micros: [
    { id: 'redactar', proyectoId: 'p1', macroId: 'm1', nombre: 'Redactar informe', fecha: '2026-12-14', dias: 3, estado: 'hecha' },
    { id: 'revisar', proyectoId: 'p1', macroId: 'm1', nombre: 'Revisión del informe', fecha: '2026-12-21', dias: 2, estado: 'en_curso' },
  ],
});
const deEntregable = (d) => d.proyectos[0].entregables[0];
const estados = (d) => Object.fromEntries(d.micros.map((m) => [m.id, m.estado]));

test('retirar el visto bueno devuelve la misma versión a revisión y el plan a como estaba', () => {
  const antes = base();
  const aprobado = mut.darVistoBueno(ids)(antes);
  assert.equal(deEntregable(aprobado).estado, 'aprobado');
  const vuelta = mut.pasarEntregableA({ ...ids, estado: 'en_revision' })(aprobado);
  const e = deEntregable(vuelta);
  assert.equal(e.estado, 'en_revision');
  assert.equal(e.rondas.length, 1);
  assert.equal(e.rondas[0].resultado, null);
  assert.equal(e.rondas[0].cerradaEn, null);
  assert.equal(e.rondas[0].adjuntos.length, 1);
  assert.deepEqual(estados(vuelta), estados(antes));
  assert.equal(bandejaRevision(vuelta, '2026-12-23').revisando.length, 1);
  // Y se puede volver a dar.
  assert.equal(deEntregable(mut.darVistoBueno(ids)(vuelta)).estado, 'aprobado');
});

test('un visto bueno sin registro de los pasos reabre la última revisión hecha', () => {
  const antes = base();
  antes.proyectos[0].entregables[0].microId = 'enviar';
  antes.micros.push({ id: 'enviar', proyectoId: 'p1', macroId: 'm1', nombre: 'Enviar informe', fecha: '2026-12-30', dias: 1, estado: 'pendiente' });
  const aprobado = mut.darVistoBueno(ids)(antes);
  assert.equal(estados(aprobado).revisar, 'hecha');
  delete deEntregable(aprobado).rondas[0].planVisto;
  const vuelta = mut.retirarVistoBueno(ids)(aprobado);
  assert.equal(deEntregable(vuelta).estado, 'en_revision');
  assert.equal(estados(vuelta).revisar, 'en_curso');
});

test('sin visto bueno que retirar no cambia nada', () => {
  const d = base();
  assert.equal(mut.retirarVistoBueno(ids)(d), d);
});

test('con la fecha por definir no hay entrega, revisión ni atraso', () => {
  const e = { id: 'x', nombre: 'Base', fecha: '2026-12-10', porDefinir: true, estado: 'pendiente', clase: 'cliente' };
  assert.equal(fechaRevision(e), null);
  assert.equal(textoDeProducto(e, '2026-12-23'), 'Fecha por definir');
  assert.deepEqual(estadoLlano(e, '2026-12-23'), { texto: 'Fecha por definir', tono: 'pendiente', atraso: false });
  const d = base();
  d.proyectos[0].entregables = [e];
  assert.equal(bandejaRevision(d, '2026-12-23').proximas.length, 0);
  // Elegir la misma fecha provisional también la define.
  const definido = mut.updSub('p1', 'entregables', 'x', { fecha: '2026-12-10', porDefinir: false })(d);
  assert.ok(!deEntregable(definido).porDefinir);
});
