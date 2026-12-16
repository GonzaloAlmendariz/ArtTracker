import test from 'node:test';
import assert from 'node:assert/strict';
import {
  avatarAlAzar, avatarValido, avatarVacio, celdasDeAvatar, CELDAS_AVATAR, claveDeAvatar, construirAvatar, OPCIONES_AVATAR,
  nombreDeOpcion, otraOpcion, otroPeinado, PALETA, rasgosAlAzar, rasgosValidos, RASGOS, TOTAL_PEINADOS, tramosDeAvatar,
} from './avatar-pixeles.js';

test('un avatar son 576 celdas (24×24) de la paleta y no puede estar vacío', () => {
  assert.equal(PALETA.length, 16);
  assert.equal(avatarVacio().length, CELDAS_AVATAR);
  assert.equal(avatarValido(avatarVacio()), false, 'todo transparente no cuenta');
  assert.equal(avatarValido('1'.repeat(CELDAS_AVATAR)), true);
  assert.equal(CELDAS_AVATAR, 576);
  assert.equal(avatarValido('M'.repeat(CELDAS_AVATAR)), false);
  assert.equal(avatarValido('1'.repeat(144)), false, 'los de 12×12 ya no valen');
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
  assert.equal(px[12 * 24 + 9], 'b', 'el ojo lleva el color elegido');
  assert.ok(celdasDeAvatar(px).length > 250);
  assert.ok(tramosDeAvatar(px).length < celdasDeAvatar(px).length, 'los tramos juntan celdas');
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
  assert.notEqual(construirAvatar({ ...base, accesorio: 'sol' })[12 * 24 + 9], 'b', 'los lentes de sol tapan el ojo');
});

test('el contorno y la frente bajo el pelo van en sombra', () => {
  const px = construirAvatar({ peinado: 13, pelo: '1', piel: '4', ojos: 'b', ropa: 'c', accesorio: 'ninguno' });
  assert.equal(px[4 * 24 + 8], 'k', 'borde de la cabeza: sombra de la piel 4');
  assert.equal(px[8 * 24 + 10], '4', 'el interior conserva su color');
  const conPelo = construirAvatar({ peinado: 1, pelo: '1', piel: '4', ojos: 'b', ropa: 'c', accesorio: 'ninguno' });
  assert.equal(conPelo[7 * 24 + 10], 'k', 'la frente bajo el flequillo');
});

test('la vincha no se pinta encima de la gorra', () => {
  const base = { peinado: 14, pelo: '1', piel: '4', ojos: 'b', ropa: 'c', accesorio: 'ninguno' };
  assert.equal(construirAvatar({ ...base, accesorio: 'vincha' }), construirAvatar(base));
});

test('cien combinaciones al azar: todas válidas y la ropa nunca del color del pelo', () => {
  let semilla = 7;
  const azar = () => { semilla = (semilla * 16807) % 2147483647; return (semilla - 1) / 2147483646; };
  for (let i = 0; i < 100; i += 1) {
    const r = rasgosAlAzar(azar);
    assert.notEqual(r.ropa, r.pelo);
    assert.ok(avatarValido(construirAvatar(r)));
  }
});

test('la clave del avatar es la persona, o coordinación sin persona', () => {
  assert.equal(claveDeAvatar({ personaId: 'r1' }), 'r1');
  assert.equal(claveDeAvatar({ autorId: 'r2' }), 'r2');
  assert.equal(claveDeAvatar({}), 'coordinacion');
});
