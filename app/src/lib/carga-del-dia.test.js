import test from 'node:test';
import assert from 'node:assert/strict';
import { avisoDeCarga, entregasDelDia, textoDeCarga } from './carga-del-dia.js';

const micro = (id, fechaFin, extra = {}) => ({ id, sourceKind: 'micro', fechaFin, estado: 'pendiente', responsableIds: ['a'], ...extra });
const esHabil = (iso) => ![0, 6].includes(new Date(`${iso}T00:00:00Z`).getUTCDay());
const ctx = { hoy: '2026-12-01', esHabil };
const viernes = '2026-12-04';

test('avisa desde dos entregas y propone el día hábil más cercano', () => {
  const aviso = avisoDeCarga([micro('1', viernes), micro('2', viernes)], { responsableIds: ['a'], fecha: viernes }, ctx);
  assert.deepEqual(aviso, { personas: [{ id: 'a', entregas: 2 }], otroDia: '2026-12-03' });
  assert.deepEqual(textoDeCarga(aviso, [{ id: 'a', nombre: 'Ana' }]), ['Ana ya tiene 2 entregas ese día']);
});

test('lo hecho, las macros sin entregable y lo que se mueve no cuentan', () => {
  const eventos = [micro('1', viernes), micro('2', viernes, { estado: 'hecha' }), micro('3', viernes, { sourceKind: 'macro' }), micro('4', viernes)];
  assert.equal(entregasDelDia(eventos, 'a', viernes, '4'), 1);
  assert.equal(avisoDeCarga(eventos, { responsableIds: ['a'], fecha: viernes, salvo: '4' }, ctx), null);
});

test('un día pasado no avisa', () => {
  const ayer = '2026-11-30';
  assert.equal(avisoDeCarga([micro('1', ayer), micro('2', ayer)], { responsableIds: ['a'], fecha: ayer }, ctx), null);
});
