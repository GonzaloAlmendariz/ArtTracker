import test from 'node:test';
import assert from 'node:assert/strict';
import {
  avatarAlAzar, avatarValido, avatarVacio, celdasDeAvatar, CELDAS_AVATAR, claveDeAvatar, construirAvatar, OPCIONES_AVATAR,
  otroPeinado, PALETA, rasgosAlAzar, rasgosValidos, RASGOS, TOTAL_PEINADOS,
} from './avatar-pixeles.js';

test('un avatar son 144 celdas de la paleta y no puede estar vacío', () => {
  assert.equal(PALETA.length, 16);
  assert.equal(avatarVacio().length, CELDAS_AVATAR);
  assert.equal(avatarValido(avatarVacio()), false, 'todo transparente no cuenta');
  assert.equal(avatarValido('1'.repeat(CELDAS_AVATAR)), true);
  assert.equal(avatarValido('g'.repeat(CELDAS_AVATAR)), false);
  assert.equal(avatarValido(null), false);
});

test('los rasgos arman el personaje: cada sexo, estilo y color da uno válido', () => {
  const base = { sexo: 'hombre', peinado: 1, pelo: '1', piel: '4', ojos: 'b', ropa: 'c' };
  const vistos = new Set();
  for (const sexo of ['hombre', 'mujer']) {
    for (const r of RASGOS) {
      for (const o of OPCIONES_AVATAR[r]) {
        const px = construirAvatar({ ...base, sexo, [r]: o.valor });
        assert.ok(avatarValido(px), `${sexo} ${r}=${o.valor}`);
        if (r === 'peinado') vistos.add(px);
      }
    }
  }
  assert.equal(vistos.size, TOTAL_PEINADOS * 2, 'cada estilo se ve distinto');
  const px = construirAvatar(base);
  assert.equal(px[5 * 12 + 3], 'b', 'el ojo lleva el color elegido');
  assert.ok(celdasDeAvatar(px).length > 50);
  assert.equal(construirAvatar({ ...base, piel: 'x' }), null);
  assert.equal(construirAvatar({ ...base, peinado: 9 }), null);
  assert.equal(rasgosValidos({ ...base, extra: 1 }).extra, undefined);
  assert.ok(rasgosValidos(rasgosAlAzar()));
  assert.ok(avatarValido(avatarAlAzar()));
  assert.equal(otroPeinado(8, 1), 1);
  assert.equal(otroPeinado(1, -1), 8);
  assert.equal(otroPeinado(3, 1), 4);
});

test('la clave del avatar es la persona, o coordinación sin persona', () => {
  assert.equal(claveDeAvatar({ personaId: 'r1' }), 'r1');
  assert.equal(claveDeAvatar({ autorId: 'r2' }), 'r2');
  assert.equal(claveDeAvatar({}), 'coordinacion');
});
