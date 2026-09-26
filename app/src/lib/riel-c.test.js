import test from 'node:test';
import assert from 'node:assert/strict';
import {
  anchoExpandido, crearTransicion, curvaCubica, curvaDesdeToken, haciaValor,
  msDesdeToken, terminada, trazoC, trazoPestana, trazoRielC, ubicarC, valorEn,
} from './riel-c.js';

test('la curva de llegada se pasa del final y regresa; la de salida no', () => {
  const llegada = curvaCubica(0.32, 1.2, 0.5, 1);
  const muestras = Array.from({ length: 99 }, (_, i) => llegada((i + 1) / 100));
  assert.ok(Math.max(...muestras) > 1, 'el resorte supera 1 antes de asentarse');
  assert.equal(llegada(0), 0);
  assert.equal(llegada(1), 1);
  const salida = curvaDesdeToken('cubic-bezier(.23,1,.32,1)');
  assert.ok(Array.from({ length: 99 }, (_, i) => salida((i + 1) / 100)).every((y) => y <= 1));
});

test('los tokens de motion se leen como números', () => {
  assert.equal(msDesdeToken('280ms'), 280);
  assert.equal(msDesdeToken(' .28s'), 280);
  assert.equal(msDesdeToken(''), 0);
  assert.equal(curvaDesdeToken('ease')(0.5), curvaCubica(0.23, 1, 0.32, 1)(0.5));
});

test('una transición parte de donde va la anterior y termina en su destino', () => {
  const lineal = (x) => x;
  let t = crearTransicion(0);
  t = haciaValor(t, 100, { ahora: 0, duracion: 100, curva: lineal });
  assert.equal(valorEn(t, 50), 50);
  t = haciaValor(t, 0, { ahora: 50, duracion: 100, retraso: 20, curva: lineal });
  assert.equal(valorEn(t, 60), 50, 'durante el retraso se queda donde estaba');
  assert.equal(valorEn(t, 170), 0);
  assert.ok(terminada(t, 170));
  assert.ok(!terminada(t, 100));
});

test('la C se centra en su módulo y no sale de la franja útil', () => {
  assert.deepEqual(ubicarC({ centro: 300, alto: 200, minimo: 20, maximo: 700 }), { arriba: 200, alto: 200 });
  assert.deepEqual(ubicarC({ centro: 40, alto: 200, minimo: 20, maximo: 700 }), { arriba: 20, alto: 200 });
  assert.deepEqual(ubicarC({ centro: 690, alto: 200, minimo: 20, maximo: 700 }), { arriba: 500, alto: 200 });
  assert.deepEqual(ubicarC({ centro: 300, alto: 900, minimo: 20, maximo: 700 }), { arriba: 20, alto: 680 });
});

test('el ancho expandido sigue al nombre más largo, con tope', () => {
  const base = { margen: 14, icono: 20, separacion: 10, tope: 120 };
  assert.equal(anchoExpandido({ ...base, textos: [40, 88.2] }), 147);
  assert.equal(anchoExpandido({ ...base, textos: [40, 300] }), 178);
  assert.equal(anchoExpandido({ ...base, textos: [] }), 58);
});

test('el trazo cerrado es solo el riel; abierto rodea la C con cuatro esquinas', () => {
  const cerrado = trazoRielC({ riel: 56, ancho: 0, arriba: 100, alto: 42, total: 800, concava: 14, convexa: 16 });
  assert.equal(cerrado.relleno, 'M0 0H56V800H0Z');
  assert.equal(cerrado.borde, 'M55.5 0V800');
  const abierto = trazoRielC({ riel: 56, ancho: 48, arriba: 200, alto: 300, total: 800, concava: 14, convexa: 16, inicioBorde: 32 });
  assert.equal((abierto.relleno.match(/A/g) ?? []).length, 4);
  assert.ok(abierto.relleno.includes('V186A14 14 0 0 0 70 200H88A16 16 0 0 1 104 216'));
  assert.ok(abierto.borde.startsWith('M55.5 32V186'));
  assert.ok(abierto.relleno.endsWith('V800H0Z'));
});

test('con poco ancho las esquinas se achican para no cruzarse', () => {
  const angosto = trazoRielC({ riel: 56, ancho: 10, arriba: 200, alto: 300, total: 800, concava: 14, convexa: 16 });
  assert.ok(angosto.relleno.includes('A5 5 0 0 0 61 200'));
  assert.ok(angosto.relleno.includes('H61A5 5 0 0 1 66 205'));
});

test('la C sola se cierra sobre el canto del riel', () => {
  assert.equal(trazoC({ riel: 56, ancho: 0, arriba: 100, alto: 200, concava: 12, convexa: 16 }), '');
  const c = trazoC({ riel: 56, ancho: 48, arriba: 100, alto: 200, concava: 12, convexa: 16 });
  assert.ok(c.startsWith('M56 88A12 12 0 0 0 68 100H88'));
  assert.ok(c.endsWith('H68A12 12 0 0 0 56 312Z'));
});

test('la pestaña del módulo pasa de botón suelto a pieza unida a la C', () => {
  const base = { izquierda: 7, derecha: 49, riel: 56, arriba: 300, alto: 42, radio: 10, filete: 8 };
  const suelta = trazoPestana({ ...base, avance: 0 });
  assert.ok(suelta.includes('H39A10 10 0 0 1 49 310'), 'botón redondeado a los dos lados');
  const unida = trazoPestana({ ...base, avance: 1 });
  assert.ok(unida.includes('H48A8 8 0 0 0 56 292'), 'filete cóncavo hacia arriba en el canto');
  assert.ok(unida.includes('V350A8 8 0 0 0 48 342'), 'filete cóncavo hacia abajo');
  assert.ok(unida.endsWith('A10 10 0 0 1 17 300Z'), 'el lado izquierdo sigue redondeado');
});
