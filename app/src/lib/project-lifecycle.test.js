import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ESTADOS_CICLO_PROYECTO,
  estadoCicloProyecto,
  proyectoFinalizado,
  proyectosVisiblesEnRail,
} from './project-lifecycle.js';

const proyectos = [
  { id: 'p-inicio', estado: 'iniciado' },
  { id: 'p-plan', estado: 'planificacion' },
  { id: 'p-activo', estado: 'ejecucion' },
  { id: 'p-finalizado', estado: 'finalizado' },
];

test('expone los cuatro estados del ciclo con el vocabulario de producto', () => {
  assert.deepEqual(
    ESTADOS_CICLO_PROYECTO.map(({ id, label }) => ({ id, label })),
    [
      { id: 'iniciado', label: 'Iniciado' },
      { id: 'planificacion', label: 'Planificación' },
      { id: 'ejecucion', label: 'Ejecución' },
      { id: 'finalizado', label: 'Finalizado' },
    ],
  );
  assert.equal(estadoCicloProyecto('desconocido').id, 'iniciado');
});

test('identifica un proyecto finalizado con el valor persistido existente', () => {
  assert.equal(proyectoFinalizado(proyectos.at(-1)), true);
  assert.equal(proyectoFinalizado(proyectos[0]), false);
  assert.equal(proyectoFinalizado(null), false);
});

test('oculta finalizados del rail operativo sin mutar la colección original', () => {
  const original = structuredClone(proyectos);
  const visibles = proyectosVisiblesEnRail(proyectos);

  assert.deepEqual(visibles.map((proyecto) => proyecto.id), ['p-inicio', 'p-plan', 'p-activo']);
  assert.deepEqual(proyectos, original);
});

test('Datos y alcance puede incluir finalizados para reabrirlos', () => {
  assert.deepEqual(
    proyectosVisiblesEnRail(proyectos, { incluirFinalizados: true }),
    proyectos,
  );
  assert.deepEqual(proyectosVisiblesEnRail(null), []);
});

test('el rail operativo incluye los tres estados no finalizados', () => {
  assert.deepEqual(
    proyectosVisiblesEnRail(proyectos, { soloActivos: true }).map((proyecto) => proyecto.id),
    ['p-inicio', 'p-plan', 'p-activo'],
  );
});
