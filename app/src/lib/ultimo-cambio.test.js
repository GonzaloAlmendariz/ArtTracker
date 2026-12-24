import test from 'node:test';
import assert from 'node:assert/strict';
import { RECIEN, deshacerUltimo, nombreEn, pideDeshacer, recordarCambio } from './ultimo-cambio.js';

const vaciar = () => { while (deshacerUltimo({ ruta: '', ahora: 0 })); };
const aqui = { ruta: '#/panorama/linea-tiempo', ahora: 0 };

test('⌘Z deshace del último al primero, una vez cada uno', () => {
  vaciar();
  const hechos = [];
  recordarCambio({ deshacer: () => hechos.push('a') }, aqui);
  recordarCambio({ deshacer: () => hechos.push('b') }, aqui);
  deshacerUltimo(aqui); deshacerUltimo(aqui);
  assert.equal(deshacerUltimo(aqui), null);
  assert.deepEqual(hechos, ['b', 'a']);
});

test('lo que ya se deshizo con el botón no se repite con la tecla', () => {
  vaciar();
  const olvidar = recordarCambio({ deshacer: () => assert.fail('ya estaba deshecho') }, aqui);
  olvidar();
  assert.equal(deshacerUltimo(aqui), null);
});

test('en otra pantalla solo se deshace lo recién hecho', () => {
  vaciar();
  let veces = 0;
  const otra = '#/panorama/hoy';
  recordarCambio({ deshacer: () => { veces += 1; } }, aqui);
  deshacerUltimo({ ruta: otra, ahora: RECIEN });
  assert.equal(veces, 1);
  recordarCambio({ deshacer: () => { veces += 1; } }, aqui);
  assert.equal(deshacerUltimo({ ruta: otra, ahora: RECIEN + 1 }), null);
  assert.equal(veces, 1);
});

test('⌘Z no se toma al escribir, con una ventana encima ni al rehacer', () => {
  const doc = (abierta) => ({ querySelector: () => (abierta ? {} : null) });
  const tecla = (extra = {}) => ({ key: 'z', metaKey: true, target: { closest: () => null }, ...extra });
  assert.equal(pideDeshacer(tecla(), doc(false)), true);
  assert.equal(pideDeshacer(tecla({ metaKey: false, ctrlKey: true }), doc(false)), true);
  assert.equal(pideDeshacer(tecla({ target: { closest: () => ({}) } }), doc(false)), false);
  assert.equal(pideDeshacer(tecla(), doc(true)), false);
  assert.equal(pideDeshacer(tecla({ shiftKey: true }), doc(false)), false);
  assert.equal(pideDeshacer(tecla({ repeat: true }), doc(false)), false);
  assert.equal(pideDeshacer(tecla({ defaultPrevented: true }), doc(false)), false);
});

test('el nombre de lo que cambió sale del aviso', () => {
  assert.equal(nombreEn('"Informe final" pasó a hecha'), 'Informe final');
  assert.equal(nombreEn('Decisión guardada'), null);
});

test('un segundo visto bueno suelta el correo del primero, que ya no se deshace', () => {
  vaciar();
  const hechos = [];
  recordarCambio({ deshacer: () => hechos.push('otro') }, aqui);
  recordarCambio({ deshacer: () => hechos.push('primero'), grupo: 'visto-bueno' }, aqui);
  recordarCambio({ deshacer: () => hechos.push('segundo'), grupo: 'visto-bueno' }, aqui);
  while (deshacerUltimo(aqui));
  assert.deepEqual(hechos, ['segundo', 'otro']);
});
