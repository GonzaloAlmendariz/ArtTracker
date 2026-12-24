import test from 'node:test';
import assert from 'node:assert/strict';
import * as mut from './mutators.js';
import { enviarVersion, retirarEnvio } from './revision-equipo.js';
import { devolverYAlargar, textoDeDevolucion } from './ronda-con-plazo.js';
import { bandejaRevision } from './revision.js';
import { puntualidadDeRonda, textoPuntualidad } from './recorrido-entregable.js';
import { rangoMicro } from './domain.js';

const PID = 'p1';
const ids = { proyectoId: PID, entregableId: 'e1' };
const micro = (id, nombre, fecha, quien, extra = {}) => ({
  id, proyectoId: PID, macroId: 'M', nombre, fecha, dias: 1, estado: 'pendiente', responsableId: quien[0], responsableIds: quien, ...extra,
});
// Un producto con su borrador, revisión y envío en cadena, y un avance suelto
// en la misma macro. Sin marcar para quién es: uno marcado como interno termina con el visto bueno.
const base = ({ clase = null } = {}) => ({
  responsables: [{ id: 'prac', nombre: 'Practicante', estado: 'activo' }, { id: 'coord', nombre: 'Coordinación', estado: 'activo' }],
  proyectos: [{
    id: PID, nombre: 'Uno', estado: 'ejecucion', etapas: [], insumos: [],
    entregables: [{ id: 'e1', nombre: 'Base', fecha: '2026-12-22', estado: 'en_curso', clase, microId: 'env', responsableIds: ['prac'] }],
  }],
  macros: [{ id: 'M', proyectoId: PID, nombre: 'Primer entregable', inicio: '2026-12-18', fin: '2026-12-22', estado: 'pendiente' }],
  micros: [
    micro('bor', 'Borrador de la base', '2026-12-21', ['prac']),
    micro('rev', 'Revisión de la base', '2026-12-22', ['coord'], { predecesoraClave: 'micro:bor' }),
    micro('env', 'Envío de la base', '2026-12-22', ['coord'], { predecesoraClave: 'micro:rev' }),
    micro('ava', 'Avance: índice', '2026-12-18', ['prac', 'coord']),
  ],
  feriados: [],
});
const enviar = (dia, hora = '15') => enviarVersion({ ...ids, personaId: 'prac', fecha: `2026-12-${dia}T${hora}:00:00.000Z` });
const empezar = (dia) => mut.empezarRevision({ ...ids, fecha: `2026-12-${dia}T16:00:00.000Z` });
const devolver = (dia, plazo) => devolverYAlargar({ ...ids, observaciones: ['Falta una variable'], plazo, fecha: `2026-12-${dia}T17:00:00.000Z` });
const aprobar = mut.darVistoBueno({ ...ids, fecha: '2026-12-22T20:00:00.000Z' });
const correr = (d, ...pasos) => pasos.reduce((x, paso) => paso(x), d);
const plan = (d) => d.micros.filter((mi) => mi.id !== 'ava').map((mi) => `${mi.nombre}: ${mi.estado}`);
const estado = (d, id) => d.micros.find((mi) => mi.id === id).estado;
const producto = (d) => d.proyectos[0].entregables[0];

test('enviar cierra solo el borrador de su cadena; un avance suelto de la macro no se toca', () => {
  const d = enviar('21')(base());
  assert.equal(estado(d, 'bor'), 'hecha');
  assert.equal(estado(d, 'rev'), 'pendiente');
  assert.equal(estado(d, 'ava'), 'pendiente');
});

test('retirar el envío devuelve el borrador a como estaba', () => {
  const d0 = mut.updMicro('bor', { estado: 'en_curso' })(base());
  const d = correr(d0, enviar('21'), retirarEnvio({ ...ids, personaId: 'prac' }));
  assert.equal(estado(d, 'bor'), 'en_curso');
  assert.equal(producto(d).estado, 'en_curso');
  assert.equal(producto(d).rondas, undefined);
});

test('visto bueno sin haber tocado «Empezar revisión» también cierra la revisión y abre el envío', () => {
  const d = correr(base(), enviar('21'), aprobar);
  assert.deepEqual(plan(d), ['Borrador de la base: hecha', 'Revisión de la base: hecha', 'Envío de la base: en_curso']);
  // El producto aprobado sigue a la vista hasta entregarlo.
  assert.equal(bandejaRevision(d, '2026-12-22').por_enviar.length, 1);
});

test('marcar entregado cierra el envío y reabrirlo lo deja en curso', () => {
  const entregado = correr(base(), enviar('21'), aprobar, mut.updSub(PID, 'entregables', 'e1', { estado: 'entregado' }));
  assert.equal(estado(entregado, 'env'), 'hecha');
  assert.equal(estado(entregado, 'ava'), 'pendiente');
  assert.equal(bandejaRevision(entregado, '2026-12-22').por_enviar.length, 0);
  assert.equal(estado(mut.updSub(PID, 'entregables', 'e1', { estado: 'aprobado' })(entregado), 'env'), 'en_curso');
});

test('devolver agrega la subsanación y la revisión 2, y el resto del camino las sigue', () => {
  let d = correr(base(), enviar('21'), empezar('21'), devolver('21', '2026-12-22'));
  assert.deepEqual(plan(d), [
    'Borrador de la base: hecha', 'Revisión de la base: hecha',
    'Subsanación de la base: en_curso', 'Revisión 2 de la base: pendiente', 'Envío de la base: pendiente',
  ]);
  const [, , sub, rev2, env] = d.micros;
  assert.deepEqual(sub.responsableIds, ['prac']);
  assert.deepEqual(rev2.responsableIds, ['coord']);
  assert.deepEqual(rangoMicro(sub), { inicio: '2026-12-21', fin: '2026-12-22' });
  // El envío es el 22: la revisión 2 no se corre al 23.
  assert.equal(rev2.fecha, '2026-12-22');
  assert.equal(env.fecha, '2026-12-22');
  assert.deepEqual([rev2.predecesoraClave, env.predecesoraClave], [`micro:${sub.id}`, `micro:${rev2.id}`]);

  d = enviar('22', '14')(d);
  assert.equal(estado(d, sub.id), 'hecha');
  // Retirar la versión corregida reabre la subsanación, no el borrador.
  const retirada = retirarEnvio({ ...ids, personaId: 'prac' })(d);
  assert.deepEqual([estado(retirada, 'bor'), estado(retirada, sub.id)], ['hecha', 'en_curso']);

  d = correr(d, empezar('22'));
  assert.equal(estado(d, rev2.id), 'en_curso');
  // Una segunda devolución numera lo que agrega.
  const otra = devolver('22', '2026-12-28')(d);
  assert.deepEqual(plan(otra).slice(3), [
    'Revisión 2 de la base: hecha', 'Subsanación 2 de la base: en_curso', 'Revisión 3 de la base: pendiente', 'Envío de la base: pendiente',
  ]);
  assert.equal(otra.micros.find((mi) => mi.id === 'env').fecha, '2026-12-28');
  assert.equal(otra.macros[0].fin, '2026-12-28');
  assert.equal(estado(aprobar(d), 'env'), 'en_curso');
});

test('una entrega al cliente conserva su fecha aunque la vuelta la pase', () => {
  const d = correr(base({ clase: 'cliente' }), enviar('21'), devolver('21', '2026-12-28'));
  assert.equal(d.micros.find((mi) => mi.id === 'env').fecha, '2026-12-22');
  assert.equal(d.macros[0].fin, '2026-12-22');
  assert.ok(plan(d).includes('Subsanación de la base: en_curso'));
});

test('una subsanación larga termina el día del plazo, no pasa del máximo de una micro ni empieza en feriado', () => {
  const d = correr(base(), enviar('21'), devolver('21', '2026-12-30'));
  const sub = d.micros.find((mi) => mi.nombre.startsWith('Subsanación'));
  assert.deepEqual([sub.fecha, sub.dias], ['2026-12-28', 3]); // el cuarto día sería el 25
  assert.equal(rangoMicro(sub).fin, '2026-12-30');
});

test('sin cadena en el plan, las micros van por fecha y la vuelta entra igual', () => {
  const sinCadena = base();
  sinCadena.micros = sinCadena.micros.filter((mi) => mi.id !== 'ava').map(({ predecesoraClave: _p, ...mi }) => mi);
  let d = correr(sinCadena, enviar('21'), empezar('21'), devolver('21', '2026-12-23'), enviar('23'), empezar('23'));
  assert.deepEqual(plan(d), [
    'Borrador de la base: hecha', 'Revisión de la base: hecha',
    'Subsanación de la base: hecha', 'Revisión 2 de la base: en_curso', 'Envío de la base: pendiente',
  ]);
  d = correr(d, aprobar);
  assert.equal(estado(d, 'env'), 'en_curso');
});

test('si el producto cuelga de su borrador, la vuelta entra y el borrador no se mueve', () => {
  const d0 = base();
  d0.proyectos[0].entregables[0].microId = 'bor';
  const d = correr(d0, enviar('21'), empezar('21'), devolver('21', '2026-12-23'));
  assert.equal(d.micros.find((mi) => mi.id === 'bor').fecha, '2026-12-21');
  assert.equal(estado(d, 'rev'), 'hecha');
  assert.ok(plan(d).includes('Subsanación de la base: en_curso'));
  // La revisión 2 va el día hábil siguiente al plazo y su macro la contiene.
  assert.equal(d.macros[0].fin, '2026-12-24');
});

test('antes de devolver se dice qué se agrega y qué se mueve', () => {
  const d = correr(base(), enviar('21'), empezar('21'));
  assert.equal(textoDeDevolucion(d, PID, 'e1', '2026-12-22', '2026-12-21'),
    'Se agregan al plan "Subsanación de la base", hasta el 22 dic, y "Revisión 2 de la base", el 22 dic');
  assert.match(textoDeDevolucion(d, PID, 'e1', '2026-12-28', '2026-12-21'), /\. La micro "Envío de la base" pasa a terminar el 28 dic/);
});

test('pasar a aprobado con una versión en revisión le da el visto bueno a esa versión', () => {
  const d = correr(base(), enviar('21'), mut.pasarEntregableA({ ...ids, estado: 'aprobado' }));
  assert.equal(producto(d).rondas.at(-1).resultado, 'visto_bueno');
  const recibido = mut.pasarEntregableA({ ...ids, estado: 'en_revision' })(base());
  assert.equal(producto(recibido).rondas.length, 1);
});

test('con visto bueno al equipo no le queda nada: enviar al cliente es de coordinación', () => {
  // Borrador, revisión, versión final (del equipo) y envío (de coordinación).
  const conFinal = base();
  conFinal.micros.push(micro('fin', 'Versión final de la base', '2026-12-22', ['prac'], { predecesoraClave: 'micro:rev' }));
  conFinal.micros = conFinal.micros.map((mi) => (mi.id === 'env' ? { ...mi, predecesoraClave: 'micro:fin' } : mi));
  const a = correr(conFinal, enviar('21'), aprobar);
  assert.deepEqual(['rev', 'fin', 'env'].map((id) => estado(a, id)), ['hecha', 'hecha', 'en_curso']);

  // El producto cuelga de «Entrega final», que es del equipo.
  const delEquipo = base();
  delEquipo.micros = delEquipo.micros.map((mi) => (mi.id === 'env' ? { ...mi, nombre: 'Entrega final de la base', responsableId: 'prac', responsableIds: ['prac'] } : mi));
  const b = correr(delEquipo, enviar('21'), empezar('21'), aprobar);
  assert.equal(estado(b, 'env'), 'hecha');
  assert.equal(producto(b).estado, 'aprobado');
  assert.equal(bandejaRevision(b, '2026-12-22').por_enviar.length, 1);
  // Devuelto y corregido, igual.
  const c = correr(delEquipo, enviar('21'), devolver('21', '2026-12-22'), enviar('22'), aprobar);
  assert.ok(plan(c).every((linea) => linea.endsWith('hecha')), plan(c).join('; '));
});

test('lo que va entre la revisión y el envío pasa a después de la revisión 2 aunque el envío no se mueva', () => {
  const conFinal = (clase) => {
    const d = base({ clase });
    d.macros[0].fin = '2026-12-30';
    d.proyectos[0].entregables[0].fecha = '2026-12-30';
    d.micros = d.micros.map((mi) => (mi.id === 'env' ? { ...mi, fecha: '2026-12-30', predecesoraClave: 'micro:fin' } : mi));
    d.micros.push(micro('fin', 'Versión final de la base', '2026-12-23', ['prac'], { predecesoraClave: 'micro:rev' }));
    return correr(d, enviar('21'), empezar('22'));
  };
  const fecha = (d, id) => d.micros.find((mi) => mi.id === id).fecha;
  for (const clase of ['interno', 'cliente']) {
    const d = devolver('22', '2026-12-28')(conFinal(clase));
    assert.equal(d.micros.find((mi) => mi.nombre.startsWith('Revisión 2')).fecha, '2026-12-29');
    assert.equal(fecha(d, 'fin'), '2026-12-29');
    assert.equal(fecha(d, 'env'), '2026-12-30');
  }
  assert.match(textoDeDevolucion(conFinal('interno'), PID, 'e1', '2026-12-28', '2026-12-22'),
    /\. La micro "Versión final de la base" pasa a terminar el 29 dic$/);
  // Con un plazo que no la alcanza, no se mueve.
  assert.equal(fecha(devolver('22', '2026-12-22')(conFinal('interno')), 'fin'), '2026-12-23');
  // Si el envío también se alarga, termina el mismo día que él.
  const larga = devolver('22', '2026-12-31')(conFinal('interno'));
  assert.deepEqual([fecha(larga, 'fin'), fecha(larga, 'env')], ['2026-12-31', '2026-12-31']);
});

// Dueño, 21 dic: se lo mandan hoy, lo revisa mañana y ese mismo día se
// subsana, porque ese día se envía.
test('devuelto el día del envío, el plazo es ese mismo día y todo el camino cabe en él', () => {
  const d = correr(base(), enviar('21'), empezar('22'), devolver('22', null));
  assert.equal(producto(d).rondas[0].plazoCorreccion, '2026-12-22');
  const [, , sub, rev2, env] = d.micros;
  assert.deepEqual([rangoMicro(sub), rev2.fecha, env.fecha], [{ inicio: '2026-12-22', fin: '2026-12-22' }, '2026-12-22', '2026-12-22']);
  assert.equal(producto(d).fecha, '2026-12-22');
});

test('con el envío al día siguiente, se subsana hoy y entregarlo de noche es a tiempo', () => {
  const d0 = base();
  d0.micros = d0.micros.map((mi) => (mi.id === 'env' ? { ...mi, fecha: '2026-12-23' } : mi));
  d0.macros[0].fin = '2026-12-23';
  d0.proyectos[0].entregables[0].fecha = '2026-12-23';
  let d = correr(d0, enviar('21'), empezar('22'), devolver('22', null));
  assert.equal(producto(d).rondas[0].plazoCorreccion, '2026-12-22');
  assert.equal(d.micros.find((mi) => mi.id === 'env').fecha, '2026-12-23');
  // 9:30 p. m. del 22 en Lima ya es el 23 en UTC: sigue siendo a tiempo.
  d = enviarVersion({ ...ids, personaId: 'prac', fecha: '2026-12-23T02:30:00.000Z' })(d);
  assert.equal(textoPuntualidad(puntualidadDeRonda(producto(d), 1)), 'A tiempo');
  // De madrugada es la misma noche; a las 6:30 a. m. ya es otro día.
  const conHora = (fecha) => {
    const x = structuredClone(d);
    producto(x).rondas[1].enviadoEn = fecha;
    return textoPuntualidad(puntualidadDeRonda(producto(x), 1));
  };
  assert.equal(conHora('2026-12-23T08:00:00.000Z'), 'A tiempo');
  assert.equal(conHora('2026-12-23T11:30:00.000Z'), '1 día tarde');
});

test('si la corrección pasa de una entrega al cliente, se avisa antes de devolver', () => {
  const d = correr(base({ clase: 'cliente' }), enviar('21'), empezar('22'));
  assert.match(textoDeDevolucion(d, PID, 'e1', '2026-12-23', '2026-12-22'), /\. La entrega al cliente sigue siendo el 22 dic, antes de esa fecha$/);
  assert.doesNotMatch(textoDeDevolucion(d, PID, 'e1', '2026-12-22', '2026-12-22'), /al cliente/);
});
