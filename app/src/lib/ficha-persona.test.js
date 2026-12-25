import test from 'node:test';
import assert from 'node:assert/strict';
import { cambiosDeFecha, cifrasDePersonas, conEseNombre, conNombreDe, hechoDesdeElLunes } from './ficha-persona.js';
import { cambioDePersona, pasarA, trabajoParaTomar } from './quien-la-toma.js';

const hoy = '2026-12-23'; // miércoles
const mov = (cuando, de, a, motivo) => ({ cuando, autorId: 'j', cambios: [{ campo: 'fin', de, a }], ...(motivo ? { motivo } : {}) });
const base = {
  feriados: [], eventos: [], disponibilidades: [], gruposEquipo: [{ id: 'g', nombre: 'Equipo cuantitativo' }],
  responsables: [{ id: 'a', nombre: 'Ana', rol: 'practicante', estado: 'activo', grupoId: 'g' }, { id: 'b', nombre: 'Beto', rol: 'practicante', estado: 'activo', grupoId: 'g' }, { id: 'c', nombre: 'Carla Ruiz', estado: 'retirado' }],
  proyectos: [{ id: 'p', nombre: 'Norte', estado: 'en_curso', asignaciones: [], entregables: [] }],
  macros: [
    { id: 'm1', proyectoId: 'p', nombre: 'Guía', estado: 'pendiente', inicio: '2026-12-21', fin: '2026-12-30', responsableIds: ['a'], historial: [mov('2026-12-01T15:00:00Z', '2026-12-20', '2026-12-24'), mov('2026-12-21T15:00:00Z', '2026-12-24', '2026-12-28', 'El cliente pidió más días'), mov('2026-12-22T15:00:00Z', '2026-12-28', '2026-12-30')] },
    { id: 'm2', proyectoId: 'p', nombre: 'Ida y vuelta', estado: 'pendiente', inicio: '2027-02-01', fin: '2027-02-05', responsableIds: ['a'], historial: [mov('2026-12-21T15:00:00Z', '2027-02-05', '2027-02-08', 'x'), mov('2026-12-22T15:00:00Z', '2027-02-08', '2027-02-05', 'y')] },
    { id: 'm3', proyectoId: 'p', nombre: 'Base', estado: 'hecha', inicio: '2026-12-14', fin: '2026-12-22', responsableIds: ['a'], realizacion: { confirmadoEn: '2026-12-22T15:00:00Z', responsableIds: ['a'] } },
    { id: 'm4', proyectoId: 'p', nombre: 'Anterior', estado: 'hecha', inicio: '2026-12-14', fin: '2026-12-18', responsableIds: ['a'], realizacion: { confirmadoEn: '2026-12-18T15:00:00Z', responsableIds: ['a'] } },
  ],
  micros: [],
};

test('lo que cambió de fecha en siete días: de la primera a la última, con su motivo', () => {
  const [uno, ...resto] = cambiosDeFecha(base, 'a', hoy);
  assert.deepEqual([uno.id, uno.antes, uno.ahora, uno.dias, uno.motivo], ['m1', '2026-12-24', '2026-12-30', 6, 'El cliente pidió más días']);
  assert.deepEqual(resto, [], 'lo que volvió a su fecha no cuenta');
});

test('desde el lunes solo sale lo hecho esta semana', () => {
  assert.deepEqual(hechoDesdeElLunes(base, 'a', hoy).map((x) => x.id), ['m3']);
});

test('las cifras llevan su gente y la que es cero no sale', () => {
  const dia = (n, espera = 0, avisadas = []) => ({ grupos: { atrasado: Array(n).fill({}), espera: Array(espera).fill({}) }, avisadas });
  const cifras = cifrasDePersonas(base.responsables.slice(0, 2), {
    cargas: new Map([['a', { dias: 7, capacidad: 5, sinTerminar: 0 }], ['b', { dias: 0, capacidad: 5, sinTerminar: 1 }]]),
    // Lo aprobado ayer sigue en la lista, pero ya no está en revisión.
    dias: new Map([['a', dia(0, 2, [{ tono: 'hecho' }])], ['b', dia(1, 0, [{ tono: 'revision' }])]]),
  });
  assert.deepEqual(cifras.map((c) => [c.id, ...c.ids]), [['atraso', 'b'], ['demas', 'a'], ['revision', 'b'], ['espera', 'a']]);
});

test('un nombre repetido se reconoce sin tildes ni mayúsculas, también si está retirado', () => {
  assert.equal(conEseNombre(base, ' carla  RUIZ')?.id, 'c');
  assert.equal(conEseNombre(base, 'Ana', 'a'), null);
  assert.equal(conEseNombre(base, ''), null);
});

test('quien está libre puede tomar lo que no tiene responsable y lo de quien tiene de más', () => {
  const data = { ...base, macros: [
    ...['x', 'y'].map((id) => ({ id, proyectoId: 'p', nombre: id, estado: 'pendiente', inicio: '2026-12-28', fin: '2027-01-01', responsableIds: ['a'] })),
    { id: 'z', proyectoId: 'p', nombre: 'z', estado: 'pendiente', inicio: '2026-12-28', fin: '2026-12-29', responsableIds: [] },
    { id: 'w', proyectoId: 'p', nombre: 'w', estado: 'en_curso', inicio: '2026-12-28', fin: '2027-01-01', responsableIds: ['a'] },
  ] };
  const suyas = trabajoParaTomar(data, 'b', { hoy });
  assert.deepEqual(suyas.map((x) => [x.id, x.de?.id ?? null]), [['z', null], ['x', 'a'], ['y', 'a']]);
  assert.deepEqual(trabajoParaTomar(data, 'a', { hoy }), [], 'quien está lleno no recibe nada');
  const despues = pasarA(suyas[0], null, 'b', 'Sin responsable')(data);
  assert.deepEqual(despues.macros.find((m) => m.id === 'z').responsableIds, ['b']);
  assert.equal(pasarA(suyas[0], null, 'a', '')(despues), despues, 'si alguien ya la tomó, no se pisa');
  assert.deepEqual(cambioDePersona({ responsableIds: [] }, null, 'b').responsableIds, ['b']);
});

test('una categoría con el nombre de otra se reconoce sin tildes ni mayúsculas', () => {
  const lista = [{ id: 'a', nombre: 'Acreditación' }, { id: 'b', nombre: 'Encuesta' }];
  assert.equal(conNombreDe(lista, ' acreditacion ', 'b')?.id, 'a');
  assert.equal(conNombreDe(lista, 'Acreditación', 'a'), null);
  assert.equal(conNombreDe(lista, ''), null);
});
