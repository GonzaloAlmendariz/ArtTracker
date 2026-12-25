import test from 'node:test';
import assert from 'node:assert/strict';
import { alAnotarFalta, alMarcarPunto } from './verificar-observaciones.js';
import { observacionesDeRonda, porVerificar } from './ciclo-a-la-vista.js';
import { alAnotarLoQueFalta, conBorradorDeDevolucion, devolucionConPendientes } from './devolucion.js';
import { marcarAtendida } from './revision-equipo.js';
import { aplicar } from './operaciones/index.js';

const ids = { proyectoId: 'p', entregableId: 'e' };
const datos = () => ({
  responsables: [{ id: 'r', nombre: 'Persona A' }], macros: [], micros: [], bitacora: [],
  proyectos: [{ id: 'p', nombre: 'Estudio', estado: 'activo', entregables: [{ id: 'e', nombre: 'Base', fecha: '2026-08-20', estado: 'en_curso', responsableIds: ['r'], rondas: [
    { n: 1, enviadoEn: '2026-08-10T15:00:00.000Z', enviadoPor: 'r', resultado: 'comentarios', cerradaEn: '2026-08-11T15:00:00.000Z', plazoCorreccion: '2026-08-13', comentarios: '',
      observaciones: [{ id: 'o1', texto: 'Uno', estado: 'pendiente' }, { id: 'o2', texto: 'Dos', detalle: 'En la hoja 2', estado: 'pendiente' }, { id: 'o3', texto: 'Tres', estado: 'pendiente' }] },
  ] }] }],
});
const ronda = (d) => d.proyectos[0].entregables[0].rondas[0];
const leer = (d) => observacionesDeRonda(ronda(d));
const responder = (observacionId, extra = {}) => marcarAtendida({ ...ids, observacionId, ronda: 1, personaId: 'r', fecha: '2026-08-12T15:00:00.000Z', ...extra });

test('primero va lo que el equipo no marcó, y no salta al verificarlo', () => {
  let d = responder('o1', { respuesta: 'Está en la hoja 3' })(datos());
  const { puntos } = leer(d);
  assert.deepEqual(porVerificar(puntos).map((p) => p.texto), ['Dos', 'Tres', 'Uno']);
  assert.equal(puntos[0].respuesta, 'Está en la hoja 3');
  d = alMarcarPunto(ids, 1, puntos[1])(d);
  assert.deepEqual(porVerificar(leer(d).puntos).map((p) => p.texto), ['Dos', 'Tres', 'Uno']);
  // Si no marcó ninguna, se queda el orden en que se escribieron.
  assert.deepEqual(porVerificar(leer(datos()).puntos).map((p) => p.texto), ['Uno', 'Dos', 'Tres']);
});

test('la respuesta se cambia sin mover cuándo se marcó, y se va al desmarcar', () => {
  const d = responder('o1', { respuesta: 'Uno' })(datos());
  const o = ronda(responder('o1', { respuesta: 'Otra', fecha: '2026-08-13T15:00:00.000Z' })(d)).observaciones[0];
  assert.deepEqual([o.respuesta, o.atendidaEn], ['Otra', '2026-08-12T15:00:00.000Z']);
  assert.equal('respuesta' in ronda(responder('o1', { atendida: false })(d)).observaciones[0], false);
});

test('resuelta en parte: sigue pendiente y pasa a la ronda siguiente con lo que falta', () => {
  const d = alAnotarFalta(ids, 1, leer(datos()).puntos[1], 'El cuadro del sur')(datos());
  const observado = leer(d);
  assert.deepEqual([observado.puntos[1].resuelta, observado.puntos[1].falta], [false, 'El cuadro del sur']);
  const devolucion = devolucionConPendientes(observado);
  assert.equal(devolucion.observaciones[1].detalle, 'En la hoja 2\nFalta: El cuadro del sur');
  // Al darla por resuelta, lo que faltaba deja de leerse.
  assert.equal(leer(alMarcarPunto(ids, 1, observado.puntos[1])(d)).puntos[1].falta, '');
  // Con la devolución ya empezada, entra en ella; lo corregido a mano queda.
  const abierta = devolucionConPendientes(leer(datos()));
  assert.equal(alAnotarLoQueFalta(abierta, leer(datos()).puntos[1], 'Falta el sur').observaciones[1].detalle, 'En la hoja 2\nFalta el sur');
  assert.equal(conBorradorDeDevolucion(abierta, observado).observaciones[1].detalle, 'En la hoja 2\nFalta: El cuadro del sur');
});

test('coordinación verifica por la operación del catálogo', () => {
  const op = { op: 'entregable.verificar_observacion', args: { ...ids, observacionId: 'o1', ronda: 1, estado: 'pendiente', falta: 'Una parte' } };
  const r = aplicar(datos(), op, { canal: 'interfaz' });
  assert.ok(r.ok, r.error);
  assert.equal(ronda(r.datos).observaciones[0].falta, 'Una parte');
});
