import test from 'node:test';
import assert from 'node:assert/strict';
import { addLeccion, delLeccion, descartarLeccionDe, leccionDeActividad, leccionesPorEtapa, leccionesPorRegistrar, normalizarLeccion, updLeccion } from './lecciones.js';
import { ETAPAS_ESTUDIO, migrarDatos } from './domain.js';

const base = () => ({
  proyectos: [{ id: 'p1', nombre: 'Encuesta' }],
  responsables: [{ id: 'g', nombre: 'Gonzalo' }],
  lecciones: [],
});

test('normalizarLeccion exige proyecto, etapa del proceso, tipo y título', () => {
  const d = base();
  const valida = { proyectoId: 'p1', etapa: 'campo', tipo: 'mejorar', titulo: '  Cuotas tarde  ', fecha: '2026-09-01' };
  assert.equal(normalizarLeccion(d, valida).titulo, 'Cuotas tarde');
  assert.equal(normalizarLeccion(d, { ...valida, proyectoId: 'nada' }), null);
  assert.equal(normalizarLeccion(d, { ...valida, etapa: 'otra' }), null);
  assert.equal(normalizarLeccion(d, { ...valida, tipo: 'quizas' }), null);
  assert.equal(normalizarLeccion(d, { ...valida, titulo: '   ' }), null);
  assert.equal(normalizarLeccion(d, { ...valida, autorId: 'desconocido' }).autorId, null);
});

test('agregar, editar y quitar una lección', () => {
  let d = addLeccion({ proyectoId: 'p1', etapa: 'campo', tipo: 'repetir', titulo: 'Piloto de dos días', autorId: 'g' })(base());
  assert.equal(d.lecciones.length, 1);
  const id = d.lecciones[0].id;
  d = updLeccion(id, { tipo: 'mejorar', aprendizaje: 'Tres días' })(d);
  assert.equal(d.lecciones[0].tipo, 'mejorar');
  assert.equal(d.lecciones[0].aprendizaje, 'Tres días');
  assert.equal(updLeccion(id, { etapa: 'inventada' })(d), d, 'un cambio inválido no toca los datos');
  d = delLeccion(id)(d);
  assert.equal(d.lecciones.length, 0);
});

test('leccionesPorEtapa agrupa en el orden del proceso y cuenta por etapa', () => {
  const lecciones = [
    { id: 'a', proyectoId: 'p1', etapa: 'cierre', tipo: 'repetir', titulo: 'A', fecha: '2026-09-01' },
    { id: 'b', proyectoId: 'p1', etapa: 'campo', tipo: 'mejorar', titulo: 'B', fecha: '2026-08-01' },
    { id: 'c', proyectoId: 'p2', etapa: 'campo', tipo: 'repetir', titulo: 'C', fecha: '2026-09-10' },
  ];
  const todo = leccionesPorEtapa(lecciones);
  assert.deepEqual(todo.grupos.map((g) => g.etapa), ['campo', 'cierre']);
  assert.deepEqual(todo.grupos[0].lecciones.map((l) => l.id), ['c', 'b'], 'más recientes primero');
  assert.equal(todo.conteos.campo, 2);
  const soloMejorar = leccionesPorEtapa(lecciones, { tipo: 'mejorar' });
  assert.equal(soloMejorar.total, 1);
  const soloCierre = leccionesPorEtapa(lecciones, { etapa: 'cierre' });
  assert.deepEqual(soloCierre.grupos.map((g) => g.etapa), ['cierre']);
  assert.equal(soloCierre.conteos.campo, 2, 'los conteos no dependen del filtro de etapa');
});

test('migrarDatos conserva las lecciones y crea la lista si falta', () => {
  assert.deepEqual(migrarDatos({ version: 7 }).lecciones, []);
  const lista = [{ id: 'x' }];
  assert.deepEqual(migrarDatos({ version: 7, lecciones: lista }).lecciones, lista);
});

test('una actividad que terminó con varios cambios de fecha propone su lección', () => {
  const paso = (cuando, de, a, motivo) => ({ cuando: `${cuando}T15:00:00Z`, autorId: 'g', cambios: [{ campo: 'fin', de, a }], motivo });
  const termino = { cuando: '2026-12-20T15:00:00Z', autorId: 'g', cambios: [{ campo: 'estado', de: 'en_curso', a: 'hecha' }] };
  const macro = (id, historial, mas = {}) => ({ id, proyectoId: 'p1', nombre: 'Trabajo de campo', estado: 'hecha', historial: [...historial, termino], ...mas });
  const dos = [paso('2026-12-01', '2026-12-04', '2026-12-11', 'el cliente pidió esperar'), paso('2026-12-08', '2026-12-11', '2026-12-18', 'faltaron encuestadores')];
  const d = { ...base(), micros: [], macros: [macro('m1', dos), macro('m2', dos.slice(1)), macro('m3', dos, { estado: 'en_curso' })] };
  const hoy = '2026-12-23';
  const [propuesta, ...resto] = leccionesPorRegistrar(d, { hoy });
  assert.equal(propuesta.clave, 'macro:m1');
  assert.deepEqual(resto, []);
  const leccion = leccionDeActividad(propuesta);
  assert.equal(leccion.quepaso, 'Trabajo de campo: 2 cambios de fecha, del 4 dic al 18 dic. El cliente pidió esperar. Faltaron encuestadores.');
  assert.deepEqual(leccionesPorRegistrar(addLeccion({ ...leccion, etapa: 'campo' })(d), { hoy }), [], 'registrada, no se repite');
  assert.deepEqual(leccionesPorRegistrar(descartarLeccionDe(propuesta.clave)(d), { hoy }), [], 'descartada, no vuelve');
  assert.deepEqual(leccionesPorRegistrar(d, { hoy: '2027-03-01' }), [], 'después de un mes ya no se propone');
});

test('una lección le sirve a los estudios que llegan a su etapa, salvo donde no aplica', async () => {
  const { leccionesParaElProyecto, leccionNoAplica, proyectosDeLeccion } = await import('./lecciones.js');
  const [e0, e1, e2] = ETAPAS_ESTUDIO;
  const cambio = (hacia, fecha) => [{ id: 'x', desde: null, hacia, fecha }];
  const d = {
    proyectos: [
      { id: 'a', nombre: 'A', etapaEstudio: e2 },
      { id: 'b', nombre: 'B', etapaEstudio: e1, historialEtapasEstudio: cambio(e1, '2026-12-20') },
      { id: 'c', nombre: 'C', etapaEstudio: e0, historialEtapasEstudio: cambio(e0, '2026-11-01') },
      { id: 'd', nombre: 'D', etapaEstudio: e1, naturaleza: 'frente' },
    ],
    lecciones: ['1', '2', '3'].map((n) => ({ id: `l${n}`, proyectoId: 'a', etapa: n === '3' ? e2 : e1, tipo: 'mejorar', titulo: n, fecha: `2026-12-0${n}` })),
  };
  assert.deepEqual(proyectosDeLeccion(d, d.lecciones[0]).map((p) => p.id), ['b', 'c']);
  // Dos como máximo, primero las de la etapa que empieza y las más nuevas.
  assert.deepEqual(leccionesParaElProyecto(d, d.proyectos[1], '2026-12-25').map((l) => l.id), ['l2', 'l1']);
  // Pasados los días del cambio ya no salen en el proyecto.
  assert.deepEqual(leccionesParaElProyecto(d, d.proyectos[2], '2026-12-25'), []);
  const sin = leccionNoAplica('b', 'l2')(d);
  assert.deepEqual(leccionesParaElProyecto(sin, sin.proyectos[1], '2026-12-25').map((l) => l.id), ['l1', 'l3']);
});
