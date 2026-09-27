import test from 'node:test';
import assert from 'node:assert/strict';
import { TOPE_HISTORIAL, cambiosEntre, conCambioRegistrado, lineasDeHistorial } from './historial-actividad.js';
import { updMacro, updMicro, cambiarEstadoActividadAbierta } from './mutators.js';
import { cambioDeshacible } from './deshacer.js';

const base = () => ({
  ajustes: { miResponsableId: 'r1' },
  proyectos: [{ id: 'p', estado: 'ejecucion', etapas: [], entregables: [], riesgos: [], controles: [], controlHistorial: [] }],
  responsables: [{ id: 'r1', nombre: 'Gonzalo' }, { id: 'r2', nombre: 'Kamila' }],
  macros: [{ id: 'm', proyectoId: 'p', nombre: 'Campo', inicio: '2026-07-01', fin: '2026-07-10', estado: 'pendiente', responsableIds: ['r1'] }],
  micros: [{ id: 'a', proyectoId: 'p', macroId: 'm', nombre: 'Piloto', fecha: '2026-07-02', dias: 1, estado: 'pendiente', responsableIds: ['r1'] }],
  bitacora: [], eventos: [],
});

test('solo cuenta los campos seguidos y compara responsables como lista', () => {
  assert.deepStrictEqual(cambiosEntre({ nombre: 'A', responsableId: 'r1' }, { nombre: 'A', responsableIds: ['r1'], color: 'x' }), []);
  assert.deepStrictEqual(cambiosEntre({ fecha: '2026-07-02' }, { fecha: '2026-07-05' }), [{ campo: 'fecha', de: '2026-07-02', a: '2026-07-05' }]);
});

test('updMicro y updMacro anotan qué cambió, quién (Mi perfil) y cuándo', () => {
  const d = updMicro('a', { fecha: '2026-07-05', responsableIds: ['r2'] })(base());
  const [entrada] = d.micros[0].historial;
  assert.strictEqual(entrada.autorId, 'r1');
  assert.match(entrada.cuando, /^\d{4}-\d{2}-\d{2}T/);
  assert.deepStrictEqual(entrada.cambios.map((c) => c.campo), ['fecha', 'responsableIds']);
  const d2 = updMacro('m', { fin: '2026-07-12' })(d);
  assert.deepStrictEqual(d2.macros[0].historial[0].cambios, [{ campo: 'fin', de: '2026-07-10', a: '2026-07-12' }]);
  const d3 = cambiarEstadoActividadAbierta({ kind: 'micro', id: 'a', estado: 'en_curso' })(d2);
  assert.strictEqual(d3.micros[0].historial.length, 2);
  assert.strictEqual(updMicro('a', { nombre: 'Piloto' })(base()).micros[0].historial, undefined, 'sin cambio real no anota');
});

test('Deshacer retira también la entrada del historial', () => {
  const d = base();
  const deshacible = cambioDeshacible(updMicro('a', { fecha: '2026-07-09' }), { colecciones: ['micros'] });
  const despues = deshacible.aplicar(d);
  assert.strictEqual(despues.micros[0].historial.length, 1);
  assert.strictEqual(deshacible.deshacer(despues), d);
});

test('tope de entradas y lectura en palabras', () => {
  let actividad = { id: 'a', fecha: '2026-07-01' };
  for (let i = 0; i < TOPE_HISTORIAL + 5; i += 1) {
    actividad = conCambioRegistrado(actividad, { ...actividad, fecha: `2026-08-${String((i % 28) + 1).padStart(2, '0')}` }, { autorId: 'r1', cuando: `2026-09-26T10:${String(i % 60).padStart(2, '0')}:00Z` });
  }
  assert.strictEqual(actividad.historial.length, TOPE_HISTORIAL);
  const d = updMicro('a', { responsableIds: ['r2'], dias: 2 })(base());
  const [linea] = lineasDeHistorial(d.micros[0], { nombrePersona: (id) => ({ r1: 'Gonzalo', r2: 'Kamila' })[id] });
  assert.strictEqual(linea.texto, 'Duración: antes 1, ahora 2 días. Responsable: antes Gonzalo, ahora Kamila');
  assert.strictEqual(linea.autor, 'Gonzalo');
});
