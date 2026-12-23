import test from 'node:test';
import assert from 'node:assert/strict';
import { correoDeDevolucion, correoDeVistoBueno, devolucionVigente, vistoBuenoVigente } from './correo-devolucion.js';

const datos = (entregable = {}) => ({
  responsables: [{ id: 'r1', nombre: 'Ana' }, { id: 'r2', nombre: 'Luis' }, { id: 'r3', nombre: 'Eva', estado: 'retirado' }],
  proyectos: [{
    id: 'p1', nombre: 'Estudio Alfa', color: '#336699',
    entregables: [{
      id: 'e1', nombre: 'Base limpia', estado: 'en_curso', responsableIds: ['r2', 'r3'],
      rondas: [{
        n: 1, enviadoEn: '2026-12-22T14:00:00Z', enviadoPor: 'r1', resultado: 'comentarios', cerradaEn: '2026-12-22T17:00:00Z', plazoCorreccion: '2026-12-23',
        comentarios: 'Falta <b>una</b> hoja\nRevisar p30',
        observaciones: [{ id: 'o1', texto: 'Falta <b>una</b> hoja', estado: 'pendiente' }, { id: 'o2', texto: 'Revisar p30', estado: 'pendiente' }],
      }],
      ...entregable,
    }],
  }],
});

test('va a quien envió la versión y a quienes la tienen a cargo, sin retirados', () => {
  const d = devolucionVigente(datos(), 'p1', 'e1');
  assert.deepEqual(d.para, ['r1', 'r2']);
  assert.equal(d.plazo, '2026-12-23');
  assert.equal(d.observaciones.length, 2);
});

test('sin una devolución vigente no hay correo', () => {
  assert.equal(devolucionVigente(datos({ estado: 'aprobado' }), 'p1', 'e1'), null);
  assert.equal(devolucionVigente(datos({ rondas: [] }), 'p1', 'e1'), null);
  assert.equal(devolucionVigente(datos(), 'p1', 'otro'), null);
});

test('el correo es corto: qué volvió, para cuándo y dónde leer las observaciones', () => {
  const d = devolucionVigente(datos(), 'p1', 'e1');
  const c = correoDeDevolucion({ ...d, proyecto: { ...d.proyecto, nombre: 'Estudio <b>' }, autor: 'Eva', enlace: 'https://x.pe/#/p' });
  assert.equal(c.asunto, 'Observaciones: Base limpia, para el 23 de diciembre');
  assert.match(c.texto, /^Base limpia \(Estudio <b>, versión 1\)\nEva dejó 2 observaciones, por corregir para el miércoles 23 de diciembre\.\n/);
  assert.match(c.texto, /Enviar versión corregida: https:\/\/x\.pe\/#\/p\?enviar=1\n/);
  assert.match(c.texto, /action=TEMPLATE&text=Entregar%3A\+Base\+limpia&dates=20261223%2F20261224/);
  assert.match(c.texto, /en este mismo correo\.\n$/);
  assert.ok(!c.html.includes('Revisar p30'));
  assert.ok(c.html.includes('Estudio &lt;b&gt;') && c.html.includes('#336699'));
});

test('sin plazo no hay hoja de fecha ni calendario', () => {
  const c = correoDeDevolucion({ ...devolucionVigente(datos(), 'p1', 'e1'), plazo: null, enlace: 'https://x.pe/#/p?entregable=e1' });
  assert.ok(!c.html.includes('calendar.google.com') && !c.texto.includes('calendario'));
  assert.match(c.texto, /Hay 2 observaciones\.\n/);
  assert.ok(c.html.includes('?entregable=e1&amp;enviar=1'));
});

test('el visto bueno avisa a los mismos que su parte terminó', () => {
  const ronda = { n: 1, enviadoEn: '2026-12-22T14:00:00Z', enviadoPor: 'r1', resultado: 'visto_bueno', cerradaEn: '2026-12-22T17:00:00Z' };
  const v = vistoBuenoVigente(datos({ estado: 'aprobado', rondas: [ronda] }), 'p1', 'e1');
  assert.deepEqual([v.para, v.ronda], [['r1', 'r2'], 1]);
  const c = correoDeVistoBueno({ ...v, autor: 'Eva', enlace: 'https://x.pe/#/p' });
  assert.equal(c.asunto, 'Visto bueno: Base limpia');
  assert.equal(c.texto, 'Base limpia (Estudio Alfa, versión 1)\nEva dio el visto bueno. Tu parte de esta entrega ya está terminada. No queda nada pendiente.\n\nVer la entrega: https://x.pe/#/p\n');
  assert.ok(!c.html.includes('Observaciones') && correoDeVistoBueno({ ...v, ronda: 2, enlace: '' }).html.includes('Observaciones'));
  assert.ok(vistoBuenoVigente(datos({ estado: 'entregado', rondas: [ronda] }), 'p1', 'e1'));
  // Deshecho o devuelto: no hay correo.
  assert.equal(vistoBuenoVigente(datos(), 'p1', 'e1'), null);
  assert.equal(vistoBuenoVigente(datos({ estado: 'en_revision', rondas: [{ ...ronda, resultado: null }] }), 'p1', 'e1'), null);
});
