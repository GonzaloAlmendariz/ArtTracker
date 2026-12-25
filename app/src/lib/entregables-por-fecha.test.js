import test from 'node:test';
import assert from 'node:assert/strict';
import { entregablesPorFecha, loTieneCoordinacion } from './entregables-por-fecha.js';
import { fechaAcordada, motivoDelCambio } from './fecha-acordada.js';
import { elegirAbierta, siguienteAbierta } from './una-abierta.js';
import { updSub } from './mutators.js';

const HOY = '2026-08-12';
const e = (id, fecha, extra = {}) => ({ id, nombre: id, fecha, estado: 'pendiente', ...extra });

test('por fecha: primero lo que pide algo ahora y al final lo entregado', () => {
  const lista = [
    e('lejano', '2026-09-30'), e('entregado', '2026-08-01', { estado: 'entregado' }), e('vencido', '2026-08-10'), e('pronto', '2026-08-14'),
    e('revision', '2026-09-20', { estado: 'en_revision', rondas: [{ n: 1, enviadoEn: '2026-08-11T15:00:00.000Z' }] }), e('sin-fecha', '2026-08-13', { porDefinir: true }),
  ];
  const secciones = entregablesPorFecha(lista, HOY);
  assert.deepEqual(secciones.map((s) => s.titulo), ['Ahora', 'Después', 'Entregado']);
  assert.deepEqual(new Set(secciones[0].grupos[0].entregables.map((x) => x.id)), new Set(['vencido', 'pronto', 'revision']));
  assert.deepEqual(secciones[1].grupos[0].entregables.map((x) => x.id), ['lejano', 'sin-fecha']);
  assert.equal(loTieneCoordinacion(lista[4]), true);
  assert.equal(loTieneCoordinacion(lista[0]), false);
});

test('lo acordado con el cliente no cambia al mover el trabajo, y dice cuánto quedó después', () => {
  const datos = { macros: [], micros: [], bitacora: [], responsables: [], proyectos: [{ id: 'p', estado: 'activo', entregables: [e('a', '2026-08-20', { clase: 'cliente', fechaComprometida: '2026-08-20' })] }] };
  const movido = updSub('p', 'entregables', 'a', { fecha: '2026-08-24' }, { motivo: 'El cliente pidió otra revisión' })(datos);
  const a = movido.proyectos[0].entregables[0];
  assert.deepEqual(fechaAcordada(a), { fecha: '2026-08-20', dias: 4 });
  assert.equal(motivoDelCambio(movido, a), 'El cliente pidió otra revisión');
  assert.equal(updSub('p', 'entregables', 'a', { fechaComprometida: '2026-08-24' })(movido).proyectos[0].entregables[0].fechaComprometida, '2026-08-24');
  assert.equal(fechaAcordada({ ...a, clase: 'interno' }), null);
});

test('Por revisar abre una a la vez y sigue con la próxima por revisar', () => {
  const lista = [{ id: 'a', grupo: 'esperando' }, { id: 'b', grupo: 'revisando' }, { id: 'c', grupo: 'por_enviar' }, { id: 'd', grupo: 'corrigiendo' }];
  assert.equal(elegirAbierta(lista, null), 'a');
  assert.equal(elegirAbierta(lista, 'd'), 'd');
  assert.equal(elegirAbierta(lista, ''), '');
  assert.equal(elegirAbierta(lista, 'ya-no-esta'), 'a');
  assert.equal(elegirAbierta([lista[3]], null), '');
  assert.deepEqual([siguienteAbierta(lista, 'a'), siguienteAbierta(lista, 'b'), siguienteAbierta([lista[0], lista[2]], 'a')], ['b', 'a', 'a']);
});
