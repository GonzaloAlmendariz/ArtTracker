import test from 'node:test';
import assert from 'node:assert/strict';
import { fmtCorto, fmtFechaHora } from './domain.js';

test('fecha con hora usa el mismo día y mes que fmtCorto, sin punto ni guion', () => {
  const momento = new Date(2026, 8, 26, 14, 30);
  const texto = fmtFechaHora(momento);
  assert.ok(texto.startsWith(`${fmtCorto('2026-09-26')}, `), texto);
  assert.doesNotMatch(texto, /set\.|-set/);
  assert.match(fmtFechaHora(momento, { conAnio: true }), /^26 set 2026, /);
});

test('una fecha inválida no muestra texto roto', () => {
  assert.equal(fmtFechaHora('no es fecha'), '');
});
