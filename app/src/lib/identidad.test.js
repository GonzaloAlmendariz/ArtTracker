import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarCorreo, personaPorCorreo, personaPorId, quienEs } from './identidad.js';

const datos = () => ({
  responsables: [
    { id: 'r-ana', nombre: 'Ana Ficticia', estado: 'activo', correo: 'ana@ejemplo.com' },
    { id: 'r-beto', nombre: 'Beto Ficticio', correo: '  Beto@Ejemplo.COM ' },
    { id: 'r-ida', nombre: 'Ida Retirada', estado: 'retirado', correo: 'ida@ejemplo.com' },
    { id: 'r-sin', nombre: 'Sin Correo', correo: null },
    { id: 'r-vacio', nombre: 'Correo Vacío', correo: '' },
  ],
});

test('normalizarCorreo recorta y pasa a minúsculas; lo que no es texto queda en null', () => {
  assert.equal(normalizarCorreo('  Ana@Ejemplo.com '), 'ana@ejemplo.com');
  assert.equal(normalizarCorreo(null), null);
  assert.equal(normalizarCorreo(7), null);
});

test('personaPorCorreo encuentra a la persona activa sin importar mayúsculas ni espacios', () => {
  assert.equal(personaPorCorreo(datos(), 'ANA@ejemplo.com ').id, 'r-ana');
  assert.equal(personaPorCorreo(datos(), 'beto@ejemplo.com').id, 'r-beto', 'normaliza también el correo guardado');
});

test('personaPorCorreo: retirada, sin correo o sin datos da null', () => {
  assert.equal(personaPorCorreo(datos(), 'ida@ejemplo.com'), null);
  assert.equal(personaPorCorreo(datos(), ''), null, 'un correo vacío no coincide con una persona sin correo');
  assert.equal(personaPorCorreo(datos(), null), null);
  assert.equal(personaPorCorreo(datos(), 'nadie@ejemplo.com'), null);
  assert.equal(personaPorCorreo(null, 'ana@ejemplo.com'), null);
  assert.equal(personaPorCorreo({ responsables: 'x' }, 'ana@ejemplo.com'), null);
});

test('personaPorId solo devuelve personas activas', () => {
  assert.equal(personaPorId(datos(), 'r-ana').nombre, 'Ana Ficticia');
  assert.equal(personaPorId(datos(), 'r-ida'), null);
  assert.equal(personaPorId(datos(), null), null);
});

test('quienEs une la sesión con su persona', () => {
  assert.deepEqual(quienEs(datos(), { correo: 'Ana@Ejemplo.com', editor: true }),
    { correo: 'ana@ejemplo.com', editor: true, personaId: 'r-ana', nombre: 'Ana Ficticia' });
});

test('quienEs sin coincidencia deja persona y nombre en null', () => {
  assert.deepEqual(quienEs(datos(), { correo: 'otra@ejemplo.com', editor: false }),
    { correo: 'otra@ejemplo.com', editor: false, personaId: null, nombre: null });
  assert.deepEqual(quienEs(datos(), { correo: 'ida@ejemplo.com', editor: true }),
    { correo: 'ida@ejemplo.com', editor: true, personaId: null, nombre: null }, 'una persona retirada no firma');
  assert.deepEqual(quienEs(null, null), { correo: null, editor: false, personaId: null, nombre: null });
  assert.equal(quienEs(datos(), { correo: ' Persona Sin Correo ', editor: false }).correo, 'Persona Sin Correo',
    'sin persona, el correo de la sesión sale tal cual (un enlace sin correo lleva su nombre)');
});

test('quienEs: un enlace atado a una persona la sigue aunque cambie su correo', () => {
  const d = datos();
  d.responsables[0].correo = 'ana.nueva@ejemplo.com';
  assert.deepEqual(quienEs(d, { correo: 'ana@ejemplo.com', editor: false, personaId: 'r-ana' }),
    { correo: 'ana.nueva@ejemplo.com', editor: false, personaId: 'r-ana', nombre: 'Ana Ficticia' });
  const retirada = quienEs(d, { correo: 'ida@ejemplo.com', editor: false, personaId: 'r-ida' });
  assert.equal(retirada.personaId, null, 'atada a una persona retirada: no se une');
});

test('un enlace atado a una persona retirada no cae al correo de otra', () => {
  const d = {
    responsables: [
      { id: 'r-ana', nombre: 'Ana', estado: 'retirado', correo: 'vieja@ejemplo.com' },
      { id: 'r-bruno', nombre: 'Bruno', estado: 'activo', correo: 'vieja@ejemplo.com' },
    ],
  };
  const yo = quienEs(d, { correo: 'vieja@ejemplo.com', editor: true, personaId: 'r-ana' });
  assert.equal(yo.personaId, null);
  assert.equal(yo.nombre, null);
});

test('personaDelDueno: Mi perfil, luego el correo, luego el nombre que calza con el correo; nunca adivina entre varias', async () => {
  const { personaDelDueno } = await import('./identidad.js');
  const responsables = [
    { id: 'r1', nombre: 'Ana Pérez Soto', correo: 'ana@uni.pe' },
    { id: 'r2', nombre: 'Luis Rojas' },
    { id: 'r3', nombre: 'Luis Rojas', estado: 'retirado' },
  ];
  assert.equal(personaDelDueno({ responsables, ajustes: { miResponsableId: 'r2' } }, ['x@y.com']), 'r2');
  assert.equal(personaDelDueno({ responsables, ajustes: {} }, ['ana@uni.pe']), 'r1');
  assert.equal(personaDelDueno({ responsables, ajustes: {} }, ['anaperezsoto@gmail.com']), 'r1');
  assert.equal(personaDelDueno({ responsables, ajustes: {} }, ['luis.rojas@gmail.com']), 'r2');
  assert.equal(personaDelDueno({ responsables: [...responsables, { id: 'r4', nombre: 'Luis Rojas' }], ajustes: {} }, ['luisrojas@gmail.com']), null);
  assert.equal(personaDelDueno({ responsables, ajustes: {} }, ['otra@gmail.com']), null);
});
