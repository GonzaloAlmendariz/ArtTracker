import test from 'node:test';
import assert from 'node:assert/strict';
import { etiquetaDeObservacion, notaDeObservacion, observacionPosible, resumenDeObservacion } from './chat-observacion.js';

test('una observación sale del canal del proyecto o del # que nombra', () => {
  assert.deepEqual(observacionPosible({ texto: 'La base llegó incompleta' }, { canal: 'p:p1' }), { proyectoId: 'p1' });
  assert.deepEqual(observacionPosible({ texto: 'En @[Estudio](proyecto:p2) faltan dos zonas' }, { canal: 'general' }), { proyectoId: 'p2' });
  assert.ok(observacionPosible({ texto: 'Hola a todos' }, { canal: 'general' }).error, 'sin proyecto no se guarda');
  assert.ok(observacionPosible({ texto: 'x', observacion: { entradaId: 'e1' } }, { canal: 'p:p1' }).error, 'no dos veces');
  assert.ok(observacionPosible({ texto: '/tarea revisar' }, { canal: 'p:p1' }).error);
  assert.ok(observacionPosible({ texto: '@[En avance](estado:m1/avance)' }, { canal: 'p:p1' }).error);
  assert.ok(observacionPosible({ texto: '', borradoEn: '2026-12-15T00:00:00Z' }, { canal: 'p:p1' }).error);
});

test('la nota conserva las piezas y dice de quién es', () => {
  assert.equal(notaDeObservacion({ texto: ' Falta @[Ana](persona:r1) ', autor: 'Luis' }), 'Falta @[Ana](persona:r1) (del chat, Luis)');
  assert.ok(notaDeObservacion({ texto: 'x'.repeat(5000), autor: 'Luis' }).length <= 3000);
  assert.equal(resumenDeObservacion({ texto: 'Falta @[Ana](persona:r1)', quien: 'Luis' }), 'Luis propone una observación: Falta @Ana');
  assert.equal(etiquetaDeObservacion({ entradaId: 'e' }), 'Guardado como observación');
  assert.equal(etiquetaDeObservacion(null), null);
});
