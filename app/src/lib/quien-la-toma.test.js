import test from 'node:test';
import assert from 'node:assert/strict';
import { matrizCarga } from './domain.js';
import { cambioDePersona, pasarA, quienLaToma } from './quien-la-toma.js';

const hoy = '2026-08-10'; // lunes
const semana = { inicio: hoy, fin: '2026-08-14' };
const persona = (id, mas = {}) => ({ id, nombre: id.toUpperCase(), rol: 'practicante', estado: 'activo', grupoId: 'g', ...mas });
const macro = (id, responsableIds, mas = {}) => ({ id, proyectoId: 'p', nombre: `Actividad ${id}`, estado: 'pendiente', ...semana, responsableIds, responsableId: responsableIds[0], ...mas });
const datos = (macros, mas = {}) => ({
  proyectos: [
    { id: 'p', nombre: 'Alfa', estado: 'activo', deadline: '2026-12-01', etapas: [], entregables: [], asignaciones: [{ responsableId: 'b', responsabilidad: 'ejecuta' }] },
    { id: 'q', nombre: 'Beta', estado: 'activo', deadline: '2026-12-01', etapas: [], entregables: [] },
  ],
  gruposEquipo: [{ id: 'g', nombre: 'Equipo cuantitativo' }],
  responsables: [persona('a'), persona('b'), persona('c'), persona('jefa', { rol: 'jefe_proyectos' })],
  macros, micros: [], eventos: [], bitacora: [], disponibilidades: [], ajustes: { feriados: [] }, ...mas,
});
const quienes = (x) => x.candidatos.map((c) => c.persona.id);

test('propone a quien tiene espacio: primero quien está en el proyecto, y avisa quién no está', () => {
  const [x] = quienLaToma(datos([macro('1', ['a']), macro('2', ['a'], { proyectoId: 'q' })]), 'a', { hoy });
  assert.equal(x.id, '1');
  assert.deepEqual([x.tiene, x.queda], [10, 5]);
  assert.deepEqual(quienes(x), ['b', 'c'], 'nunca la jefatura');
  assert.deepEqual(x.candidatos.map((c) => [c.enProyecto, c.libres, c.antes, c.ahora]), [[true, 5, 0, 5], [false, 5, 0, 5]]);
});

test('sin carga de más no pregunta, y lo empezado no se propone', () => {
  assert.deepEqual(quienLaToma(datos([macro('1', ['a'])]), 'a', { hoy }), []);
  const x = quienLaToma(datos([macro('1', ['a'], { estado: 'en_curso' }), macro('2', ['a'])]), 'a', { hoy });
  assert.deepEqual(x.map((o) => o.id), ['2']);
});

test('no propone a quien se pasaría en alguna semana de las que dura', () => {
  const d = datos([
    macro('1', ['a'], { fin: '2026-08-21' }), macro('2', ['a'], { estado: 'en_curso' }),
    macro('3', ['b'], { proyectoId: 'q', inicio: '2026-08-17', fin: '2026-08-21' }),
  ], { disponibilidades: [{ responsableId: 'c', semana: '2026-08-10', horasDisponibles: 0, motivo: 'Vacaciones' }] });
  const [x] = quienLaToma(d, 'a', { hoy });
  assert.deepEqual([x.id, quienes(x)], ['1', []], 'sin nadie con espacio, toca mover la fecha');
});

test('pasar la actividad conserva a quien la comparte y el esfuerzo, y no pisa un cambio de otro', () => {
  assert.deepEqual(cambioDePersona({ responsableIds: ['a', 'c'], esfuerzoPorResponsable: { a: 8, c: 2 } }, 'a', 'b'),
    { responsableIds: ['b', 'c'], responsableId: 'b', esfuerzoPorResponsable: { c: 2, b: 8 } });
  const d = datos([macro('1', ['a']), macro('2', ['a'])]);
  const [x] = quienLaToma(d, 'a', { hoy });
  const r = pasarA(x, 'a', 'b', 'Carga')(d);
  assert.deepEqual(r.macros.find((m) => m.id === x.id).responsableIds, ['b']);
  assert.equal(matrizCarga(r, [hoy]).get(hoy).get('a').dias, 5);
  const movida = { ...d, macros: d.macros.map((m) => ({ ...m, fin: '2026-08-13' })) };
  assert.equal(pasarA(x, 'a', 'b')(movida), movida);
});

test('una macro y su micro el mismo día cuentan una vez', () => {
  const micro = { id: 'm', macroId: '1', proyectoId: 'p', nombre: 'Piloto', estado: 'pendiente', fecha: '2026-08-12', dias: 1, responsableIds: ['a'], responsableId: 'a' };
  const dias = (d, id = 'a') => matrizCarga(d, [hoy]).get(hoy).get(id)?.dias ?? 0;
  assert.equal(dias(datos([macro('1', ['a'])], { micros: [micro] })), 5);
  assert.equal(dias(datos([macro('1', ['a'])], { micros: [{ ...micro, macroId: null }] })), 6);
  const deOtra = datos([macro('1', ['a'])], { micros: [{ ...micro, responsableIds: ['b'], responsableId: 'b' }] });
  assert.deepEqual([dias(deOtra), dias(deOtra, 'b')], [5, 1], 'cada quien suma lo suyo');
});
