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

test('el correo es corto: qué volvió, para cuándo y dónde leer las observaciones', () => {
  const d = devolucionVigente(datos(), 'p1', 'e1');
  const c = correoDeDevolucion({ ...d, proyecto: { ...d.proyecto, nombre: 'Estudio <b>' }, autor: 'Eva', enlace: 'https://x.pe/#/p' });
  assert.equal(c.asunto, 'Observaciones: Base limpia, para el 23 de diciembre');
  assert.equal(c.texto, 'Base limpia (Estudio <b>)\nEva dejó 2 observaciones, por corregir para el 23 de diciembre.\n\nVer las observaciones: https://x.pe/#/p\n');
  assert.ok(!c.html.includes('Revisar p30'));
  assert.ok(c.html.includes('Estudio &lt;b&gt;') && c.html.includes('#336699'));
});
