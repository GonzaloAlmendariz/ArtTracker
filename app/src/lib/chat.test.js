import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparCanales, mezclarMensajes, nombreDeAutor, totalNoLeidos } from './chat.js';

test('mezclar une por id, el borrado reemplaza y ordena por fecha', () => {
  const a = { id: 'm1', en: '2026-12-15T10:00:00.000Z', texto: 'Hola' };
  const b = { id: 'm2', en: '2026-12-15T09:00:00.000Z', texto: 'Antes' };
  const borrado = { ...a, texto: '', borradoEn: '2026-12-15T11:00:00.000Z' };
  assert.deepEqual(mezclarMensajes([a], [b, borrado]).map((m) => [m.id, m.texto]), [['m2', 'Antes'], ['m1', '']]);
});

test('los canales se agrupan sin grupos vacíos y los no leídos se suman', () => {
  const canales = [{ id: 'general', tipo: 'general', noLeidos: 2 }, { id: 'p:1', tipo: 'proyecto', noLeidos: 1 }];
  assert.deepEqual(agruparCanales(canales).map((g) => g.id), ['general', 'proyecto']);
  assert.equal(totalNoLeidos(canales), 3);
});

test('el autor sale de la persona, de la sesión o del nombre guardado', () => {
  const ctx = { yo: { personaId: 'r1', nombre: 'Ana' }, personas: [{ id: 'r2', nombre: 'Luis' }] };
  assert.equal(nombreDeAutor({ autorId: 'r1' }, ctx), 'Ana');
  assert.equal(nombreDeAutor({ autorId: 'r2' }, ctx), 'Luis');
  assert.equal(nombreDeAutor({ autorNombre: 'Coordinación' }, ctx), 'Coordinación');
});
