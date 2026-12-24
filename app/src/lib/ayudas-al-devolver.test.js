import test from 'node:test';
import assert from 'node:assert/strict';
import { agregarObservaciones, crearTerminar, pasarADetalle, plazoAlDevolver, puntosSinMarcar } from './ayudas-al-devolver.js';
import { devolucionVacia } from './devolucion.js';
import { vistaEquipo } from './operaciones/consultas.js';
import { comentarEntregable, mensajesDe, preguntasDe } from './conversacion-entregable.js';

const lima = (iso) => Date.parse(`${iso}:00-05:00`);

test('de día el plazo propuesto es hoy; de noche, el día en que sale el correo', () => {
  assert.deepEqual(plazoAlDevolver({}, { ahora: lima('2027-01-13T10:00') }), { plazo: '2027-01-13', cuando: null });
  const noche = plazoAlDevolver({}, { ahora: lima('2027-01-13T19:00') });
  assert.equal(noche.plazo, '2027-01-14');
  assert.match(noche.cuando, /^mañana a las 8:00/);
  // De madrugada el día de trabajo sigue siendo el anterior: el correo sale a las 8.
  assert.equal(plazoAlDevolver({}, { ahora: lima('2027-01-14T02:00') }).plazo, '2027-01-14');
  assert.equal(plazoAlDevolver({}, { ahora: lima('2027-01-14T02:00'), conCorreo: false }).plazo, '2027-01-14');
  // Viernes de noche: el lunes. La víspera de un feriado nacional: el día después.
  assert.equal(plazoAlDevolver({}, { ahora: lima('2027-01-15T20:00') }).plazo, '2027-01-18');
  assert.equal(plazoAlDevolver({}, { ahora: lima('2026-12-24T19:00') }).plazo, '2026-12-28');
  // Sin correo no hay nada que esperar.
  assert.deepEqual(plazoAlDevolver({}, { ahora: lima('2027-01-13T19:00'), conCorreo: false }), { plazo: '2027-01-13', cuando: null });
});

test('los puntos sin marcar de la pauta se agregan una sola vez', () => {
  const faltan = puntosSinMarcar({ pauta: [{ texto: 'Ortografía', ok: true }, { texto: 'Fuente y base', ok: false }] });
  assert.deepEqual(faltan, ['Fuente y base']);
  const una = agregarObservaciones(devolucionVacia(), faltan);
  assert.deepEqual(una.observaciones, [{ texto: 'Fuente y base', detalle: '' }]);
  assert.equal(agregarObservaciones(una, faltan), una);
});

test('una observación pasa a detalle de la anterior sin perder lo suyo', () => {
  const o = [{ texto: 'Uno', detalle: 'a' }, { texto: 'Dos', detalle: 'b' }, { texto: 'Tres', detalle: '' }];
  assert.deepEqual(pasarADetalle(o, 1), [{ texto: 'Uno', detalle: 'a\n- Dos\nb' }, o[2]]);
  assert.equal(pasarADetalle(o, 0), null);
  assert.equal(pasarADetalle([{ texto: 'Uno', detalle: 'x'.repeat(3999) }, o[1]], 1), null);
});

test('Tab termina el nombre empezado de una actividad, un archivo o una persona', () => {
  const data = { macros: [{ proyectoId: 'p', nombre: 'Plan de supervisión' }, { proyectoId: 'otro', nombre: 'Codificación' }], micros: [], responsables: [{ id: 'c', nombre: 'Carla' }] };
  const terminar = crearTerminar(data, { id: 'p' }, { adjuntos: [{ nombre: 'tablas_finales.xlsx' }] }, '2027-01-13');
  assert.equal(terminar('Falta la fecha en el plan de su'), 'pervisión');
  assert.equal(terminar('Revisar tablas_f'), 'inales.xlsx');
  assert.equal(terminar('Falta la codi'), '');
  assert.equal(terminar(''), '');
});

test('una pregunta sobre una observación queda en la conversación y junto a ella', () => {
  const d = { proyectos: [{ id: 'p', entregables: [{ id: 'e', rondas: [{ n: 1, enviadoEn: '2027-01-10T10:00:00Z', resultado: 'comentarios', observaciones: [{ id: 'o1', texto: 'Uno' }] }] }] }] };
  const base = { proyectoId: 'p', entregableId: 'e', autorId: 'c', fecha: '2027-01-11T10:00:00Z' };
  const e = comentarEntregable({ ...base, texto: '¿Va aparte?', observacionId: 'o1' })(d).proyectos[0].entregables[0];
  assert.equal(mensajesDe(e).length, 1);
  assert.equal(preguntasDe(e, ['o1'])[0].texto, '¿Va aparte?');
  // El equipo la recibe unida a su observación.
  const visto = vistaEquipo({ responsables: [{ id: 'c', nombre: 'Carla' }], macros: [], micros: [], proyectos: [{ id: 'p', nombre: 'P', entregables: [{ ...e, nombre: 'E', responsableIds: ['c'] }] }] }, { personaId: 'c' });
  assert.equal(visto.proyectos[0].entregables[0].conversacion[0].observacionId, 'o1');
  // Una observación que no existe no se guarda como referencia.
  const suelta = comentarEntregable({ ...base, texto: 'Hola', observacionId: 'nada' })(d).proyectos[0].entregables[0];
  assert.equal(mensajesDe(suelta)[0].observacionId, undefined);
});
