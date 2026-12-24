import test from 'node:test';
import assert from 'node:assert/strict';
import { cambioDeshacible, revertirCambio } from './deshacer.js';

test('cambioDeshacible: quita lo creado, recupera lo modificado y respeta lo posterior', () => {
  const nota = { id: 'b-1', texto: 'antes' };
  const d0 = { bitacora: [nota], macros: [], micros: [] };
  const cambio = cambioDeshacible((d) => ({
    ...d,
    bitacora: [{ ...nota, texto: 'arrastrado' }, { id: 'b-2', texto: 'nueva' }],
    macros: [{ id: 'm-1', nombre: 'Creada' }],
  }));
  const d1 = cambio.aplicar(d0);
  assert.equal(cambio.aplicar(d0), d1, 'dos llamadas con el mismo estado dan el mismo resultado');
  // Algo posterior al cambio no se toca.
  const d2 = { ...d1, macros: [...d1.macros, { id: 'm-2', nombre: 'Después' }] };
  const final = cambio.deshacer(d2);
  assert.deepEqual(final.bitacora, [nota]);
  assert.deepEqual(final.macros.map((m) => m.id), ['m-2']);
});

test('cambioDeshacible: una nota editada después del cambio no se revierte', () => {
  const cambio = cambioDeshacible((d) => ({ ...d, bitacora: [...d.bitacora, { id: 'b-9', texto: 'x' }] }));
  const d1 = cambio.aplicar({ bitacora: [{ id: 'b-1', texto: 'a' }], macros: [], micros: [] });
  const editado = { ...d1, bitacora: [{ id: 'b-1', texto: 'editada' }, d1.bitacora[1]] };
  assert.deepEqual(cambio.deshacer(editado).bitacora, [{ id: 'b-1', texto: 'editada' }]);
});

test('cambioDeshacible: sin cambios posteriores vuelve al estado exacto, orden incluido', () => {
  const d0 = { bitacora: [], macros: [{ id: 'a' }, { id: 'b' }], micros: [] };
  const cambio = cambioDeshacible((d) => ({ ...d, macros: [d.macros[1], d.macros[0]] }));
  const d1 = cambio.aplicar(d0);
  assert.equal(cambio.deshacer(d1), d0);
  // Con un cambio posterior se usa la vía indicada.
  const otro = { ...d1, micros: [{ id: 'x' }] };
  const inverso = cambioDeshacible((d) => ({ ...d, macros: [...d.macros].reverse() }), {
    siCambioDespues: (d) => ({ ...d, macros: [...d.macros].reverse() }),
  });
  const e1 = inverso.aplicar(d0);
  assert.deepEqual(inverso.deshacer({ ...e1, micros: otro.micros }).macros.map((m) => m.id), ['a', 'b']);
});

test('cambioDeshacible con colecciones: revierte el proyecto cambiado sin pisar a los demás', () => {
  const base = { proyectos: [{ id: 'p1', etapa: 'campo' }, { id: 'p2', etapa: 'inicio' }] };
  const cambio = cambioDeshacible((d) => ({ ...d, proyectos: d.proyectos.map((p) => (p.id === 'p1' ? { ...p, etapa: 'cierre' } : p)) }), { colecciones: ['proyectos'] });
  const despues = cambio.aplicar(base);
  const otro = { ...despues, proyectos: despues.proyectos.map((p) => (p.id === 'p2' ? { ...p, etapa: 'campo' } : p)) };
  const vuelta = cambio.deshacer(otro);
  assert.deepEqual(vuelta.proyectos.map((p) => p.etapa), ['campo', 'campo']);
});

test('cambioDeshacible: lo eliminado vuelve aunque después haya llegado otra nota', () => {
  const base = { bitacora: [{ id: 'b-1' }, { id: 'b-2' }, { id: 'b-3' }] };
  const cambio = cambioDeshacible((d) => ({ ...d, bitacora: d.bitacora.filter((n) => n.id !== 'b-2') }), { colecciones: ['bitacora'] });
  const despues = cambio.aplicar(base);
  const otra = { ...despues, bitacora: [...despues.bitacora, { id: 'b-4' }] };
  assert.deepEqual(cambio.deshacer(otra).bitacora.map((n) => n.id), ['b-1', 'b-2', 'b-3', 'b-4']);
});

test('cambioDeshacible: deshace aunque los datos hayan vuelto del servidor en objetos nuevos', () => {
  const base = {
    proyectos: [{ id: 'p1', entregables: [{ id: 'e1', fecha: '2026-12-22' }, { id: 'e2', estado: 'pendiente' }] }],
    macros: [{ id: 'm1', inicio: '2026-12-21', estado: 'pendiente' }], micros: [], bitacora: [],
  };
  const cambio = cambioDeshacible((d) => ({
    ...d,
    macros: [{ ...d.macros[0], inicio: '2026-12-28', historial: [{ campo: 'inicio' }] }],
    proyectos: [{ ...d.proyectos[0], entregables: [{ id: 'e1', fecha: '2026-12-29' }, d.proyectos[0].entregables[1]] }],
  }), { colecciones: ['macros', 'proyectos'] });
  const delServidor = JSON.parse(JSON.stringify(cambio.aplicar(base)));
  assert.deepEqual(cambio.deshacer(delServidor), base);
  // Otra persona cambió algo distinto del mismo proyecto y de la misma actividad: se conserva.
  delServidor.proyectos[0].entregables[1].estado = 'enviado';
  delServidor.macros[0].estado = 'en_curso';
  const vuelta = cambio.deshacer(delServidor);
  assert.deepEqual(vuelta.proyectos[0].entregables, [{ id: 'e1', fecha: '2026-12-22' }, { id: 'e2', estado: 'enviado' }]);
  assert.deepEqual(vuelta.macros, [{ id: 'm1', inicio: '2026-12-21', estado: 'en_curso' }]);
  // Y si volvió a mover la misma fecha, manda la suya.
  delServidor.macros[0].inicio = '2027-01-04';
  assert.equal(cambio.deshacer(delServidor).macros[0].inicio, '2027-01-04');
});

test('deshacer una semana distinta no toca la que otra persona guardó después', () => {
  const semana = (responsableId, horas) => ({ responsableId, semana: '2026-12-21', horas });
  const antes = { disponibilidades: [semana('ana', 40)] };
  const despues = { disponibilidades: [semana('ana', 20)] };
  const actual = { disponibilidades: [semana('ana', 20), semana('luis', 10)] };
  assert.deepEqual(revertirCambio(actual, antes, despues, ['disponibilidades']), { disponibilidades: [semana('ana', 40), semana('luis', 10)] });
  assert.deepEqual(revertirCambio(actual, { disponibilidades: [] }, despues, ['disponibilidades']), { disponibilidades: [semana('luis', 10)] });
});
