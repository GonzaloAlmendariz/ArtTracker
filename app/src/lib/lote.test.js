import test from 'node:test';
import assert from 'node:assert/strict';
import { aplicarLote, movidasDelLote, planDeLote, resumenLote } from './lote.js';

const base = () => ({
  proyectos: [{ id: 'p', estado: 'ejecucion', etapas: [], riesgos: [], controles: [], controlHistorial: [] }],
  responsables: [{ id: 'r1', nombre: 'Kamila' }, { id: 'r2', nombre: 'Renzo' }],
  macros: [
    { id: 'm1', proyectoId: 'p', nombre: 'Campo', inicio: '2026-07-01', fin: '2026-07-10', estado: 'pendiente', responsableIds: ['r2'] },
    { id: 'm2', proyectoId: 'p', nombre: 'Informe', inicio: '2026-07-11', fin: '2026-07-20', estado: 'pendiente', responsableIds: ['r2'], esfuerzo: 5 },
  ],
  micros: [
    { id: 'a', proyectoId: 'p', macroId: 'm1', nombre: 'Piloto', fecha: '2026-07-02', dias: 1, estado: 'pendiente', responsableIds: ['r2'] },
    { id: 'b', proyectoId: 'p', macroId: 'm1', nombre: 'Cierre', fecha: '2026-07-06', dias: 2, estado: 'pendiente', responsableIds: ['r1'] },
  ],
  bitacora: [], eventos: [],
});

test('responsable en lote: cambia solo lo que no estaba ya así', () => {
  const d = base();
  const items = [{ kind: 'micro', id: 'a' }, { kind: 'micro', id: 'b' }];
  const cambio = { tipo: 'responsable', responsableId: 'r1' };
  assert.strictEqual(resumenLote(d, items, cambio).texto, '1 micro pasa a Kamila');
  const siguiente = aplicarLote(items, cambio)(d);
  assert.deepStrictEqual(siguiente.micros.map((mi) => mi.responsableIds), [['r1'], ['r1']]);
});

test('mover en lote: la primera pasa al día elegido y las demás conservan su distancia en días hábiles', () => {
  const d = base(); // a: jueves 2; b: lunes 6, dos días hábiles después
  const items = [{ kind: 'micro', id: 'b' }, { kind: 'micro', id: 'a' }];
  const siguiente = aplicarLote(items, { tipo: 'mover', fecha: '2026-07-10' })(d);
  assert.deepStrictEqual(siguiente.micros.map((mi) => mi.fecha), ['2026-07-10', '2026-07-14']);
  const antes = aplicarLote(items, { tipo: 'mover', fecha: '2026-07-01' })(d);
  assert.deepStrictEqual(antes.micros.map((mi) => mi.fecha), ['2026-07-01', '2026-07-03']);
  // Un sábado elegido pasa al lunes.
  assert.strictEqual(aplicarLote([items[1]], { tipo: 'mover', fecha: '2026-07-04' })(d).micros[0].fecha, '2026-07-06');
});

test('mover en lote: la macro lleva sus micros y nada se mueve dos veces', () => {
  const d = base();
  const items = [{ kind: 'macro', id: 'm1' }, { kind: 'micro', id: 'a' }];
  const cambio = { tipo: 'mover', fecha: '2026-07-02' };
  assert.strictEqual(planDeLote(d, items, cambio).cambios.length, 3);
  const siguiente = aplicarLote(items, cambio)(d);
  assert.deepStrictEqual([siguiente.macros[0].inicio, siguiente.macros[0].fin], ['2026-07-02', '2026-07-13']);
  assert.deepStrictEqual(siguiente.micros.map((mi) => mi.fecha), ['2026-07-03', '2026-07-07']);
  assert.strictEqual(siguiente.macros[1].inicio, '2026-07-11');
  assert.match(resumenLote(d, items, cambio).texto, /^1 macro y 1 micro se movieron, la primera al 2 jul, con 1 micro de sus macros$/);
});

test('marcar hechas en lote: cierra lo que puede y dice qué quedó y por qué', () => {
  const d = base();
  d.micros[1].responsableIds = [];
  const items = [{ kind: 'macro', id: 'm1' }, { kind: 'micro', id: 'a' }, { kind: 'micro', id: 'b' }];
  const cambio = { tipo: 'hecha', ahora: '2026-07-06T15:00:00.000Z' };
  const siguiente = aplicarLote(items, cambio)(d);
  assert.deepStrictEqual(siguiente.micros.map((mi) => mi.estado), ['hecha', 'pendiente']);
  assert.deepStrictEqual(siguiente.micros[0].realizacion.responsableIds, ['r2']);
  assert.strictEqual(resumenLote(d, items, cambio).texto, '1 micro quedó hecha, sin cambio: "Campo" (se cierra con sus micros), "Cierre" (falta el responsable)');
});

test('lote vacío o sin efecto no cambia nada', () => {
  const d = base();
  assert.strictEqual(aplicarLote([], { tipo: 'mover', fecha: '2026-07-09' })(d), d);
  assert.strictEqual(aplicarLote([{ kind: 'micro', id: 'a' }], { tipo: 'mover', fecha: '2026-07-02' })(d), d);
  assert.strictEqual(resumenLote(d, [{ kind: 'micro', id: 'b' }], { tipo: 'responsable', responsableId: 'r1' }).aplica, false);
});

test('mover en lote enseña lo que se mueve y guarda el motivo en cada una', () => {
  const d = base();
  const cambio = { tipo: 'mover', fecha: '2026-07-02' };
  const { lista, oficial } = movidasDelLote(d, [{ kind: 'macro', id: 'm1' }], cambio);
  assert.deepStrictEqual(lista.map((x) => [x.nombre, x.de, x.a]), [['Campo', '2026-07-01', '2026-07-02'], ['Piloto', '2026-07-02', '2026-07-03'], ['Cierre', '2026-07-06', '2026-07-07']]);
  assert.strictEqual(oficial, false);
  const conOficial = { ...d, macros: d.macros.map((m) => (m.id === 'm1' ? { ...m, oficial: true } : m)) };
  assert.strictEqual(movidasDelLote(conOficial, [{ kind: 'macro', id: 'm1' }], cambio).oficial, true);
  const siguiente = aplicarLote([{ kind: 'macro', id: 'm1' }], { ...cambio, motivo: 'Falta la autorización' })(d);
  for (const x of [siguiente.macros[0], ...siguiente.micros]) assert.strictEqual(x.historial.at(-1).motivo, 'Falta la autorización', x.nombre);
});

test('mover en lote deja lo hecho en su día', () => {
  const d = base();
  d.micros[0] = { ...d.micros[0], estado: 'hecha' };
  const cambio = { tipo: 'mover', fecha: '2026-07-08' }; // la macro empezaba el 1: cinco días hábiles
  const siguiente = aplicarLote([{ kind: 'macro', id: 'm1' }], cambio)(d);
  assert.deepStrictEqual(siguiente.micros.map((mi) => mi.fecha), ['2026-07-02', '2026-07-13']);
  assert.deepStrictEqual([siguiente.macros[0].inicio, siguiente.macros[0].fin], ['2026-07-01', '2026-07-17']);
  assert.match(resumenLote(d, [{ kind: 'micro', id: 'a' }, { kind: 'micro', id: 'b' }], cambio).texto, /sin cambio: "Piloto" \(ya está hecha\)/);
});

test('adelantar en lote no deja la macro terminando antes de lo ya hecho', () => {
  const d = base();
  d.micros[1] = { ...d.micros[1], fecha: '2026-07-08', dias: 2, estado: 'hecha' }; // miércoles 8 y jueves 9
  const siguiente = aplicarLote([{ kind: 'macro', id: 'm1' }], { tipo: 'mover', fecha: '2026-06-24' })(d);
  assert.deepStrictEqual([siguiente.macros[0].inicio, siguiente.macros[0].fin], ['2026-06-24', '2026-07-09']);
});
