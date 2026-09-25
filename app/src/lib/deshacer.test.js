import test from 'node:test';
import assert from 'node:assert/strict';
import { cambioDeshacible } from './deshacer.js';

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
