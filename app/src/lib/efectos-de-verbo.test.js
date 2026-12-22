import test from 'node:test';
import assert from 'node:assert/strict';
import { efectoAlCumplir, efectosAlRegistrar } from './efectos-de-verbo.js';
import { compromisosDeEntrada } from './compromisos.js';

const base = () => ({
  proyectos: [{ id: 'p-1', estado: 'ejecucion', etapas: [], entregables: [{ id: 'd-1', nombre: 'Informe', estado: 'pendiente', fecha: '2026-10-10' }] }],
  macros: [{ id: 'ma-1', proyectoId: 'p-1', nombre: 'Campo', estado: 'pendiente', inicio: '2026-09-28', fin: '2026-10-20', responsableIds: ['r-1'] }],
  micros: [],
  responsables: [{ id: 'r-1', nombre: 'Ana', estado: 'activo' }, { id: 'r-2', nombre: 'Beto', estado: 'activo' }],
  bitacora: [],
});

test('al registrar: elaborar pasa lo citado a En curso, revisar pone el entregable En revisión y coordinar deja a la persona a cargo', () => {
  const data = base();
  const fila = (efecto, citas, personas = ['r-2']) => ({ id: 'p-1:0', proyectoId: 'p-1', accion: { efecto }, citas, personas });
  const [iniciar] = efectosAlRegistrar(fila('iniciar', [{ clase: 'macro', valor: 'ma-1' }]), data);
  assert.equal(iniciar.aplicar(data).macros[0].estado, 'en_curso');
  const [revisar] = efectosAlRegistrar(fila('revisar', [{ clase: 'entregable', valor: 'd-1' }]), data);
  assert.equal(revisar.aplicar(data).proyectos[0].entregables[0].estado, 'en_revision');
  const [coordinar] = efectosAlRegistrar(fila('coordinar', [{ clase: 'macro', valor: 'ma-1' }]), data);
  assert.equal(coordinar.texto, 'Dejar a Beto a cargo de "Campo"');
  assert.deepEqual(coordinar.aplicar(data).macros[0].responsableIds, ['r-2']);
  assert.deepEqual(efectosAlRegistrar(fila('hacer', [{ clase: 'macro', valor: 'ma-1' }]), data), []);
});

test('al cumplir: finalizar propone cerrar lo citado, enviar deja la espera y evaluar pide la decisión', () => {
  const data = base();
  data.bitacora = [{ id: 'e-1', proyectoId: 'p-1', fecha: '2026-09-29', tipo: 'reunion', autorId: 'r-1', texto: [
    '- [x] @[Ana](persona:r-1) @[Finalizar](accion:finalizar) el campo @[Campo](macro:ma-1)',
    '- [x] @[Ana](persona:r-1) @[Enviar](accion:enviar) la base al cliente',
    '- [x] @[Ana](persona:r-1) @[Evaluar](accion:evaluar) el riesgo de choque',
    '- [x] @[Ana](persona:r-1) @[Finalizar](accion:finalizar) el @[Informe](entregable:d-1)',
  ].join('\n') }];
  const [cerrar, enviar, evaluar, entregar] = compromisosDeEntrada(data.bitacora[0]);
  const hecho = efectoAlCumplir(cerrar, data, { hoy: '2026-09-29', ahora: '2026-09-29T18:00:00.000Z' });
  assert.equal(hecho.etiqueta, 'Marcar "Campo" como hecha');
  assert.equal(hecho.aplicar(data).macros[0].estado, 'hecha');
  const espera = efectoAlCumplir(enviar, data, { hoy: '2026-09-29' });
  const conEspera = espera.aplicar(data).bitacora[0].texto.split('\n');
  assert.equal(conEspera.length, 5);
  assert.ok(conEspera[4].startsWith('- [ ] Respuesta a: '));
  assert.ok(conEspera[4].endsWith('(estado:esperando@2026-09-29)'));
  assert.equal(efectoAlCumplir(evaluar, data, { hoy: '2026-09-29' }).tipo, 'decision');
  assert.equal(efectoAlCumplir(entregar, data, { hoy: '2026-09-29' }).aplicar(data).proyectos[0].entregables[0].estado, 'entregado');
});

test('cumplir dos veces un "enviar" no duplica la espera', () => {
  const data = base();
  data.bitacora = [{ id: 'e-1', proyectoId: 'p-1', fecha: '2026-09-29', tipo: 'reunion', autorId: 'r-1', texto: '- [x] @[Ana](persona:r-1) @[Enviar](accion:enviar) la base' }];
  const [compromiso] = compromisosDeEntrada(data.bitacora[0]);
  const efecto = efectoAlCumplir(compromiso, data, { hoy: '2026-09-29' });
  const una = efecto.aplicar(data);
  const dos = efecto.aplicar(una);
  assert.equal(dos.bitacora[0].texto.split('\n').length, 2);
});
