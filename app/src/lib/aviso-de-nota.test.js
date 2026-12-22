import test from 'node:test';
import assert from 'node:assert/strict';
import { canalDirectoEntre, destinatariosDeNota, textoDeAvisoDeNota } from './aviso-de-nota.js';

test('el canal directo es el mismo que arma el chat: ids ordenados', () => {
  assert.equal(canalDirectoEntre('r-2', 'r-1'), 'd:r-1+r-2');
  assert.equal(canalDirectoEntre('r-1', 'r-1'), null);
  assert.equal(canalDirectoEntre('r-1', null), null);
});

test('se avisa a quien envió la versión o, si no, a quienes lo tienen a cargo, nunca a uno mismo', () => {
  const e = { responsableIds: ['r-1', 'r-2'] };
  assert.deepEqual(destinatariosDeNota(e, { enviadoPor: 'r-2' }, 'r-1'), ['r-2']);
  assert.deepEqual(destinatariosDeNota(e, { enviadoPor: null }, 'r-1'), ['r-2']);
  assert.deepEqual(destinatariosDeNota(e, { enviadoPor: 'r-1' }, 'r-1'), []);
});

test('el aviso lleva la pieza del entregable, la nota y el enlace al archivo', () => {
  const texto = textoDeAvisoDeNota({
    proyectoId: 'p-1', entregable: { id: 'e-1', nombre: 'Informe [final]' }, version: 2, nota: ' Corregir la tabla 2 ',
    archivo: { id: 'abcdefghij12', nombre: 'Informe.docx' },
  });
  assert.equal(texto, 'Comenté la versión 2 de @[Informe [final](entregable:p-1/e-1):\n"Corregir la tabla 2"\nhttps://drive.google.com/file/d/abcdefghij12/view');
});
