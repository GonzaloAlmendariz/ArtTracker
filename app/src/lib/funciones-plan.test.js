import test from 'node:test';
import assert from 'node:assert/strict';
import { cambioDeshacible } from './deshacer.js';
import {
  devolverPendientes, esPasoDeCoordinacion, funcionDeActividad, funcionesNecesarias, pasarPendientes, agruparPendientes, pendientesDelRelevo, relevosDeFuncion, responsablePorFuncion,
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

test('hay relevo si alguien sale; sin reemplazo, queda por elegir a quién', () => {
  assert.deepEqual(relevosDeFuncion(antes(), soloCampo()), [{ de: 'b', a: 'c', funciones: ['campo'] }]);
  assert.deepEqual(relevosDeFuncion(antes(), [...antes(), persona('campo', 'c')]), []);
  assert.deepEqual(relevosDeFuncion(antes(), antes().slice(0, 1)), [{ de: 'b', a: null, funciones: ['ejecuta', 'campo'] }]);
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

const conPasos = (nombres, mas = {}) => {
  const d = base();
  d.micros = nombres.map((nombre, i) => ({ id: `x${i}`, proyectoId: 'p', macroId: 'm1', nombre, fecha: '2026-12-22', dias: 1, estado: 'pendiente', responsableIds: ['b'], responsableId: 'b', ...mas }));
  return d;
};
const coordina = (hay, nombre) => esPasoDeCoordinacion(conPasos(hay), { nombre, macroId: 'm1' });

test('revisar y enviar son de coordinación solo si otro paso hace lo que se revisa', () => {
  assert.ok(coordina(['Borrador del plan'], 'Revisión del plan'));
  assert.ok(coordina(['Limpieza de la base'], 'Envío de la base al cliente'));
  assert.ok(coordina(['Borrador del informe'], 'Comentarios de la contraparte'));
  assert.ok(coordina(['Borrador'], 'Revisión del trabajo de campo'), 'lo que se hace lo dice la actividad');
  assert.ok(!coordina(['Búsqueda de fuentes'], 'Revisión de literatura'));
  assert.ok(!coordina(['Diseño de la encuesta'], 'Envío de la encuesta a los docentes'));
  assert.ok(!coordina(['Limpieza de la base'], 'Validación de la base'));
  assert.ok(!coordina(['Informe'], 'Levantamiento de observaciones del informe'));
  assert.ok(!coordina([], 'Revisión del plan'));
  assert.ok(!esPasoDeCoordinacion(conPasos(['Borrador del plan']), { nombre: 'Revisión del plan' }), 'una macro no es un paso');
});

test('una revisión se propone a quien coordina; los demás pasos, a la persona de su actividad', () => {
  const d = conPasos(['Borrador del plan de campo']);
  const quien = (nombre) => responsablePorFuncion(d, 'p', nombre, { macroId: 'm1' });
  assert.deepEqual([quien('Revisión del plan de campo').persona.id, quien('Revisión del plan de campo').funcion], ['a', 'coordina']);
  assert.deepEqual([quien('Informe de cierre').persona.id, quien('Informe de cierre').funcion], ['b', null]);
});

test('las tablas son de procesamiento y levantar observaciones no es campo', () => {
  assert.equal(funcionDeActividad('Tablas de resultados'), 'procesamiento');
  assert.equal(funcionDeActividad('Levantamiento de observaciones'), null);
  assert.equal(funcionDeActividad('Levantamiento de las observaciones del cliente'), null);
  assert.equal(funcionDeActividad('Levantamiento de información'), 'campo');
});

test('al cambiar de coordinador, sus revisiones y envíos vienen marcados', () => {
  const d = conPasos(['Borrador de la base', 'Revisión de la base', 'Envío de la base al cliente'], { responsableIds: ['a'], responsableId: 'a' });
  const eran = [persona('coordina', 'a'), persona('campo', 'a')];
  const [relevo] = pendientesDelRelevo(d, 'p', eran, [persona('coordina', 'c'), persona('campo', 'a')]);
  const marcado = Object.fromEntries(relevo.items.map((x) => [x.id, x.marcado]));
  assert.deepEqual([marcado.x0, marcado.x1, marcado.x2], [false, true, true]);
});

test('al quitar a alguien sin reemplazo se ofrecen los pendientes de esa función', () => {
  const d = base();
  const [salida, ...mas] = pendientesDelRelevo(d, 'p', antes(), [persona('coordina', 'a'), persona('ejecuta', 'b')]);
  assert.equal(mas.length, 0);
  assert.deepEqual([salida.de, salida.a, salida.items.map((x) => x.id)], ['b', null, ['m1']]);
  assert.equal(pasarPendientes({ proyectoId: 'p', relevos: [salida] })(d), d, 'sin elegir a nadie, nada cambia de manos');
});

test('un proyecto necesita Coordina, Ejecuta y lo que pide su plan; el trabajo interno, nada', () => {
  const d = base();
  assert.deepEqual(funcionesNecesarias(d, d.proyectos[0]), ['coordina', 'ejecuta', 'campo']);
  d.macros.forEach((m) => { m.estado = 'hecha'; });
  assert.deepEqual(funcionesNecesarias(d, d.proyectos[0]), ['coordina', 'ejecuta']);
  assert.deepEqual(funcionesNecesarias(d, { ...d.proyectos[0], naturaleza: 'frente' }), []);
});

test('una fila por actividad con sus pasos y una por entrega que se repite', () => {
  const x = (tipo, id, mas = {}) => ({ clave: `${tipo}:${id}`, tipo, id, nombre: id, ...mas });
  const grupos = agruparPendientes({ macros: [{ id: 'M', nombre: 'Campo' }, { id: 'N', nombre: 'Otra' }] }, [
    x('macro', 'M', { fecha: '2027-01-22' }), x('micro', 'm1', { macroId: 'M', fecha: '2027-01-05' }), x('micro', 'm2', { macroId: 'M', fecha: '2027-01-08' }),
    x('micro', 'n1', { macroId: 'N', fecha: '2027-01-02' }),
    x('entregable', 'e1', { serie: 's', fecha: '2027-01-01' }), x('entregable', 'e2', { serie: 's', fecha: '2027-01-09' }),
  ]);
  assert.deepEqual(grupos.map((g) => [g.nombre, g.pasos, g.entregas, g.items.length, g.fecha]), [
    ['n1', 1, 0, 1, '2027-01-02'], ['e1', 0, 2, 2, '2027-01-09'], ['Campo', 2, 0, 3, '2027-01-22'],
  ]);
});
