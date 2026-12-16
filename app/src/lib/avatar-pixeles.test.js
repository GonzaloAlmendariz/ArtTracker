import test from 'node:test';
import assert from 'node:assert/strict';
import {
  avatarAlAzar, avatarValido, avatarVacio, celdasDeAvatar, CELDAS_AVATAR, claveDeAvatar, construirAvatar, OPCIONES_AVATAR,
  nombreDeOpcion, otraOpcion, otroPeinado, PALETA, rasgosAlAzar, rasgosValidos, RASGOS, TOTAL_PEINADOS,
} from './avatar-pixeles.js';

test('un avatar son 144 celdas de la paleta y no puede estar vacío', () => {
  assert.equal(PALETA.length, 16);
  assert.equal(avatarVacio().length, CELDAS_AVATAR);
  assert.equal(avatarValido(avatarVacio()), false, 'todo transparente no cuenta');
  assert.equal(avatarValido('1'.repeat(CELDAS_AVATAR)), true);
  assert.equal(avatarValido('g'.repeat(CELDAS_AVATAR)), false);
  assert.equal(avatarValido(null), false);
});

test('los rasgos arman el personaje: cada estilo, accesorio y color da uno válido', () => {
  const base = { peinado: 1, pelo: '1', piel: '4', ojos: 'b', ropa: 'c', accesorio: 'ninguno' };
  const vistos = new Set();
  for (const r of RASGOS) {
    for (const o of OPCIONES_AVATAR[r]) {
      const px = construirAvatar({ ...base, [r]: o.valor });
      assert.ok(avatarValido(px), `${r}=${o.valor}`);
      if (r === 'peinado') vistos.add(px);
    }
  }
  assert.equal(TOTAL_PEINADOS, 15);
  assert.equal(vistos.size, TOTAL_PEINADOS, 'cada estilo se ve distinto');
  const px = construirAvatar(base);
  assert.equal(px[5 * 12 + 3], 'b', 'el ojo lleva el color elegido');
  assert.ok(celdasDeAvatar(px).length > 50);
  assert.equal(construirAvatar({ ...base, piel: 'x' }), null);
  assert.equal(construirAvatar({ ...base, peinado: 16 }), null);
  assert.equal(rasgosValidos({ ...base, extra: 1 }).extra, undefined);
  assert.ok(rasgosValidos(rasgosAlAzar()));
  assert.ok(avatarValido(avatarAlAzar()));
  assert.equal(otroPeinado(15, 1), 1);
  assert.equal(otroPeinado(1, -1), 15);
  assert.equal(otroPeinado(3, 1), 4);
  assert.equal(otraOpcion('accesorio', 'ninguno', -1), 'vincha');
  assert.equal(nombreDeOpcion('accesorio', 'sol'), 'Lentes de sol');
  const { accesorio, ...antiguo } = base;
  assert.equal(rasgosValidos(antiguo).accesorio, 'ninguno', 'los guardados antes de los accesorios siguen valiendo');
  assert.notEqual(construirAvatar({ ...base, accesorio: 'sol' })[5 * 12 + 3], 'b', 'los lentes de sol tapan el ojo');
});

test('la clave del avatar es la persona, o coordinación sin persona', () => {
  assert.equal(claveDeAvatar({ personaId: 'r1' }), 'r1');
  assert.equal(claveDeAvatar({ autorId: 'r2' }), 'r2');
  assert.equal(claveDeAvatar({}), 'coordinacion');
});
