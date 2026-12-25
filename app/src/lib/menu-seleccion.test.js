import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buscarPorTipeo, filasDeOpciones, normalizar, primeraElegible, siguienteElegible, ubicarMenu, usaMenuPropio,
} from './menu-seleccion.js';

const filas = filasDeOpciones([
  { valor: '', etiqueta: 'Asignar persona…', indice: 0 },
  { tipo: 'grupo', etiqueta: 'Equipo', opciones: [
    { valor: 'g', etiqueta: 'Gonzalo', indice: 1 },
    { valor: 'r', etiqueta: 'Renzo', indice: 2, disabled: true },
    { valor: 'u', etiqueta: 'Ulises', indice: 3 },
  ] },
  { tipo: 'grupo', etiqueta: 'Externos', disabled: true, opciones: [{ valor: 'x', etiqueta: 'Xavier', indice: 4 }] },
  { valor: 'e', etiqueta: 'Estefanía', indice: 5 },
]);

test('solo los selects simples y habilitados abren el menú propio', () => {
  assert.equal(usaMenuPropio({}), true);
  assert.equal(usaMenuPropio({ multiple: true }), false);
  assert.equal(usaMenuPropio({ size: 4 }), false);
  assert.equal(usaMenuPropio({ disabled: true }), false);
  assert.equal(usaMenuPropio({ nativo: true }), false);
});

test('los grupos se vuelven encabezados y heredan su desactivación', () => {
  assert.deepEqual(filas.map((f) => f.tipo), ['opcion', 'grupo', 'opcion', 'opcion', 'opcion', 'grupo', 'opcion', 'opcion']);
  assert.equal(filas[6].disabled, true, 'Xavier queda desactivado por su grupo');
  assert.equal(filas[3].disabled, true);
});

test('el recorrido salta encabezados y opciones desactivadas', () => {
  assert.equal(siguienteElegible(filas, 0, 1), 2, 'de «Asignar» a Gonzalo');
  assert.equal(siguienteElegible(filas, 2, 1), 4, 'salta a Renzo desactivado');
  assert.equal(siguienteElegible(filas, 4, 1), 7, 'salta el grupo desactivado');
  assert.equal(siguienteElegible(filas, 7, 1), 7, 'se queda en el borde');
  assert.equal(primeraElegible(filas), 0);
  assert.equal(primeraElegible(filas, true), 7);
});

test('el tipeo busca sin tildes, después de la actual y da la vuelta', () => {
  assert.equal(normalizar(' Estefanía '), 'estefania');
  assert.equal(buscarPorTipeo(filas, 'este', 0), 7);
  assert.equal(buscarPorTipeo(filas, 'g', 7), 2, 'da la vuelta');
  assert.equal(buscarPorTipeo(filas, 'ren', 0), 0, 'no elige desactivadas');
  assert.equal(buscarPorTipeo(filas, 'zapato', -1, 0), 0, 'sin coincidencias queda la marcada');
});

test('el menú abre abajo si cabe, arriba si hay más espacio, y no sale de la ventana', () => {
  const ventana = { ancho: 1000, alto: 800 };
  const base = { alto: 300, ancho: 180, ventana, margen: 8, separacion: 4 };
  const abajo = ubicarMenu({ ...base, control: { izquierda: 100, arriba: 100, abajo: 132, ancho: 240 } });
  assert.deepEqual(abajo, { izquierda: 100, arriba: 136, ancho: 240, altoMaximo: 656, haciaArriba: false });
  const arriba = ubicarMenu({ ...base, control: { izquierda: 900, arriba: 700, abajo: 732, ancho: 160 } });
  assert.equal(arriba.haciaArriba, true);
  assert.equal(arriba.arriba, 396);
  assert.equal(arriba.izquierda, 812, 'se corre para no salir por la derecha');
});
