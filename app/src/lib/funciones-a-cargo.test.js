import test from 'node:test';
import assert from 'node:assert/strict';
import { pendientesDeFuncion, propuestaDeFuncion, propuestasDeFunciones, quienHaceLaFuncion, quienHariaLaActividad, repartoPorFuncion } from './funciones-a-cargo.js';

const HOY = '2026-12-22';
const persona = (responsabilidad, responsableId) => ({ responsabilidad, sujetoTipo: 'persona', responsableId, recurso: null });
const proyecto = (id, asignaciones, mas = {}) => ({ id, codigo: id, nombre: id, estado: 'ejecucion', etapas: [], responsableIds: [], asignaciones, entregables: [], ...mas });
const macro = (id, nombre, responsableIds, mas = {}) => ({ id, proyectoId: 'p', nombre, inicio: '2026-12-21', fin: '2026-12-30', estado: 'pendiente', responsableIds, responsableId: responsableIds[0], ...mas });
const base = (macros = [], asignaciones = [], mas = {}) => ({
  responsables: ['a', 'b', 'c'].map((id) => ({ id, nombre: { a: 'Ana', b: 'Beto', c: 'Caro' }[id], rol: 'practicante', estado: 'activo' })),
  proyectos: [proyecto('p', asignaciones, mas), proyecto('q', [persona('coordina', 'a')]), proyecto('r', [persona('coordina', 'a')])],
  macros, micros: [], ajustes: {},
});

test('propone a quien hace casi todo lo de una función, y dice por qué', () => {
  const d = base([macro('1', 'Reporte 1', ['b']), macro('2', 'Reporte 2', ['b'], { estado: 'hecha' }), macro('3', 'Reporte 3', ['c']), macro('4', 'Piloto', ['c'])]);
  assert.deepEqual(propuestaDeFuncion(d, 'p', 'informa'), { personaId: 'b', motivo: 'Hace 2 de 3' });
  assert.equal(propuestaDeFuncion(d, 'p', 'campo'), null, 'una sola actividad no alcanza');
  assert.deepEqual(propuestaDeFuncion(d, 'p', 'coordina'), { personaId: 'a', motivo: 'Coordina otros\u00a02' });
  assert.deepEqual(Object.keys(propuestasDeFunciones(d, 'p', ['coordina', 'campo', 'informa'])), ['coordina', 'informa']);
});

test('sin una persona clara no propone a nadie: empate o alguien retirado', () => {
  const d = base([macro('1', 'Reporte 1', ['b']), macro('2', 'Reporte 2', ['b']), macro('3', 'Reporte 3', ['c']), macro('4', 'Reporte 4', ['c'])]);
  assert.equal(propuestaDeFuncion(d, 'p', 'informa'), null);
  d.proyectos[2].asignaciones[0].responsableId = 'b';
  assert.equal(propuestaDeFuncion(d, 'p', 'coordina'), null);
  d.responsables[0].estado = 'retirado';
  assert.equal(propuestaDeFuncion(d, 'p', 'coordina').personaId, 'b');
});

test('lo pendiente de cada función: una actividad con pasos cuenta una vez, y lo hecho no cuenta', () => {
  const d = base([
    macro('1', 'Trabajo de campo', ['b']), macro('2', 'Piloto', ['b'], { fin: '2026-12-21' }), macro('3', 'Supervisión', ['b'], { estado: 'hecha' }),
    macro('4', 'Guía de preguntas', ['b']),
  ], [persona('campo', 'b'), persona('ejecuta', 'b')]);
  d.micros = [1, 2].map((n) => ({ id: `m${n}`, proyectoId: 'p', macroId: '1', nombre: `Zona ${n}`, fecha: `2026-12-2${n + 3}`, estado: 'pendiente', responsableIds: ['b'] }));
  const campo = pendientesDeFuncion(d, d.proyectos[0], 'campo', 'b', HOY);
  assert.deepEqual([campo.grupos.map((g) => g.nombre), campo.siguiente, campo.atrasados], [['Piloto', 'Trabajo de campo'], '2026-12-24', 1]);
  assert.deepEqual(pendientesDeFuncion(d, d.proyectos[0], 'ejecuta', 'b', HOY).grupos.map((g) => g.nombre), ['Guía de preguntas']);
});

test('quien coordina ve además cuántas entregas esperan su revisión', () => {
  const d = base([], [persona('coordina', 'a')], { entregables: [
    { id: 'e1', nombre: 'Base', fecha: '2026-12-23', estado: 'en_revision', responsableIds: ['b'], rondas: [{ n: 1, enviadoEn: '2026-12-21T15:00:00Z', enviadoPor: 'b' }] },
    { id: 'e2', nombre: 'Informe', fecha: '2026-12-28', estado: 'pendiente', responsableIds: ['b'], rondas: [] },
  ] });
  assert.deepEqual(pendientesDeFuncion(d, d.proyectos[0], 'coordina', 'a', HOY).porRevisar.map((e) => e.id), ['e1']);
});

test('se nota cuando la función la hace otra persona, y solo si es casi todo', () => {
  const suyas = [1, 2, 3, 4].map((n) => macro(`${n}`, `Piloto ${n}`, ['b']));
  const d = base([...suyas, macro('5', 'Supervisión', ['c'])], [persona('campo', 'c')]);
  const r = quienHaceLaFuncion(d, 'p', 'campo');
  assert.deepEqual([r.personaId, r.cuantas, r.de, r.items.length], ['b', 4, 5, 4]);
  // Lo que hacen juntos no es de otra persona.
  d.macros[0].responsableIds = ['b', 'c'];
  d.macros[1].responsableIds = ['b', 'c'];
  assert.equal(quienHaceLaFuncion(d, 'p', 'campo'), null);
  assert.equal(quienHaceLaFuncion(base(suyas), 'p', 'campo'), null, 'sin nadie en la función, se propone');
});

test('una actividad nueva: seguro si una persona tiene la función y la hace, y dos si hay duda', () => {
  const d = base([macro('1', 'Piloto', ['b']), macro('2', 'Supervisión', ['b'])], [persona('campo', 'b'), persona('ejecuta', 'c')]);
  assert.equal(quienHariaLaActividad(d, 'p', 'Trabajo de campo').segura.persona.id, 'b');
  // La función es de una y la viene haciendo otra.
  d.proyectos[0].asignaciones[0].responsableId = 'a';
  assert.deepEqual(quienHariaLaActividad(d, 'p', 'Trabajo de campo').dudas.map((x) => [x.persona.id, x.motivo]), [['b', 'Hace 2 de Campo'], ['a', 'Campo']]);
  // Nadie tiene la función: quien la hace y quien ejecuta.
  d.proyectos[0].asignaciones.shift();
  assert.deepEqual(quienHariaLaActividad(d, 'p', 'Trabajo de campo').dudas.map((x) => x.persona.id), ['b', 'c']);
  // Sin pistas, a nadie.
  assert.deepEqual(quienHariaLaActividad(d, 'p', 'Reporte'), {});
  assert.deepEqual(quienHariaLaActividad(d, 'p', 'Guía'), {});
  // Un paso es de quien hace su actividad, sin preguntar.
  assert.equal(quienHariaLaActividad(d, 'p', 'Zona norte', { macroId: '1' }).segura.persona.id, 'b');
});

test('dos personas con la misma función: se pregunta entre las dos', () => {
  const d = base([macro('1', 'Piloto', ['c'])], [persona('campo', 'b'), persona('campo', 'c')]);
  assert.deepEqual(quienHariaLaActividad(d, 'p', 'Supervisión').dudas.map((x) => x.persona.id), ['c', 'b']);
});

test('el reparto de una plantilla deja sin asignar lo que no dice su función', () => {
  const d = base([], [persona('campo', 'b')]);
  assert.deepEqual(repartoPorFuncion(d, 'p', [{ clave: '0.0', nombre: 'Diseño del instrumento' }, { clave: '1.0', nombre: 'Trabajo de campo' }]), { '1.0': 'b' });
});
