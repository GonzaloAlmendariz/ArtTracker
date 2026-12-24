import test from 'node:test';
import assert from 'node:assert/strict';
import { cambioDeshacible } from './deshacer.js';
import { candidatosDeFuncion, cambiarFunciones, tableroFunciones } from './funciones-equipo.js';

const base = () => ({
  responsables: [
    { id: 'a', nombre: 'Ana', rol: 'analista', estado: 'activo' },
    { id: 'b', nombre: 'Beto', rol: 'practicante', estado: 'activo' },
    { id: 'c', nombre: 'Caro', rol: 'practicante', estado: 'activo' },
  ],
  proyectos: [
    { id: 'p1', codigo: 'P-1', nombre: 'Uno', estado: 'ejecucion', responsableIds: ['a', 'b', 'c'],
      asignaciones: [{ responsabilidad: 'coordina', responsableId: 'a' }, { responsabilidad: 'ejecuta', responsableId: 'b' }, { responsabilidad: 'procesamiento', recurso: 'Hoja' }] },
    { id: 'p2', codigo: 'P-2', nombre: 'Dos', estado: 'ejecucion', responsableIds: ['b'], asignaciones: [] },
    { id: 'f', codigo: 'F-1', nombre: 'Interno', naturaleza: 'frente', estado: 'ejecucion', responsableIds: ['a'], asignaciones: [] },
  ],
  macros: [], micros: [], bitacora: [],
});

test('el tablero solo lleva las columnas en uso, y el trabajo interno no pide coordinador', () => {
  const t = tableroFunciones(base());
  assert.deepEqual(t.funciones, ['coordina', 'ejecuta', 'procesamiento']);
  assert.deepEqual(t.filas.map((f) => f.proyecto.id), ['p1', 'p2']);
  assert.equal(t.sinCoordinador, 1);
  assert.deepEqual(t.personas.map((x) => [x.persona.id, x.proyectos]), [['a', 1], ['b', 1], ['c', 0]]);
});

test('quien figura sin función sale solo donde nadie tiene una', () => {
  const [uno, dos] = tableroFunciones(base()).filas;
  assert.deepEqual(uno.participan, [], 'Caro ya no tiene función en Uno');
  assert.deepEqual(dos.participan.map((p) => p.id), ['b']);
});

test('primero se ofrece a quien ya trabaja en el proyecto', () => {
  const data = { ...base(), macros: [{ id: 'm', proyectoId: 'p2', responsableId: 'c', estado: 'pendiente' }] };
  assert.deepEqual(candidatosDeFuncion(data, 'p2', ['a']).map((p) => p.id), ['c', 'b']);
});

test('para una función sale primero quien ya la tiene en otro proyecto', () => {
  const data = { ...base(), macros: [{ id: 'm', proyectoId: 'p2', responsableId: 'c', estado: 'pendiente' }] };
  assert.deepEqual(candidatosDeFuncion(data, 'p2', [], 'coordina').map((p) => p.id), ['a', 'c', 'b']);
});

test('guardar no pisa lo que otra persona cambió con el editor abierto', () => {
  const inicial = base();
  const antes = inicial.proyectos[0].asignaciones;
  const guardar = cambiarFunciones({
    proyectoId: 'p1', fecha: '2026-12-23', antes,
    despues: [antes[0], { responsabilidad: 'ejecuta', responsableId: 'c' }, antes[2]],
  });
  const otro = cambiarFunciones({ proyectoId: 'p1', fecha: '2026-12-23', antes, despues: [...antes, { responsabilidad: 'campo', responsableId: 'a' }] });
  const final = guardar(otro(inicial)).proyectos[0].asignaciones.map((x) => `${x.responsabilidad}:${x.responsableId ?? x.recurso}`);
  assert.deepEqual(final.sort(), ['campo:a', 'coordina:a', 'ejecuta:c', 'procesamiento:Hoja']);
});

test('sin cambios no se guarda nada', () => {
  const d = base();
  const antes = d.proyectos[0].asignaciones;
  assert.equal(cambiarFunciones({ proyectoId: 'p1', fecha: '2026-12-23', antes, despues: [...antes] })(d), d);
});

test('deshacer quita la función aunque el proyecto haya cambiado de nombre después', () => {
  const inicial = base();
  const antes = inicial.proyectos[0].asignaciones;
  const despues = [...antes, { responsabilidad: 'campo', responsableId: 'c' }];
  const cambio = (a, b) => cambiarFunciones({ proyectoId: 'p1', fecha: '2026-12-23', antes: a, despues: b });
  const { aplicar, deshacer } = cambioDeshacible(cambio(antes, despues), { siCambioDespues: cambio(despues, antes) });
  const guardado = aplicar(inicial);
  const renombrado = { ...guardado, proyectos: guardado.proyectos.map((p) => (p.id === 'p1' ? { ...p, nombre: 'Otro' } : p)) };
  const final = deshacer(renombrado);
  assert.equal(final.proyectos[0].nombre, 'Otro');
  assert.equal(final.proyectos[0].asignaciones.some((x) => x.responsabilidad === 'campo'), false);
  assert.match(final.historialSistema.at(-1).texto, /Retirada: Campo, Caro/);
});
