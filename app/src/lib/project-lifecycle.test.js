import test from 'node:test';
import assert from 'node:assert/strict';
import {
  proyectoAprobado,
  ESTADOS_CICLO_PROYECTO,
  estadoCicloProyecto,
  proyectoFinalizado,
  proyectosOperativos,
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

test('la lista operativa oculta finalizados sin mutar la colección original', () => {
  const original = structuredClone(proyectos);
  assert.deepEqual(proyectosOperativos(proyectos).map((proyecto) => proyecto.id), ['p-inicio', 'p-plan', 'p-activo']);
  assert.deepEqual(proyectos, original);
  assert.deepEqual(proyectosOperativos(null), []);
});

test('un proyecto cuenta como aprobado con fecha de aprobación o si ya está en ejecución', () => {
  assert.equal(proyectoAprobado({ fechaAprobacion: '2026-08-12' }), true);
  assert.equal(proyectoAprobado({ fechaAprobacion: '' }), false);
  assert.equal(proyectoAprobado({ estado: 'iniciado' }), false);
  assert.equal(proyectoAprobado({ estado: 'planificacion' }), false);
  assert.equal(proyectoAprobado({ estado: 'ejecucion' }), true);
  assert.equal(proyectoAprobado({ estado: 'finalizado' }), true);
  assert.equal(proyectoAprobado({}), false);
  assert.equal(proyectoAprobado(null), false);
});
