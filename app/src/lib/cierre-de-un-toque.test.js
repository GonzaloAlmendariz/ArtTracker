import test from 'node:test';
import assert from 'node:assert/strict';
import { cierreDeUnToque, momentoDelDia } from './cierre-de-un-toque.js';

const hoy = '2026-08-12';
const micro = (extra = {}) => ({ id: 'm1', macroId: 'a', proyectoId: 'p', nombre: 'M', fecha: '2026-08-13', dias: 1, estado: 'pendiente', responsableId: 'r1', ...extra });
const datos = (m, entregables = []) => ({
  responsables: [{ id: 'r1', nombre: 'Uno' }, { id: 'r2', nombre: 'Dos', estado: 'retirado' }],
  macros: [], micros: [m], proyectos: [{ id: 'p', entregables }],
});
const modo = (m, kind = 'micro', entregables) => cierreDeUnToque(datos(m, entregables), m, kind, hoy).modo;

test('a tiempo se cierra de un toque; vencida pregunta el día', () => {
  assert.deepEqual(cierreDeUnToque(datos(micro()), micro(), 'micro', hoy), { modo: 'directo', ids: ['r1'], previsto: '2026-08-13' });
  assert.equal(modo(micro({ fecha: hoy })), 'directo');
  const vencida = cierreDeUnToque(datos(micro({ fecha: '2026-08-10' })), micro({ fecha: '2026-08-10' }), 'micro', hoy);
  assert.deepEqual([vencida.modo, vencida.previsto], ['que-dia', '2026-08-10']);
});

test('abre la ventana si falta un dato', () => {
  assert.equal(modo(micro({ responsableId: null })), 'ventana');
  assert.equal(modo(micro({ responsableId: 'r2' })), 'ventana');
  assert.equal(modo(micro({ estado: 'hecha' })), 'ventana');
  assert.equal(modo(micro(), 'macro'), 'ventana');
  assert.equal(modo(micro(), 'micro', [{ id: 'e', microId: 'm1', nombre: 'E', estado: 'pendiente' }]), 'ventana');
});

test('un día anterior se guarda como ese día en Lima y en UTC', () => {
  assert.equal(momentoDelDia('2026-08-10', hoy), '2026-08-10T17:00:00.000Z');
  assert.notEqual(momentoDelDia(hoy, hoy), `${hoy}T17:00:00.000Z`);
});
