import test from 'node:test';
import assert from 'node:assert/strict';
import { enlaceNuevoEnGoogleCalendar, invitadosDeReunion, leerCorreos } from './google-calendar.js';

const data = {
  responsables: [
    { id: 'r1', nombre: 'Ana', correo: 'Ana@Ejemplo.org' },
    { id: 'r2', nombre: 'Beto', correo: '' },
  ],
};

test('leerCorreos separa válidos de los que no lo son, sin repetir', () => {
  assert.deepEqual(leerCorreos('a@b.co, A@B.co; <c@d.org>\nnada'), { validos: ['a@b.co', 'c@d.org'], invalidos: ['nada'] });
  assert.deepEqual(leerCorreos(''), { validos: [], invalidos: [] });
});

test('invitadosDeReunion: correos del equipo y escritos, y quién no tiene correo', () => {
  const r = invitadosDeReunion(data, { responsableIds: ['r1', 'r2', 'x'], otros: ['ana@ejemplo.org', 'z@y.com'] });
  assert.deepEqual(r.correos, ['ana@ejemplo.org', 'z@y.com']);
  assert.deepEqual(r.sinCorreo.map((p) => p.nombre), ['Beto']);
});

test('enlaceNuevoEnGoogleCalendar llena título, horas en Lima, enlace e invitados', () => {
  const url = new URL(enlaceNuevoEnGoogleCalendar({
    titulo: 'Revisión', fecha: '2026-12-22', horaInicio: '12:00', horaFin: '13:00', descripcion: 'Agenda', enlace: 'https://meet.google.com/x',
  }, { invitados: ['a@b.co', 'malo'] }));
  assert.equal(url.origin + url.pathname, 'https://calendar.google.com/calendar/render');
  assert.equal(url.searchParams.get('action'), 'TEMPLATE');
  assert.equal(url.searchParams.get('dates'), '20261222T120000/20261222T130000');
  assert.equal(url.searchParams.get('ctz'), 'America/Lima');
  assert.equal(url.searchParams.get('add'), 'a@b.co');
  assert.equal(url.searchParams.get('location'), 'https://meet.google.com/x');
  assert.match(url.searchParams.get('details'), /Agenda[\s\S]*Videollamada: https:\/\/meet\.google\.com\/x/);
});

test('sin hora es de día completo; sin fecha no hay enlace', () => {
  const url = new URL(enlaceNuevoEnGoogleCalendar({ titulo: 'Entrega', fecha: '2026-12-31' }));
  assert.equal(url.searchParams.get('dates'), '20261231/20270101');
  assert.equal(url.searchParams.get('ctz'), null);
  assert.equal(enlaceNuevoEnGoogleCalendar({ titulo: 'x' }), null);
});
