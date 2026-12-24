import test from 'node:test';
import assert from 'node:assert/strict';
import { actividadCoincideCronograma, colapsadasParaNivel, proyectosCronogramaVisibles } from './gantt-model.js';

const proyectos = [
  { id: 'p-3', nombre: 'Plan futuro', estado: 'planificado', deadline: '2026-08-01', etapas: [{ id: 'e-3' }] },
  { id: 'p-2', nombre: 'Activo posterior', estado: 'activo', deadline: '2026-07-30', etapas: [{ id: 'e-2' }] },
  { id: 'p-1', nombre: 'Activo prioritario', estado: 'activo', deadline: '2026-07-20', etapas: [{ id: 'e-1a' }, { id: 'e-1b' }] },
  { id: 'p-4', nombre: 'Cerrado', estado: 'cerrado', deadline: '2026-07-10', etapas: [] },
];

test('la lectura por defecto muestra todos los proyectos operativos por estado y deadline', () => {
  assert.deepEqual(
    proyectosCronogramaVisibles(proyectos).map((proyecto) => proyecto.id),
    ['p-1', 'p-2', 'p-3']
  );
});

test('la compatibilidad permite enfocar únicamente ejecución cuando se solicita', () => {
  assert.deepEqual(
    proyectosCronogramaVisibles(proyectos, { incluirPlanificados: false }).map((proyecto) => proyecto.id),
    ['p-1', 'p-2']
  );
});

test('el enfoque individual conserva únicamente el proyecto seleccionado', () => {
  assert.deepEqual(
    proyectosCronogramaVisibles(proyectos, { alcance: 'proyecto', proyectoId: 'p-3' }).map((proyecto) => proyecto.id),
    ['p-3']
  );
  assert.deepEqual(
    proyectosCronogramaVisibles(proyectos, { alcance: 'proyecto', proyectoId: 'p-4' }),
    [],
  );
});

test('los niveles permiten comparar proyectos y profundizar hasta macros y micros', () => {
  assert.deepEqual([...colapsadasParaNivel(proyectos.slice(1, 3))], ['e:p-2:e-2', 'e:p-1:e-1a', 'e:p-1:e-1b']);
  assert.deepEqual([...colapsadasParaNivel(proyectos.slice(1, 3), 'resumen')], ['p:p-2', 'p:p-1']);
  assert.deepEqual([...colapsadasParaNivel(proyectos.slice(1, 3), 'etapas')], ['e:p-2:e-2', 'e:p-1:e-1a', 'e:p-1:e-1b']);
  assert.deepEqual([...colapsadasParaNivel(proyectos.slice(1, 3), 'detalle')], []);
});

test('la lente operativa combina responsable y vencimiento sin incluir tareas cerradas', () => {
  const filtros = { responsableId: 'r-1', soloFueraDeFecha: true, hoy: '2026-07-18' };
  assert.equal(actividadCoincideCronograma({ responsableId: 'r-1', estado: 'en_curso', finReal: '2026-07-17' }, filtros), true);
  assert.equal(actividadCoincideCronograma({ responsableId: 'r-2', estado: 'en_curso', finReal: '2026-07-17' }, filtros), false);
  assert.equal(actividadCoincideCronograma({ responsableId: 'r-1', estado: 'hecha', finReal: '2026-07-17' }, filtros), false);
  assert.equal(actividadCoincideCronograma({ responsableId: 'r-1', estado: 'pendiente', finReal: '2026-07-18' }, filtros), false);
});

test('«Solo aprobados» deja fuera los proyectos sin fecha de aprobación', () => {
  // p-1 sigue en planificación y sin fecha: no está aprobado (en ejecución lo estaría).
  const conAprobacion = proyectos.map((proyecto) => (proyecto.id === 'p-2'
    ? { ...proyecto, fechaAprobacion: '2026-06-01' }
    : { ...proyecto, estado: 'planificacion' }));
  assert.deepEqual(
    proyectosCronogramaVisibles(conAprobacion, { soloAprobados: true }).map((proyecto) => proyecto.id),
    ['p-2']
  );
});

test('filtrar por persona encuentra también a quien va segunda en la actividad', () => {
  const compartida = { responsableId: 'r-1', responsableIds: ['r-1', 'r-2'], estado: 'pendiente', finReal: '2026-07-20' };
  assert.equal(actividadCoincideCronograma(compartida, { responsableId: 'r-2' }), true);
  assert.equal(actividadCoincideCronograma(compartida, { responsableId: 'r-3' }), false);
});
