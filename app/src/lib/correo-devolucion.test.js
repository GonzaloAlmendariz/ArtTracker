import test from 'node:test';
import assert from 'node:assert/strict';
import { correoDeDevolucion, devolucionVigente } from './correo-devolucion.js';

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

test('el correo dice qué volvió, para cuándo y las observaciones, escapadas', () => {
  const c = correoDeDevolucion({ ...devolucionVigente(datos(), 'p1', 'e1'), autor: 'Eva', enlace: 'https://x.pe/#/p' });
  assert.equal(c.asunto, 'Observaciones: Base limpia, para el 23 de diciembre');
  assert.match(c.texto, /Base limpia \(Estudio Alfa\) volvió con observaciones, por corregir para el 23 de diciembre\./);
  assert.match(c.texto, /Observaciones de Eva:\n1\. Falta <b>una<\/b> hoja\n2\. Revisar p30/);
  assert.ok(c.html.includes('Falta &lt;b&gt;una&lt;/b&gt; hoja'));
  assert.ok(!c.html.includes('<b>una'));
  assert.ok(c.html.includes('#336699'));
});
