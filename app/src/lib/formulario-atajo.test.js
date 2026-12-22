import test from 'node:test';
import assert from 'node:assert/strict';
import { aplicarAtajoGuardar, esAtajoGuardar, esMac, primerCampoVacio, rotuloDe, textoAtajo } from './formulario-atajo.js';

// DOM mínimo: lo justo para las consultas del atajo.
function campo({ value = '', label = '', required = false, placeholder = '' } = {}) {
  const atributos = { placeholder, ...(required ? { 'aria-required': 'true' } : {}) };
  return {
    value, offsetParent: {}, disabled: false, readOnly: false, required: false, isContentEditable: false,
    labels: label ? [{ textContent: label }] : [],
    enfocado: false,
    focus() { this.enfocado = true; },
    getAttribute: (k) => atributos[k] ?? null,
  };
}
function boton(texto, { apagado = false } = {}) {
  return { textContent: texto, disabled: apagado, offsetParent: {}, clics: 0, click() { this.clics += 1; }, getAttribute: () => null };
}
function raiz(campos, botones) {
  return { querySelectorAll: (sel) => (sel.includes('astryx-button') ? botones : campos) };
}

test('⌘↵ y Ctrl+↵ son el atajo; Enter solo o al componer texto, no', () => {
  assert.equal(esAtajoGuardar({ key: 'Enter', metaKey: true }), true);
  assert.equal(esAtajoGuardar({ key: 'Enter', ctrlKey: true }), true);
  assert.equal(esAtajoGuardar({ key: 'Enter' }), false);
  assert.equal(esAtajoGuardar({ key: 'Enter', metaKey: true, isComposing: true }), false);
  assert.equal(esAtajoGuardar({ key: 'Enter', metaKey: true, defaultPrevented: true }), false);
});

test('el atajo se muestra como en cada sistema', () => {
  assert.equal(esMac('MacIntel'), true);
  assert.equal(textoAtajo('MacIntel'), '⌘↵');
  assert.equal(textoAtajo('Win32'), 'Ctrl ↵');
});

test('con el botón principal encendido, el atajo lo pulsa', () => {
  const guardar = boton('Guardar');
  const r = aplicarAtajoGuardar(raiz([campo({ value: 'x' })], [boton('Cancelar'), guardar]));
  assert.equal(r.resultado, 'guardado');
  assert.equal(guardar.clics, 1);
});

test('con el botón apagado, lleva el foco al campo que falta y lo dice', () => {
  const texto = campo({ label: 'Texto' });
  const proyecto = campo({ label: 'Proyecto *', required: true });
  const guardar = boton('Registrar entrada', { apagado: true });
  const r = aplicarAtajoGuardar(raiz([texto, proyecto], [guardar]));
  assert.equal(guardar.clics, 0);
  assert.equal(proyecto.enfocado, true, 'el obligatorio va antes que el primer vacío');
  assert.equal(r.texto, 'Falta completar "Proyecto" para "Registrar entrada".');
});

test('sin obligatorios declarados, el primer campo vacío', () => {
  const lleno = campo({ value: 'a', label: 'Nombre' });
  const vacio = campo({ placeholder: 'Fecha' });
  assert.equal(primerCampoVacio(raiz([lleno, vacio], [])), vacio);
  assert.equal(rotuloDe(vacio), 'Fecha');
});

test('sin botón principal no hace nada', () => {
  assert.equal(aplicarAtajoGuardar(raiz([], [])), null);
});
