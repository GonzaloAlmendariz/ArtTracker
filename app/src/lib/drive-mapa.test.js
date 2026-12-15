import test from 'node:test';
import assert from 'node:assert/strict';
import { CARPETA, carpetaIdDeUrl, mapaConfigurado, numeroDeCarpeta, reconocerCarpetas } from './drive-mapa.js';

test('carpetaIdDeUrl reconoce los enlaces de carpeta de Drive', () => {
  assert.equal(carpetaIdDeUrl('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMn?usp=sharing'), '1AbCdEfGhIjKlMn');
  assert.equal(carpetaIdDeUrl('https://drive.google.com/drive/u/0/folders/1AbCdEfGhIjKlMn'), '1AbCdEfGhIjKlMn');
  assert.equal(carpetaIdDeUrl('https://drive.google.com/open?id=1AbCdEfGhIjKlMn'), '1AbCdEfGhIjKlMn');
  assert.equal(carpetaIdDeUrl('https://otro.ejemplo.com/folders/1AbCdEfGhIjKlMn'), null);
  assert.equal(carpetaIdDeUrl(''), null);
  assert.equal(carpetaIdDeUrl('no es enlace'), null);
});

test('numeroDeCarpeta lee el número del inicio', () => {
  assert.equal(numeroDeCarpeta('4. Sistematización'), 4);
  assert.equal(numeroDeCarpeta('5. Informes'), 5);
  assert.equal(numeroDeCarpeta('04 - Campo'), 4);
  assert.equal(numeroDeCarpeta('2) Instrumento'), 2);
  assert.equal(numeroDeCarpeta('3_Bases'), 3);
  assert.equal(numeroDeCarpeta('Informes'), null);
  assert.equal(numeroDeCarpeta('2026 Informe'), null, 'un año no es número de carpeta');
  assert.equal(numeroDeCarpeta('4.'), null);
});

test('mapaConfigurado limpia, ordena y quita repetidos', () => {
  assert.deepEqual(mapaConfigurado({ drive: { mapa: [{ numero: 5, nombre: ' Informes ' }, { numero: '4' }, { numero: 5 }, { numero: 'x' }] } }),
    [{ numero: 4, nombre: null }, { numero: 5, nombre: 'Informes' }]);
  assert.deepEqual(mapaConfigurado(null), []);
});

const carpeta = (id, nombre) => ({ id, nombre, tipo: CARPETA });
const archivo = (id, nombre) => ({ id, nombre, tipo: 'application/pdf' });

test('reconoce por número y, después, por identificador aunque la renombren', () => {
  const hijos = [carpeta('c4', '4. Sistematización'), carpeta('c5', '5. Informes'), carpeta('cx', 'Varios'), archivo('a1', 'suelto.pdf')];
  const primera = reconocerCarpetas(hijos);
  assert.deepEqual(primera.carpetas.map((c) => [c.numero, c.id]), [[4, 'c4'], [5, 'c5']]);
  assert.deepEqual(primera.sueltos.map((s) => s.id), ['cx', 'a1']);

  const renombrada = [carpeta('c4', 'Sistematización final'), carpeta('c5', '5. Informes')];
  const segunda = reconocerCarpetas(renombrada, { anterior: primera.carpetas });
  const cuatro = segunda.carpetas.find((c) => c.numero === 4);
  assert.equal(cuatro.id, 'c4');
  assert.equal(cuatro.renombrada, true);
  assert.equal(segunda.sueltos.length, 0);
});

test('con mapa configurado: etiquetas, faltantes y carpetas numeradas fuera del mapa', () => {
  const mapa = [{ numero: 1, nombre: 'Propuesta' }, { numero: 4, nombre: 'Sistematización' }];
  const r = reconocerCarpetas([carpeta('c4', '4. Sist'), carpeta('c9', '9. Otra')], { mapa });
  assert.deepEqual(r.carpetas.map((c) => [c.numero, c.etiqueta]), [[4, 'Sistematización']]);
  assert.deepEqual(r.faltantes, [1]);
  assert.deepEqual(r.sueltos.map((s) => s.id), ['c9']);
});

test('dos carpetas con el mismo número: la primera es la del mapa, la otra queda suelta', () => {
  const r = reconocerCarpetas([carpeta('a', '4. Uno'), carpeta('b', '4. Dos')]);
  assert.deepEqual(r.carpetas.map((c) => c.id), ['a']);
  assert.deepEqual(r.sueltos.map((s) => s.id), ['b']);
});

test('una carpeta conocida que sale del mapa configurado deja de ser del mapa', () => {
  const hijos = [carpeta('c4', '4. Sist'), carpeta('c5', '5. Inf')];
  const antes = reconocerCarpetas(hijos);
  const despues = reconocerCarpetas(hijos, { anterior: antes.carpetas, mapa: [{ numero: 4, nombre: null }] });
  assert.deepEqual(despues.carpetas.map((c) => c.numero), [4]);
  assert.deepEqual(despues.sueltos.map((s) => s.id), ['c5']);
});
