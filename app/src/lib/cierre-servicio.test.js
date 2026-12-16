import test from 'node:test';
import assert from 'node:assert/strict';
import { marcarPasoCierre, pasosDeCierre } from './cierre-servicio.js';
import { actualizarEspacio } from './espacio.js';

const base = () => ({ proyectos: [{ id: 'p1', nombre: 'Estudio' }, { id: 'p2', nombre: 'Otro' }] });

test('los pasos salen de la plantilla del espacio, sin marcar', () => {
  const pasos = pasosDeCierre(base(), base().proyectos[0]);
  assert.deepEqual(pasos.map((p) => p.texto), [
    'Reunión de cierre', 'Lecciones aprendidas', 'Versión final de cada entregable', 'Archivos guardados en la carpeta del estudio',
    'Conformidad del cliente', 'Accesos a bases revocados', 'Evaluación de proveedores', 'Cierre administrativo',
  ]);
  assert.ok(pasos.every((p) => !p.hecho));
});

test('marcar guarda el día solo en ese proyecto y desmarcar lo quita', () => {
  let d = marcarPasoCierre({ proyectoId: 'p1', texto: 'Reunión de cierre', hecho: true, fecha: '2026-12-15' })(base());
  assert.deepEqual(d.proyectos[0].cierrePasos, { 'Reunión de cierre': '2026-12-15' });
  assert.equal(d.proyectos[1].cierrePasos, undefined);
  assert.equal(pasosDeCierre(d, d.proyectos[0])[0].fecha, '2026-12-15');
  d = marcarPasoCierre({ proyectoId: 'p1', texto: 'Reunión de cierre', hecho: false })(d);
  assert.deepEqual(d.proyectos[0].cierrePasos, {});
});

test('un paso que sale de la plantilla conserva su marca', () => {
  let d = marcarPasoCierre({ proyectoId: 'p1', texto: 'Cierre administrativo', hecho: true, fecha: '2026-12-15' })(base());
  d = actualizarEspacio({ plantillaCierre: ['Reunión de cierre'] })(d);
  assert.deepEqual(pasosDeCierre(d, d.proyectos[0]).map((p) => p.texto), ['Reunión de cierre']);
  assert.equal(d.proyectos[0].cierrePasos['Cierre administrativo'], '2026-12-15');
});

test('sin proyecto o sin fecha válida no cambia nada', () => {
  const d = base();
  assert.equal(marcarPasoCierre({ proyectoId: 'x', texto: 'a', hecho: true, fecha: '2026-12-15' })(d), d);
  assert.equal(marcarPasoCierre({ proyectoId: 'p1', texto: 'a', hecho: true, fecha: 'mañana' })(d), d);
});
