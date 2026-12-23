import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmarActividadRealizada, darVistoBueno, reabrirActividadRealizada, updMicro, updSub } from './mutators.js';
import { macroSinNadaPendiente } from './cierre-de-macro.js';

const HOY = '2026-12-23';
const base = ({ entregables = [], micros = [], macro = {} } = {}) => ({
  proyectos: [{ id: 'p1', nombre: 'Estudio', estado: 'activo', entregables, insumos: [] }],
  macros: [{ id: 'm1', nombre: 'Primer producto', proyectoId: 'p1', inicio: '2026-12-18', fin: '2099-12-30', estado: 'pendiente', ...macro }],
  micros: micros.map((mi) => ({ proyectoId: 'p1', macroId: 'm1', dias: 1, estado: 'pendiente', fecha: '2099-12-30', responsableIds: ['yo'], ...mi })),
  responsables: [{ id: 'ana', nombre: 'Ana' }, { id: 'yo', nombre: 'Yo' }], eventos: [], ajustes: {},
});
const estadoMacro = (d) => d.macros[0].estado;

test('visto bueno y envío: la macro se cierra sola al entregar el producto', () => {
  const d = base({
    entregables: [{ id: 'e1', nombre: 'Base', fecha: '2099-12-30', estado: 'en_revision', microId: 'c', responsableIds: ['ana'], rondas: [{ enviadoPor: 'ana', enviadoEn: '2026-12-22T15:00:00.000Z' }] }],
    micros: [
      { id: 'a', nombre: 'Borrador', estado: 'hecha', responsableIds: ['ana'] },
      { id: 'b', nombre: 'Revisión', predecesoraClave: 'micro:a' },
      { id: 'c', nombre: 'Envío', predecesoraClave: 'micro:b' },
    ],
  });
  const aprobado = darVistoBueno({ proyectoId: 'p1', entregableId: 'e1' })(d);
  // Falta enviarlo: la macro sigue abierta.
  assert.equal(estadoMacro(aprobado), 'pendiente');
  const entregado = updSub('p1', 'entregables', 'e1', { estado: 'entregado' })(aprobado);
  assert.equal(entregado.micros.find((mi) => mi.id === 'c').estado, 'hecha');
  assert.equal(estadoMacro(entregado), 'hecha');
  // Reabrir el producto reabre su envío y la macro.
  assert.equal(estadoMacro(updSub('p1', 'entregables', 'e1', { estado: 'pendiente' })(entregado)), 'en_curso');
});

test('si el producto cuelga de un paso del equipo, la macro espera al envío y se cierra con él', () => {
  const d = base({
    entregables: [{ id: 'e1', nombre: 'Base', fecha: '2099-12-30', estado: 'en_revision', microId: 'c', responsableIds: ['ana'], rondas: [{ enviadoPor: 'ana', enviadoEn: '2026-12-22T15:00:00.000Z' }] }],
    micros: [
      { id: 'a', nombre: 'Borrador', estado: 'hecha', responsableIds: ['ana'] },
      { id: 'b', nombre: 'Revisión', predecesoraClave: 'micro:a' },
      { id: 'c', nombre: 'Entrega final', predecesoraClave: 'micro:b', responsableIds: ['ana'] },
    ],
  });
  const aprobado = darVistoBueno({ proyectoId: 'p1', entregableId: 'e1' })(d);
  assert.ok(aprobado.micros.every((mi) => mi.estado === 'hecha'));
  assert.equal(estadoMacro(aprobado), 'pendiente');
  assert.equal(estadoMacro(updSub('p1', 'entregables', 'e1', { estado: 'entregado' })(aprobado)), 'hecha');
});

test('un producto sin versiones, al indicar que se envió, cierra su paso y la macro', () => {
  const d = base({
    entregables: [{ id: 'e1', nombre: 'Base', fecha: '2099-12-30', estado: 'pendiente', microId: 'a' }],
    micros: [{ id: 'a', nombre: 'Envío' }],
  });
  const entregado = updSub('p1', 'entregables', 'e1', { estado: 'entregado' })(d);
  assert.equal(entregado.micros[0].estado, 'hecha');
  assert.equal(estadoMacro(entregado), 'hecha');
});

test('la última micro hecha cierra la macro, y reabrirla la vuelve a abrir', () => {
  const d = base({ micros: [{ id: 'a', nombre: 'Uno', estado: 'hecha' }, { id: 'b', nombre: 'Dos' }] });
  const hecha = confirmarActividadRealizada({ kind: 'micro', id: 'b', ejecutor: 'pulso', responsableIds: ['yo'], confirmadoEn: '2026-12-23T12:00:00.000Z' })(d);
  assert.equal(estadoMacro(hecha), 'hecha');
  assert.equal(estadoMacro(reabrirActividadRealizada({ kind: 'micro', id: 'b' })(hecha)), 'en_curso');
});

test('no se cierra si queda una micro, un producto, una espera o días por planear', () => {
  const hecha = { id: 'a', nombre: 'Uno', estado: 'hecha' };
  assert.equal(macroSinNadaPendiente(base({ micros: [hecha] }), 'm1', HOY), true);
  assert.equal(macroSinNadaPendiente(base({ micros: [hecha, { id: 'b', nombre: 'Dos' }] }), 'm1', HOY), false);
  assert.equal(macroSinNadaPendiente(base({ micros: [hecha], entregables: [{ id: 'e', nombre: 'E', estado: 'aprobado', microId: 'a' }] }), 'm1', HOY), false);
  assert.equal(macroSinNadaPendiente(base({ micros: [] }), 'm1', HOY), false);
  assert.equal(macroSinNadaPendiente(base({ micros: [{ ...hecha, noAplica: { en: HOY } }] }), 'm1', HOY), false);
  const corta = base({ micros: [{ ...hecha, fecha: '2026-12-22' }] });
  assert.equal(macroSinNadaPendiente(corta, 'm1', HOY), false);
  assert.equal(macroSinNadaPendiente({ ...corta, macros: [{ ...corta.macros[0], fin: '2026-12-22' }] }, 'm1', HOY), true);
  // Cambiar otra cosa de una micro ya hecha no cierra nada.
  assert.equal(estadoMacro(updMicro('a', { nombre: 'Otro nombre' })(base({ micros: [hecha] }))), 'pendiente');
});
