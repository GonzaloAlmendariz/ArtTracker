import test from 'node:test';
import assert from 'node:assert/strict';
import { dice, palabrasBuscadas, pedazoHallado } from './chat-buscar.js';

test('se busca sin tildes ni mayúsculas, por palabras y en cualquier orden', () => {
  assert.ok(dice('La CODIFICACIÓN de abiertas quedó lista', palabrasBuscadas('abiertas codificacion')));
  assert.ok(!dice('La codificación quedó lista', palabrasBuscadas('abiertas codificacion')));
  assert.deepEqual(palabrasBuscadas(' de '), [], 'con dos letras todavía no se busca');
  assert.ok(!dice('Hola', palabrasBuscadas('')));
});

test('una persona o un proyecto nombrado se busca por su nombre, no por su clave', () => {
  const texto = '[@Bruno Díaz](persona:r-123) revisa la base';
  assert.ok(dice(texto, palabrasBuscadas('bruno')) );
});

test('el pedazo muestra lo que coincide, aunque esté al final', () => {
  const texto = `${'palabra '.repeat(40)}hasta que llegó la autorización del cliente`;
  const partes = pedazoHallado(texto, 'autorizacion');
  assert.ok(partes[0].t.startsWith('…'));
  assert.deepEqual(partes.filter((p) => p.si).map((p) => p.t), ['autorización']);
  assert.ok(partes.map((p) => p.t).join('').length < 100);
  assert.deepEqual(pedazoHallado('Hola a todos', 'hola'), [{ t: 'Hola', si: true }, { t: ' a todos', si: false }]);
});
