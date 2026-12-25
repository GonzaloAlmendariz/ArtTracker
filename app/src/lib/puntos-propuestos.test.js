import test from 'node:test';
import assert from 'node:assert/strict';
import { admitePuntos, conPunto, puntosPropuestos } from './puntos-propuestos.js';

// La reunión es el lunes 14 de diciembre de 2026.
const reunion = { id: 'r', titulo: 'Avance', tipo: 'reunion', fecha: '2026-12-14', proyectoId: 'p', responsableIds: [], descripcion: '', recurrencia: 'ninguna', estado: 'pendiente' };
const base = (extra = {}) => ({
  responsables: [], feriados: [], eventos: [reunion], macros: [], bitacora: [],
  micros: [{ id: 'm', proyectoId: 'p', nombre: 'Marco muestral', estado: 'pendiente', espera: { de: 'cliente', que: 'Lista de sedes', desde: '2026-12-07' } }],
  proyectos: [{ id: 'p', nombre: 'Uno', estado: 'activo', entregables: [
    { id: 'a', nombre: 'Base limpia', fecha: '2026-12-16', estado: 'pendiente' },
    { id: 'b', nombre: 'Informe', fecha: '2026-12-18', estado: 'pendiente' },
    { id: 'c', nombre: 'Plan', fecha: '2026-12-15', estado: 'entregado' },
    { id: 'd', nombre: 'Presentación', fecha: '2027-01-20', estado: 'pendiente' },
  ] }],
  ...extra,
});
const textos = (data, evento, hoy) => puntosPropuestos(data, evento, { hoy }).map((p) => p.texto);

test('propone lo que vence antes de la siguiente y lo que se espera', () => {
  const puntos = puntosPropuestos(base(), reunion, { hoy: '2026-12-14' });
  assert.deepEqual(puntos.map((p) => p.texto), ['Base limpia', 'Lista de sedes', 'Informe']);
  assert.deepEqual(puntos.map((p) => p.detalle), ['Vence el 16 dic', 'Se espera del cliente desde el 7 dic', 'Vence el 18 dic']);
});

test('desde el día de trabajo anterior y hasta el mismo día', () => {
  assert.equal(textos(base(), reunion, '2026-12-10').length, 0);
  assert.equal(textos(base(), reunion, '2026-12-11').length, 3);
  assert.equal(textos(base(), reunion, '2026-12-15').length, 0);
});

test('lo que vence después de la siguiente reunión no sale', () => {
  const data = base({ eventos: [reunion, { ...reunion, id: 's', fecha: '2026-12-17' }] });
  assert.deepEqual(textos(data, reunion, '2026-12-14'), ['Base limpia', 'Lista de sedes']);
});

test('un punto agregado ya no se propone y lo escrito antes se conserva', () => {
  const conDetalle = { ...reunion, descripcion: '1. Fechas\n- Presupuesto' };
  const despues = { ...conDetalle, ...conPunto(conDetalle, 'Base limpia') };
  assert.deepEqual(despues.reunionParticular.agenda.map((p) => p.titulo), ['Fechas', 'Presupuesto', 'Base limpia']);
  assert.equal(new Set(despues.reunionParticular.agenda.map((p) => p.id)).size, 3);
  assert.match(despues.descripcion, /3\. Base limpia/);
  assert.ok(!textos(base(), despues, '2026-12-14').includes('Base limpia'));
});

test('no toca una reunión que se repite, sin proyecto, con su nota o con un detalle largo', () => {
  assert.equal(admitePuntos(reunion), true);
  for (const cambio of [{ recurrencia: 'semanal' }, { proyectoId: null }, { estado: 'completada' }, { descripcion: 'x'.repeat(200) }, { reunionParticular: { agenda: [], reunionId: 'n' } }]) {
    assert.equal(admitePuntos({ ...reunion, ...cambio }), false, JSON.stringify(cambio).slice(0, 60));
  }
});
