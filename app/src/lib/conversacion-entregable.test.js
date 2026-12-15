import test from 'node:test';
import assert from 'node:assert/strict';
import { borrarMensaje, comentarEntregable, mensajesDe, normalizarMensaje, resumenConversacion } from './conversacion-entregable.js';
import { aplicar } from './operaciones/index.js';
import { vistaEquipo } from './operaciones/consultas.js';

const base = () => ({
  proyectos: [{
    id: 'p-1', nombre: 'Estudio', estado: 'en_curso', etapas: [], insumos: [],
    entregables: [{ id: 'e-1', nombre: 'Informe', fecha: '2026-12-20', estado: 'en_revision', rondas: [{ n: 1, enviadoEn: '2026-12-10T15:00:00Z' }] }],
  }],
  responsables: [{ id: 'r-1', nombre: 'Ana', estado: 'activo' }, { id: 'r-2', nombre: 'Luis', estado: 'activo' }],
  ajustes: { miResponsableId: 'r-1' },
  macros: [], micros: [], bitacora: [],
});
const entregable = (d) => d.proyectos[0].entregables[0];

test('comentar deja el mensaje con autor, versión y fecha', () => {
  const d = comentarEntregable({ proyectoId: 'p-1', entregableId: 'e-1', texto: '  ¿Va con la tabla 3?  ', autorId: 'r-2', fecha: '2026-12-11T10:00:00Z', id: 'm-1' })(base());
  assert.deepEqual(mensajesDe(entregable(d)), [{ id: 'm-1', en: '2026-12-11T10:00:00Z', autorId: 'r-2', texto: '¿Va con la tabla 3?', ronda: 1 }]);
});

test('un mensaje vacío o a un entregable que no existe no cambia nada', () => {
  const d = base();
  assert.equal(comentarEntregable({ proyectoId: 'p-1', entregableId: 'e-1', texto: '   ' })(d), d);
  assert.equal(comentarEntregable({ proyectoId: 'p-1', entregableId: 'nada', texto: 'Hola' })(d), d);
});

test('borrar deja «Mensaje borrado» y respeta al autor si se pide', () => {
  let d = comentarEntregable({ proyectoId: 'p-1', entregableId: 'e-1', texto: 'Hola', autorId: 'r-2', id: 'm-1' })(base());
  assert.equal(borrarMensaje({ proyectoId: 'p-1', entregableId: 'e-1', mensajeId: 'm-1', autorId: 'r-1' })(d), d, 'otra persona no lo borra');
  d = borrarMensaje({ proyectoId: 'p-1', entregableId: 'e-1', mensajeId: 'm-1', fecha: '2026-12-12T00:00:00Z' })(d);
  const [m] = mensajesDe(entregable(d));
  assert.equal(m.texto, '');
  assert.equal(m.borradoEn, '2026-12-12T00:00:00Z');
  assert.equal(resumenConversacion(entregable(d)).total, 0);
});

test('normalizar descarta mensajes rotos y conserva campos desconocidos', () => {
  assert.equal(normalizarMensaje({ id: 'x', en: 'nada', texto: 'a' }), null);
  assert.equal(normalizarMensaje({ id: 'x', en: '2026-12-11T10:00:00Z', texto: '' }), null);
  assert.equal(normalizarMensaje({ id: 'x', en: '2026-12-11T10:00:00Z', texto: 'a', futuro: 1 }).futuro, 1);
});

test('la operación entregable.comentar firma con la persona del contexto', () => {
  const r = aplicar(base(), { op: 'entregable.comentar', args: { proyectoId: 'p-1', entregableId: 'e-1', texto: 'Listo para revisar' } },
    { canal: 'api', autorId: 'r-2', hoy: '2026-12-11', ahora: '2026-12-11T10:00:00Z' });
  assert.ok(r.datos, JSON.stringify(r.error));
  const [m] = mensajesDe(entregable(r.datos));
  assert.equal(m.autorId, 'r-2');
  assert.equal(m.texto, 'Listo para revisar');
});

test('el equipo lee la conversación en su vista', () => {
  const d = comentarEntregable({ proyectoId: 'p-1', entregableId: 'e-1', texto: 'Hola', autorId: 'r-1', id: 'm-1', fecha: '2026-12-11T10:00:00Z' })(base());
  const vista = vistaEquipo(d);
  const e = vista.proyectos[0].entregables[0];
  assert.equal(e.conversacion?.[0]?.texto, 'Hola');
});

test('una nota desde el visor queda con la versión que se mira', () => {
  const d0 = base();
  d0.proyectos[0].entregables[0].rondas.push({ n: 2, enviadoEn: '2026-12-12T15:00:00Z' });
  const d = comentarEntregable({ proyectoId: 'p-1', entregableId: 'e-1', texto: 'Corregir tabla 2 para el jueves', ronda: 1, fecha: '2026-12-13T10:00:00Z', id: 'm-9' })(d0);
  assert.equal(mensajesDe(entregable(d))[0].ronda, 1);
  // Una versión que no existe cae en la que corre.
  const otra = comentarEntregable({ proyectoId: 'p-1', entregableId: 'e-1', texto: 'x', ronda: 7, fecha: '2026-12-13T10:00:00Z', id: 'm-10' })(d0);
  assert.equal(mensajesDe(entregable(otra))[0].ronda, 2);
});
