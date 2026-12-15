import test from 'node:test';
import assert from 'node:assert/strict';
import { enviarVersion, envioRetirable, marcarAtendida, retirarEnvio } from './revision-equipo.js';
import { OPERACIONES_EQUIPO, permisoDelEquipo } from './operaciones/equipo.js';

const base = () => ({
  proyectos: [{ id: 'p1', nombre: 'P', estado: 'en_curso', entregables: [
    { id: 'e1', nombre: 'Instrumento', fecha: '2027-01-20', estado: 'pendiente', responsableIds: ['a'] },
    { id: 'e2', nombre: 'Informe', fecha: '2027-02-01', estado: 'en_curso', microId: 'm1' },
  ] }],
  macros: [], micros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Redactar', fecha: '2027-02-01', responsableIds: ['b'] }],
  responsables: [{ id: 'a', nombre: 'A' }, { id: 'b', nombre: 'B' }, { id: 'c', nombre: 'C', estado: 'retirado' }],
});
const e = (d, id) => d.proyectos[0].entregables.find((x) => x.id === id);

test('enviar y retirar devuelve el producto a como estaba', () => {
  const enviado = enviarVersion({ proyectoId: 'p1', entregableId: 'e1', personaId: 'a', fecha: '2026-12-15T10:00:00Z' })(base());
  assert.equal(e(enviado, 'e1').estado, 'en_revision');
  assert.equal(envioRetirable(e(enviado, 'e1'), 'a'), true);
  assert.equal(envioRetirable(e(enviado, 'e1'), 'b'), false);
  const retirado = retirarEnvio({ proyectoId: 'p1', entregableId: 'e1', personaId: 'a' })(enviado);
  assert.equal(e(retirado, 'e1').estado, 'pendiente');
  assert.equal(e(retirado, 'e1').rondas, undefined);
});

test('no se retira lo que ya empezó a revisarse', () => {
  const enviado = enviarVersion({ proyectoId: 'p1', entregableId: 'e1', personaId: 'a', fecha: '2026-12-15T10:00:00Z' })(base());
  const tomado = structuredClone(enviado);
  e(tomado, 'e1').rondas[0].revisionDesde = '2026-12-15T11:00:00Z';
  assert.equal(retirarEnvio({ proyectoId: 'p1', entregableId: 'e1', personaId: 'a' })(tomado), tomado);
});

test('marcar y desmarcar una observación atendida', () => {
  const d = base();
  e(d, 'e1').rondas = [{ enviadoEn: '2026-12-01T10:00:00Z', resultado: 'comentarios', observaciones: [{ id: 'o1', texto: 'x', estado: 'pendiente' }] }];
  const marcada = marcarAtendida({ proyectoId: 'p1', entregableId: 'e1', observacionId: 'o1', personaId: 'a', fecha: '2026-12-15T10:00:00Z' })(d);
  assert.equal(e(marcada, 'e1').rondas[0].observaciones[0].atendidaPor, 'a');
  const desmarcada = marcarAtendida({ proyectoId: 'p1', entregableId: 'e1', observacionId: 'o1', personaId: 'a', atendida: false, fecha: 'x' })(marcada);
  assert.equal(e(desmarcada, 'e1').rondas[0].observaciones[0].atendidaPor, undefined);
});

test('permisos: lo suyo (también por la actividad), comentar en todo, nada fuera de la lista', () => {
  const d = base();
  const pedido = (op, args) => ({ op, args: { proyectoId: 'p1', ...args } });
  assert.equal(permisoDelEquipo(d, 'a', pedido('equipo.enviar_version', { entregableId: 'e1' })), null);
  assert.match(permisoDelEquipo(d, 'a', pedido('equipo.enviar_version', { entregableId: 'e2' })), /a cargo/);
  assert.equal(permisoDelEquipo(d, 'b', pedido('equipo.enviar_version', { entregableId: 'e2' })), null, 'por la micro de la que sale');
  assert.equal(permisoDelEquipo(d, 'b', pedido('entregable.comentar', { entregableId: 'e1' })), null);
  assert.equal(permisoDelEquipo(d, 'b', pedido('campo.registrar_avance', {})), null);
  assert.match(permisoDelEquipo(d, 'c', pedido('entregable.comentar', { entregableId: 'e1' })), /activa/);
  assert.match(permisoDelEquipo(d, 'a', pedido('entregable.eliminar', { entregableId: 'e1' })), /no está/);
  assert.ok(!OPERACIONES_EQUIPO.some((op) => /eliminar|mover_fecha/.test(op)));
});
