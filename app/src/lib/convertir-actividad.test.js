import test from 'node:test';
import assert from 'node:assert/strict';
import { destinoMacroAMicro, macroAMicro, microAMacro } from './convertir-actividad.js';

const base = () => ({
  proyectos: [{ id: 'p1', estado: 'ejecucion', entregables: [
    { id: 'e1', nombre: 'Base limpia', microId: 'mi1', fecha: '2026-12-16' },
    { id: 'e2', nombre: 'Acta', macroId: 'm2', fecha: '2026-12-15' },
  ] }],
  macros: [
    { id: 'm1', proyectoId: 'p1', etapaId: 'f1', nombre: 'Procesamiento', inicio: '2026-12-14', fin: '2026-12-31', estado: 'en_curso', esfuerzo: 3 },
    { id: 'm2', proyectoId: 'p1', etapaId: 'f1', nombre: 'Reunión', inicio: '2026-12-15', fin: '2026-12-15', estado: 'pendiente', responsableIds: ['r1'] },
    { id: 'm3', proyectoId: 'p1', etapaId: 'f1', nombre: 'Informe', inicio: '2026-12-17', fin: '2026-12-22', estado: 'pendiente', predecesoraClave: 'micro:mi1' },
  ],
  micros: [
    { id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Limpieza', fecha: '2026-12-15', dias: 2, estado: 'hecha', historial: [{ fecha: 'x' }] },
  ],
});

test('una micro pasa a macro con sus fechas, su fase, sus entregables y sus dependencias', () => {
  const d = microAMacro('mi1')(base());
  assert.equal(d.micros.length, 0);
  const macro = d.macros.find((m) => m.id === 'mi1');
  assert.deepEqual([macro.inicio, macro.fin, macro.etapaId, macro.estado], ['2026-12-15', '2026-12-16', 'f1', 'hecha']);
  assert.equal(macro.macroId, undefined);
  assert.deepEqual(macro.historial, [{ fecha: 'x' }]);
  const e1 = d.proyectos[0].entregables[0];
  assert.deepEqual([e1.macroId, e1.microId, e1.fecha], ['mi1', null, '2026-12-16']);
  assert.equal(d.macros.find((m) => m.id === 'm3').predecesoraClave, 'macro:mi1');
});

test('una macro corta sin micros pasa a micro de la macro que la contiene', () => {
  const d = macroAMicro('m2')(base());
  assert.equal(d.macros.some((m) => m.id === 'm2'), false);
  const micro = d.micros.find((m) => m.id === 'm2');
  assert.deepEqual([micro.macroId, micro.fecha, micro.dias, micro.etapaId], ['m1', '2026-12-15', 1, undefined]);
  assert.deepEqual(micro.responsableIds, ['r1']);
  const e2 = d.proyectos[0].entregables[1];
  assert.deepEqual([e2.microId, e2.macroId], ['m2', null]);
  assert.equal(d.macros.find((m) => m.id === 'm1').esfuerzo, undefined, 'la macro con micros no declara esfuerzo');
});

test('una macro con micros, larga o sin macro que la contenga no se convierte', () => {
  assert.match(destinoMacroAMicro(base(), 'm1').motivo, /Tiene micros/);
  assert.match(destinoMacroAMicro(base(), 'm3').motivo, /días hábiles/);
  const sola = base();
  sola.macros = sola.macros.filter((m) => m.id !== 'm1');
  sola.micros = [];
  assert.match(destinoMacroAMicro(sola, 'm2').motivo, /Ninguna otra macro/);
  assert.equal(macroAMicro('m3')(base()).macros.length, 3);
});

test('ida y vuelta deja la micro como estaba', () => {
  const ida = microAMacro('mi1')(base());
  const vuelta = macroAMicro('mi1')(ida);
  const micro = vuelta.micros.find((m) => m.id === 'mi1');
  assert.deepEqual([micro.macroId, micro.fecha, micro.dias], ['m1', '2026-12-15', 2]);
  assert.equal(vuelta.macros.find((m) => m.id === 'm3').predecesoraClave, 'micro:mi1');
});

test('un proyecto finalizado no cambia', () => {
  const d = base();
  d.proyectos[0].estado = 'finalizado';
  assert.equal(microAMacro('mi1')(d), d);
});

test('una macro que empieza o termina en fin de semana no se convierte en micro', async () => {
  const { diasDeMicroExacta } = await import('./convertir-actividad.js');
  assert.equal(diasDeMicroExacta('2026-12-18', '2026-12-20'), null); // viernes a domingo
  assert.equal(diasDeMicroExacta('2026-12-19', '2026-12-22'), null); // sábado a martes
  assert.equal(diasDeMicroExacta('2026-12-18', '2026-12-21'), 2);    // viernes a lunes
  assert.equal(diasDeMicroExacta('2026-12-21', '2026-12-21'), 1);
});

test('una macro con tareas que se repiten unidas no se convierte en micro', async () => {
  const { destinoMacroAMicro } = await import('./convertir-actividad.js');
  const d = {
    proyectos: [{ id: 'p', estado: 'ejecucion' }],
    macros: [
      { id: 'a', proyectoId: 'p', inicio: '2026-12-14', fin: '2026-12-18' },
      { id: 'b', proyectoId: 'p', inicio: '2026-12-15', fin: '2026-12-16' },
    ],
    micros: [],
    tareasFijas: [{ id: 't', macroId: 'b' }],
  };
  assert.match(destinoMacroAMicro(d, 'b').motivo, /tareas que se repiten/);
  assert.equal(destinoMacroAMicro({ ...d, tareasFijas: [] }, 'b').padre.id, 'a');
});

test('convertir conserva el renglón del plan aprobado con su nuevo tipo', async () => {
  const { microAMacro } = await import('./convertir-actividad.js');
  const { esOficial } = await import('./cronograma-oficial.js');
  const d = {
    proyectos: [{ id: 'p', estado: 'ejecucion', entregables: [], cronogramaBaseline: { items: [{ kind: 'micro', id: 'mi', inicio: '2026-12-15', fin: '2026-12-15' }] } }],
    macros: [{ id: 'a', proyectoId: 'p', inicio: '2026-12-14', fin: '2026-12-18' }],
    micros: [{ id: 'mi', proyectoId: 'p', macroId: 'a', fecha: '2026-12-15', dias: 1 }],
  };
  const r = microAMacro('mi')(d);
  const proyecto = r.proyectos[0];
  assert.deepEqual(proyecto.cronogramaBaseline.items[0], { kind: 'macro', id: 'mi', inicio: '2026-12-15', fin: '2026-12-15' });
  assert.equal(esOficial(r.macros.find((m) => m.id === 'mi'), { proyecto, kind: 'macro' }), true);
});

test('las notas siguen encontrando la actividad después de convertirla', () => {
  const con = { ...base(), bitacora: [
    { id: 'n1', texto: 'Decisión: se amplía @[Limpieza](micro:mi1)', plan: [{ que: 'fecha', kind: 'micro', id: 'mi1' }] },
    { id: 'n2', texto: 'Nada' },
  ] };
  const d = microAMacro('mi1')(con);
  assert.equal(d.bitacora[0].texto, 'Decisión: se amplía @[Limpieza](macro:mi1)');
  assert.equal(d.bitacora[0].plan[0].kind, 'macro');
  assert.equal(d.bitacora[1], con.bitacora[1]);
  assert.equal(macroAMicro('mi1')(d).bitacora[0].texto, con.bitacora[0].texto);
});
