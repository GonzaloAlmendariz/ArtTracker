import test from 'node:test';
import assert from 'node:assert/strict';
import { loQueToca, siguientePorRevisar } from './lo-que-toca.js';

const HOY = '2027-01-11';
const datos = {
  proyectos: [], macros: [], micros: [], ajustes: { miResponsableId: 'yo' },
  responsables: [{ id: 'ana', nombre: 'Ana' }, { id: 'yo', nombre: 'Yo' }],
};
const e = (extra = {}) => ({ id: 'e1', nombre: 'Informe', fecha: '2027-01-20', estado: 'pendiente', clase: 'interno', anticipacionDias: 1, responsableIds: ['ana'], ...extra });
const toca = (extra) => loQueToca({ ...datos, proyectos: [{ id: 'p1', entregables: [e(extra)] }] }, { id: 'p1' }, e(extra), HOY);

test('antes de su día se espera la primera versión y dice quién la prepara', () => {
  assert.deepEqual(toca(), { clave: 'esperar', titulo: 'Esperar la versión 1', detalle: 'La prepara Ana, revisión prevista el 19 ene' });
});
test('una fecha por definir no promete un día de revisión', () => {
  assert.equal(toca({ porDefinir: true }).detalle, 'La prepara Ana');
});
test('la pregunta de si ya se entregó sale solo desde el día de la entrega', () => {
  assert.equal(toca({ fecha: '2027-01-12' }).clave, 'esperar');
  assert.equal(toca({ fecha: HOY }).titulo, '¿Ya se entregó?');
});
test('con el visto bueno toca enviarlo, al cliente solo si va al cliente', () => {
  assert.equal(toca({ estado: 'aprobado', clase: 'cliente' }).titulo, 'Enviar al cliente');
  // Lo interno termina ahí; lo que nadie marcó se pregunta.
  assert.equal(toca({ estado: 'aprobado', clase: 'interno' }), null);
  assert.equal(toca({ estado: 'aprobado', clase: undefined }).titulo, '¿Va al cliente?');
});
test('en revisión lo dice el panel, y uno cerrado no pide nada', () => {
  assert.equal(toca({ estado: 'en_revision', rondas: [{ n: 1, enviadoEn: '2027-01-10T15:00:00.000Z' }] }), null);
  assert.equal(toca({ estado: 'entregado' }), null);
});
test('ofrece el otro que espera revisión, no el que está abierto', () => {
  const ronda = [{ n: 1, enviadoEn: '2027-01-10T15:00:00.000Z' }];
  const lista = [e({ rondas: ronda, estado: 'en_revision' }), e({ id: 'e2' }), e({ id: 'e3', rondas: ronda, estado: 'en_revision' })];
  assert.equal(siguientePorRevisar(lista, 'e1').id, 'e3');
  assert.equal(siguientePorRevisar(lista.slice(0, 2), 'e1'), null);
});
