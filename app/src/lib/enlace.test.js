import test from 'node:test';
import assert from 'node:assert/strict';
import { enlaceParaAbrir, rutaPropia } from './enlace.js';

test('un enlace sin https:// abre la página que dice', () => {
  assert.equal(enlaceParaAbrir('meet.google.com/abc-defg'), 'https://meet.google.com/abc-defg');
  assert.equal(enlaceParaAbrir(' https://zoom.us/j/1 '), 'https://zoom.us/j/1');
  assert.equal(enlaceParaAbrir('mailto:a@b.pe'), 'mailto:a@b.pe');
  assert.equal(enlaceParaAbrir('localhost:5173/x'), 'https://localhost:5173/x');
  assert.equal(enlaceParaAbrir('javascript:alert(1)'), null);
  assert.equal(enlaceParaAbrir(''), null);
});

test('un enlace a otra parte de ArtTracker se abre dentro de la app', () => {
  assert.equal(rutaPropia('https://x.pe/#/proyectos/p1/ficha?a=1', 'https://x.pe'), '/proyectos/p1/ficha?a=1');
  assert.equal(rutaPropia('https://x.pe/?ver#/equipo/chat', 'https://x.pe'), '/equipo/chat');
  assert.equal(rutaPropia('https://x.pe/entrar#abc', 'https://x.pe'), null);
  assert.equal(rutaPropia('https://otro.pe/#/proyectos', 'https://x.pe'), null);
  assert.equal(rutaPropia('nada', 'https://x.pe'), null);
});
