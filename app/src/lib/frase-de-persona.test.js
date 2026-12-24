import test from 'node:test';
import assert from 'node:assert/strict';
import { leerEnProyecto, proyectosDeFrase, vistaDeFrase } from './frase-de-persona.js';
import { docDe } from './notas-plan/cambio-del-cronograma.js';
import { deIso } from './notas-plan/dias.js';
import { crearTaller } from './notas-plan/nota.js';

const dia = '2026-08-10'; // lunes
const hoy = deIso(dia);
const persona = (id, nombre) => ({ id, nombre, rol: 'practicante', estado: 'activo' });
const macro = (id, proyectoId, nombre, responsableIds) => ({ id, proyectoId, nombre, estado: 'pendiente', inicio: '2026-08-10', fin: '2026-08-21', responsableIds, responsableId: responsableIds[0] ?? null });
const proyecto = (id, nombre) => ({ id, nombre, estado: 'activo', deadline: '2026-12-01', etapas: [], entregables: [], asignaciones: [] });
const data = {
  proyectos: [proyecto('p', 'Hábitos digitales'), proyecto('q', 'Clima laboral'), proyecto('r', 'Programa social')],
  responsables: [persona('b', 'Bruno'), persona('h', 'Hugo'), persona('c', 'Carla')],
  macros: [
    macro('p1', 'p', 'Diseño de instrumento', ['b']), macro('p2', 'p', 'Trabajo de campo', ['b']),
    macro('q1', 'q', 'Trabajo de campo', ['b']), macro('q2', 'q', 'Plan de análisis', ['c']),
    macro('r1', 'r', 'Revisión de instrumentos', ['c']),
  ],
  micros: [], eventos: [], bitacora: [], disponibilidades: [], ajustes: { feriados: [] },
};
const taller = crearTaller(data, { hoy });
const donde = (texto, personaId = 'b') => proyectosDeFrase({ data, taller, doc: docDe(texto), personaId, hoy });
const leer = (texto, pid) => leerEnProyecto({ data, taller, doc: docDe(texto), pid, hoy });

test('el proyecto sale de la actividad que se nombra', () => {
  assert.deepEqual(donde('Hugo toma el diseño de instrumento'), ['p']);
  assert.deepEqual(donde('El diseño de instrumento pasa a Hugo'), ['p']);
  assert.deepEqual(donde('Hugo toma el diseño de instrumento', 'h'), ['p'], 'también desde la ficha de quien lo recibe');
  assert.deepEqual(donde('Bruno toma el plan de análisis'), ['q'], 'lo que hoy tiene otra persona');
});

test('si puede ser de dos proyectos, se pregunta', () => {
  assert.deepEqual(donde('Hugo toma el trabajo de campo'), ['p', 'q']);
  const enP = { ...data, macros: [...data.macros, macro('p3', 'p', 'Informe', ['h'])] };
  assert.deepEqual(proyectosDeFrase({ data: enP, taller: crearTaller(enP, { hoy }), doc: docDe('Hugo toma el trabajo de campo'), personaId: 'h', hoy }).sort(), ['p', 'q'],
    'estar ya en uno de los dos no decide cuál');
});

test('lo terminado no cuenta', () => {
  const conHecha = { ...data, macros: data.macros.map((m) => (m.id === 'q1' ? { ...m, estado: 'hecha' } : m)) };
  const doc = docDe('Hugo toma el trabajo de campo');
  assert.deepEqual(proyectosDeFrase({ data: conHecha, taller: crearTaller(conHecha, { hoy }), doc, personaId: 'b', hoy }), ['p']);
});

test('si dice el proyecto, no se pregunta', () => {
  assert.deepEqual(donde('En Clima laboral, Hugo toma el trabajo de campo'), ['q']);
});

test('sin una actividad no hay proyecto', () => {
  assert.deepEqual(donde(''), []);
  assert.deepEqual(donde('Conversar con Hugo'), []);
});

test('mientras se escribe, la barra se ve en manos de quien la toma', () => {
  const leida = leer('Hugo toma el diseño de instrumento', 'p');
  assert.deepEqual(leida.dudas, []);
  const { datos, previa } = vistaDeFrase(data, leida, 'b');
  assert.equal(datos, data);
  assert.deepEqual([previa.persona.id, previa.actividad.id, previa.actividad.proyecto.id, previa.actividad.fin], ['h', 'p1', 'p', '2026-08-21']);
  const enHugo = vistaDeFrase(data, leida, 'h');
  assert.equal(enHugo.previa, null);
  assert.deepEqual(enHugo.datos.macros.find((m) => m.id === 'p1').responsableIds, ['h']);
});

test('un cambio de fecha mueve sus barras', () => {
  const { datos, previa } = vistaDeFrase(data, leer('El diseño de instrumento pasa al 28 de agosto', 'p'), 'b');
  assert.equal(previa, null);
  assert.equal(datos.macros.find((m) => m.id === 'p1').fin, '2026-08-28');
});

test('lo que se guarda es una nota de su proyecto con el cambio', () => {
  const { pedidos } = leer('Hugo toma el diseño de instrumento', 'p');
  assert.deepEqual(pedidos.map((p) => p.op), ['nota.registrar', 'actividad.asignar', 'nota.anotar_plan']);
  assert.equal(pedidos[0].args.proyectoId, 'p');
});
