import test from 'node:test';
import assert from 'node:assert/strict';
import {
  avatarAlAzar, avatarValido, avatarVacio, celdasDeAvatar, CELDAS_AVATAR, claveDeAvatar, construirAvatar, OPCIONES_AVATAR,
  PALETA, rasgosAlAzar, rasgosValidos, RASGOS,
} from './avatar-pixeles.js';

test('un avatar son 144 celdas de la paleta y no puede estar vacío', () => {
  assert.equal(PALETA.length, 16);
  assert.equal(avatarVacio().length, CELDAS_AVATAR);
  assert.equal(avatarValido(avatarVacio()), false, 'todo transparente no cuenta');
  assert.equal(avatarValido('1'.repeat(CELDAS_AVATAR)), true);
  assert.equal(avatarValido('g'.repeat(CELDAS_AVATAR)), false);
  assert.equal(avatarValido(null), false);
});

test('los rasgos arman el personaje: cada opción de cada rasgo da uno válido y simétrico', () => {
  const base = { peinado: 'corto', pelo: '1', piel: '4', ojos: 'b', ropa: 'c' };
  for (const r of RASGOS) {
    for (const o of OPCIONES_AVATAR[r]) {
      const px = construirAvatar({ ...base, [r]: o.valor });
      assert.ok(avatarValido(px), `${r}=${o.valor}`);
      for (let y = 0; y < 12; y += 1) {
        const fila = px.slice(y * 12, y * 12 + 12);
        assert.equal(fila, [...fila].reverse().join(''));
      }
    }
  }
  const px = construirAvatar(base);
  assert.equal(px[5 * 12 + 3], 'b', 'el ojo lleva el color elegido');
  assert.ok(celdasDeAvatar(px).length > 50);
  assert.equal(construirAvatar({ ...base, piel: 'x' }), null);
  assert.equal(rasgosValidos({ ...base, extra: 1 }).extra, undefined);
  assert.ok(rasgosValidos(rasgosAlAzar()));
  assert.ok(avatarValido(avatarAlAzar()));
});

test('la clave del avatar es la persona, o coordinación sin persona', () => {
  assert.equal(claveDeAvatar({ personaId: 'r1' }), 'r1');
  assert.equal(claveDeAvatar({ autorId: 'r2' }), 'r2');
  assert.equal(claveDeAvatar({}), 'coordinacion');
});
