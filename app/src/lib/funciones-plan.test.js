import test from 'node:test';
import assert from 'node:assert/strict';
import { cambioDeshacible } from './deshacer.js';
import {
  devolverPendientes, funcionDeActividad, pasarPendientes, pendientesDelRelevo, relevosDeFuncion, responsablePorFuncion,
} from './funciones-plan.js';

const persona = (responsabilidad, responsableId) => ({ responsabilidad, sujetoTipo: 'persona', responsableId, recurso: null });
const actividad = (id, nombre, responsableIds, mas = {}) => ({
  id, proyectoId: 'p', etapaId: null, nombre, inicio: '2026-12-21', fin: '2026-12-30', estado: 'pendiente',
  responsableIds, responsableId: responsableIds[0], ...mas,
});
const base = () => ({
  responsables: ['a', 'b', 'c'].map((id) => ({ id, nombre: { a: 'Ana', b: 'Beto', c: 'Caro' }[id], rol: 'practicante', estado: 'activo' })),
  proyectos: [{
    id: 'p', codigo: 'P', nombre: 'Uno', estado: 'ejecucion', etapas: [], responsableIds: ['a', 'b'],
    asignaciones: [persona('coordina', 'a'), persona('campo', 'b'), persona('ejecuta', 'b')],
    entregables: [
      { id: 'e1', nombre: 'Base de campo', fecha: '2026-12-30', estado: 'pendiente', macroId: 'm1', responsableIds: ['b'], responsableId: 'b', encargadoEntregaId: 'b' },
      { id: 'e2', nombre: 'Ya entregado', fecha: '2026-12-01', estado: 'entregado', responsableIds: ['b'], responsableId: 'b' },
    ],
  }],
  macros: [
    actividad('m1', 'Trabajo de campo', ['b', 'a'], { esfuerzoPorResponsable: { b: 8, a: 3 } }),
    actividad('m2', 'Revisión de literatura', ['b']),
    actividad('m3', 'Piloto', ['b'], { estado: 'hecha' }),
    actividad('m4', 'Supervisión', ['b'], { avisoListo: { por: 'b', en: '2026-12-22T12:00:00Z' } }),
    actividad('m5', 'Supervisión norte', ['a']),
  ],
  micros: [], bitacora: [], historialSistema: [],
});
const antes = () => base().proyectos[0].asignaciones;
const soloCampo = () => [persona('coordina', 'a'), persona('campo', 'c'), persona('ejecuta', 'b')];

test('el nombre dice la función: un informe de campo es informar', () => {
  const casos = {
    'Trabajo de campo': 'campo', 'Supervisión de ruta': 'campo', 'Redacción del informe de campo': 'informa', 'Entrevistas a directivos': 'cuali',
    'Limpieza de la base de datos': 'procesamiento', 'Kickoff con el cliente': 'coordina', 'Revisión de literatura': null, 'Campaña interna': null, '': null,
  };
  for (const [nombre, funcion] of Object.entries(casos)) assert.equal(funcionDeActividad(nombre), funcion, nombre);
});

test('se propone a quien tiene la función, salvo que ya no esté en el equipo', () => {
  const d = base();
  assert.equal(responsablePorFuncion(d, 'p', 'Trabajo de campo').persona.id, 'b');
  assert.equal(responsablePorFuncion(d, 'p', 'Entrevistas'), null, 'nadie lleva Cualitativo');
  d.responsables[1].estado = 'retirado';
  assert.equal(responsablePorFuncion(d, 'p', 'Trabajo de campo'), null);
});

test('hay relevo solo si alguien sale y alguien entra en la misma función', () => {
  assert.deepEqual(relevosDeFuncion(antes(), soloCampo()), [{ de: 'b', a: 'c', funciones: ['campo'] }]);
  assert.deepEqual(relevosDeFuncion(antes(), [...antes(), persona('campo', 'c')]), []);
  assert.deepEqual(relevosDeFuncion(antes(), antes().slice(0, 1)), []);
});

test('viene marcado lo de esa función; lo hecho y lo avisado no salen', () => {
  const [relevo] = pendientesDelRelevo(base(), 'p', antes(), soloCampo());
  assert.deepEqual(relevo.items.map((x) => [x.id, x.marcado]).sort(), [['m1', true], ['m2', false]]);
});

test('si ya no le queda ninguna función, viene marcado todo', () => {
  const [relevo] = pendientesDelRelevo(base(), 'p', antes(), [persona('coordina', 'a'), persona('campo', 'c'), persona('ejecuta', 'c')]);
  assert.ok(relevo.items.length === 2 && relevo.items.every((x) => x.marcado));
});

test('un entregable suelto también se ofrece', () => {
  const d = base();
  d.proyectos[0].entregables.push({ id: 'e3', nombre: 'Reporte de campo', fecha: '2026-12-28', estado: 'pendiente', responsableIds: ['b'] });
  const [relevo] = pendientesDelRelevo(d, 'p', antes(), soloCampo());
  const final = pasarPendientes({ proyectoId: 'p', relevos: [{ ...relevo, items: relevo.items.filter((x) => x.id === 'e3') }] })(d);
  assert.deepEqual(final.proyectos[0].entregables[2].responsableIds, ['c']);
  assert.deepEqual(final.macros, d.macros);
});

const paso = { proyectoId: 'p', relevos: [{ de: 'b', a: 'c', items: [{ tipo: 'macro', id: 'm1' }] }] };

test('pasa la actividad con su esfuerzo y su entregable; quien la compartía sigue', () => {
  const d = pasarPendientes(paso)(base());
  assert.deepEqual(d.macros[0].responsableIds, ['c', 'a']);
  assert.equal(d.macros[0].responsableId, 'c');
  assert.deepEqual(d.macros[0].esfuerzoPorResponsable, { c: 8, a: 3 });
  const [e1, e2] = d.proyectos[0].entregables;
  assert.deepEqual([e1.responsableIds, e1.encargadoEntregaId, e2.responsableIds], [['c'], 'c', ['b']]);
  assert.deepEqual(d.macros[1].responsableIds, ['b']);
});

test('no toca lo que se cerró mientras se elegía', () => {
  const d = base();
  d.macros[0].estado = 'hecha';
  assert.equal(pasarPendientes(paso)(d), d);
});

test('deshacer después de otro cambio devuelve lo pasado y conserva el resto', () => {
  const inicial = base();
  const { aplicar, deshacer } = cambioDeshacible(pasarPendientes(paso), { siCambioDespues: devolverPendientes({ ...paso, previo: inicial }) });
  const guardado = aplicar(inicial);
  const luego = { ...guardado, macros: guardado.macros.map((m) => (m.id === 'm1' ? { ...m, nombre: 'Campo sur' } : m)) };
  const final = deshacer(luego);
  assert.equal(final.macros[0].nombre, 'Campo sur');
  assert.deepEqual(final.macros[0].responsableIds, ['b', 'a']);
  assert.deepEqual(final.macros[0].esfuerzoPorResponsable, { b: 8, a: 3 });
  assert.deepEqual(final.proyectos[0].entregables[0].responsableIds, ['b']);
  assert.equal(final.proyectos[0].entregables[0].encargadoEntregaId, 'b');
});

test('deshacer conserva el esfuerzo que se cambió después de pasar', () => {
  const inicial = base();
  const guardado = pasarPendientes(paso)(inicial);
  const con = (esfuerzo) => devolverPendientes({ ...paso, previo: inicial })({
    ...guardado, macros: guardado.macros.map((m) => (m.id === 'm1' ? { ...m, esfuerzoPorResponsable: esfuerzo } : m)),
  }).macros[0].esfuerzoPorResponsable;
  assert.deepEqual(con({ c: 8, a: 6 }), { a: 6, b: 8 });
  assert.deepEqual(con({ c: 4, a: 3 }), { a: 3, b: 4 });
});
