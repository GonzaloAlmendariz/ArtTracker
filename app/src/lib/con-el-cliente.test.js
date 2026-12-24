import test from 'node:test';
import assert from 'node:assert/strict';
import { plazoDelCliente, seguimientoDelCliente, textoDelCliente } from './con-el-cliente.js';
import { conformidadesPendientes } from './hoy.js';
import { aplicarLote } from './operaciones/index.js';

const HOY = '2027-01-11';
const datos = (extra = {}, micros = []) => ({
  proyectos: [{ id: 'p1', nombre: 'Estudio', codigo: 'E-1', estado: 'ejecucion', deadline: '2027-03-31', etapas: [], insumos: [], controles: [], riesgos: [],
    entregables: [{ id: 'e1', nombre: 'Informe', fecha: HOY, estado: 'entregado', clase: 'cliente', responsableIds: ['ana'], transiciones: [{ de: 'aprobado', a: 'entregado', fecha: `${HOY}T15:00:00.000Z` }], ...extra }] }],
  macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Informe', inicio: '2027-01-04', fin: '2027-01-22', estado: 'en_curso', responsableIds: ['ana'] }],
  micros, responsables: [{ id: 'ana', nombre: 'Ana' }, { id: 'yo', nombre: 'Yo' }], eventos: [], bitacora: [], ajustes: { miResponsableId: 'yo' },
});
const correr = (d, op, args = {}, hoy = HOY) => aplicarLote(d, [{ op, args: { proyectoId: 'p1', entregableId: 'e1', ...args } }], { canal: 'interfaz', hoy, ahora: `${hoy}T15:00:00.000Z` });
const e1 = (d) => d.proyectos[0].entregables[0];
const pedido = { cambios: ['Agregar la ficha técnica', ' Corregir el cuadro 3 '], corregirEl: '2027-01-13', corrigen: ['ana'], reenviarEl: '2027-01-14', reenvian: ['yo'] };

test('uno interno termina al entregarlo, sin plazo ni conformidad', () => {
  const d = datos({ clase: 'interno' });
  assert.equal(seguimientoDelCliente(e1(d)), null);
  assert.deepEqual(conformidadesPendientes(d, HOY), []);
  assert.equal(correr(d, 'entregable.fijar_plazo_cliente', { hasta: '2027-01-18' }).ok, false);
});
test('al cliente: pregunta una vez el plazo, también si no hay', () => {
  const d = datos();
  assert.equal(seguimientoDelCliente(e1(d)).preguntar, true);
  const con = correr(d, 'entregable.fijar_plazo_cliente', { hasta: '2027-01-18' }).datos;
  assert.equal(textoDelCliente(e1(con)), 'Con el cliente, hasta el 18 ene');
  assert.equal(conformidadesPendientes(con, HOY)[0].hasta, '2027-01-18');
  const sin = correr(d, 'entregable.fijar_plazo_cliente').datos;
  assert.deepEqual(seguimientoDelCliente(e1(sin)), { clave: 'cliente', hasta: null, preguntar: false });
});
test('el plazo sale del paso de comentarios del plan o, si no hay, son cinco días hábiles', () => {
  const paso = (id, nombre, fecha) => ({ id, nombre, proyectoId: 'p1', macroId: 'm1', fecha, dias: 1, estado: 'pendiente', responsableIds: [] });
  const d = datos({ microId: 'mi1' }, [paso('mi1', 'Envío', HOY), paso('mi2', 'Comentarios del cliente', '2027-01-20')]);
  assert.deepEqual(plazoDelCliente(d, 'p1', e1(d), HOY), { fecha: '2027-01-20', delPlan: true });
  assert.deepEqual(plazoDelCliente(datos(), 'p1', e1(datos()), HOY), { fecha: '2027-01-18', delPlan: false });
});
test('los cambios del cliente son dos actividades nuevas y la entrega sigue hecha', () => {
  const r = correr(datos(), 'entregable.anotar_cambios_cliente', pedido);
  assert.equal(r.ok, true, r.errores?.join());
  const s = seguimientoDelCliente(e1(r.datos));
  assert.deepEqual([s.clave, s.pedido.cambios], ['cambios', ['Agregar la ficha técnica', 'Corregir el cuadro 3']]);
  assert.equal(e1(r.datos).estado, 'entregado');
  assert.deepEqual(r.datos.micros.map((m) => [m.nombre, m.fecha, m.responsableIds]), [['Corregir', '2027-01-13', ['ana']], ['Volver a enviar', '2027-01-14', ['yo']]]);
  assert.deepEqual(r.datos.micros[0].pasos.map((p) => p.texto), s.pedido.cambios);

  const otra = correr(r.datos, 'entregable.reenviar_cliente', {}, '2027-01-14').datos;
  assert.deepEqual(otra.micros.map((m) => m.estado), ['hecha', 'hecha']);
  assert.equal(otra.macros.at(-1).estado, 'hecha');
  assert.deepEqual(seguimientoDelCliente(e1(otra)), { clave: 'cliente', hasta: null, preguntar: true });
  const conforme = correr(otra, 'entregable.registrar_conformidad', {}, '2027-01-18');
  assert.equal(seguimientoDelCliente(e1(conforme.datos)), null);
});
test('si deja de estar entregado, el plazo del cliente ya no vale', () => {
  const con = correr(datos(), 'entregable.fijar_plazo_cliente', { hasta: '2027-01-18' }).datos;
  assert.equal(e1(correr(con, 'entregable.cambiar_estado', { estado: 'en_curso' }).datos).conCliente ?? null, null);
});
