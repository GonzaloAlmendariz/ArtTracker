import test from 'node:test';
import assert from 'node:assert/strict';
import {
  avatarAlAzar, avatarValido, avatarVacio, celdasDeAvatar, CELDAS_AVATAR, claveDeAvatar, galeriaDeAvatares, PALETA,
} from './avatar-pixeles.js';

test('un avatar son 144 celdas de la paleta y no puede estar vacío', () => {
  assert.equal(PALETA.length, 16);
  assert.equal(avatarVacio().length, CELDAS_AVATAR);
  assert.equal(avatarValido(avatarVacio()), false, 'todo transparente no cuenta');
  assert.equal(avatarValido('1'.repeat(CELDAS_AVATAR)), true);
  assert.equal(avatarValido('g'.repeat(CELDAS_AVATAR)), false);
  assert.equal(avatarValido('1'.repeat(10)), false);
  assert.equal(avatarValido(null), false);
});

test('celdasDeAvatar devuelve las celdas con color y la galería no repite', () => {
  const px = `${'0'.repeat(13)}c${'0'.repeat(130)}`;
  assert.deepEqual(celdasDeAvatar(px), [{ x: 1, y: 1, color: PALETA[12] }]);
  const galeria = galeriaDeAvatares(12);
  assert.equal(galeria.length, 12);
  assert.equal(new Set(galeria).size, 12);
  assert.ok(galeria.every(avatarValido));
});

test('el personaje al azar es válido y simétrico', () => {
  let n = 0;
  const azar = () => ((n += 0.37) % 1);
  for (let k = 0; k < 10; k += 1) {
    const px = avatarAlAzar(azar);
    assert.ok(avatarValido(px));
    for (let y = 0; y < 12; y += 1) {
      const fila = px.slice(y * 12, y * 12 + 12);
      assert.equal(fila, [...fila].reverse().join(''), `fila ${y} simétrica`);
    }
  }
});

test('la clave del avatar es la persona, o coordinación sin persona', () => {
  assert.equal(claveDeAvatar({ personaId: 'r1' }), 'r1');
  assert.equal(claveDeAvatar({ autorId: 'r2' }), 'r2');
  assert.equal(claveDeAvatar({}), 'coordinacion');
});
