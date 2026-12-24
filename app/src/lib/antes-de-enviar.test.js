import test from 'node:test';
import assert from 'node:assert/strict';
import { faltaParaEnviar, textoFaltaParaEnviar } from './antes-de-enviar.js';
import { aplicarLote } from './operaciones/index.js';
import { pasarEntregableA } from './mutators.js';

const HOY = '2027-01-11';
const micro = (id, nombre, fecha, extra = {}) => ({
  id, nombre, proyectoId: 'p1', macroId: 'm1', fecha, dias: 1, estado: 'pendiente', responsableIds: ['ana'], responsableId: 'ana', ...extra,
});
const datos = ({ entregable = {}, borrador = {}, revision = {} } = {}) => ({
  proyectos: [{
    id: 'p1', nombre: 'Estudio', codigo: 'E-1', estado: 'ejecucion', deadline: '2027-03-31', etapas: [], insumos: [], controles: [], riesgos: [],
    entregables: [{ id: 'e1', nombre: 'Base limpia', fecha: '2027-01-08', estado: 'pendiente', microId: 'mi3', responsableIds: ['ana'], ...entregable }],
  }],
  macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Base limpia', inicio: '2027-01-04', fin: '2027-01-08', estado: 'en_curso', responsableIds: ['ana'] }],
  micros: [
    micro('mi1', 'Borrador', '2027-01-05', borrador),
    micro('mi2', 'Revisión', '2027-01-06', { predecesoraClave: 'micro:mi1', responsableIds: ['yo'], responsableId: 'yo', ...revision }),
    micro('mi3', 'Envío', '2027-01-08', { predecesoraClave: 'micro:mi2', responsableIds: ['yo'], responsableId: 'yo' }),
  ],
  responsables: [{ id: 'ana', nombre: 'Ana' }, { id: 'yo', nombre: 'Yo' }],
  eventos: [], bitacora: [], ajustes: { miResponsableId: 'yo' },
});
const ctx = { canal: 'interfaz', hoy: HOY, ahora: `${HOY}T15:00:00.000Z` };
const enviar = [{ op: 'entregable.cambiar_estado', args: { proyectoId: 'p1', entregableId: 'e1', estado: 'entregado' } }];
const falta = (d) => faltaParaEnviar(d, 'p1', d.proyectos[0].entregables[0]);
const estados = (d) => d.micros.map((m) => m.estado);

test('sin borrador ni visto bueno no se marca enviado, y dice qué falta', () => {
  const d = datos();
  assert.deepEqual(falta(d), ['borrador', 'visto_bueno']);
  const res = aplicarLote(d, enviar, ctx);
  assert.equal(res.ok, false);
  assert.match(res.errores.join(), /Faltan el borrador y el visto bueno de "Base limpia"/);
});

test('con el borrador listo todavía falta el visto bueno', () => {
  const d = datos({ borrador: { estado: 'hecha' } });
  assert.equal(textoFaltaParaEnviar(falta(d)), 'Falta el visto bueno');
  assert.equal(aplicarLote(d, enviar, ctx).ok, false);
});

test('con visto bueno se envía y se cierran los pasos que quedaban', () => {
  const aprobado = pasarEntregableA({ proyectoId: 'p1', entregableId: 'e1', estado: 'aprobado' })(datos());
  assert.deepEqual(estados(aprobado), ['hecha', 'hecha', 'en_curso']);
  const res = aplicarLote(aprobado, enviar, ctx);
  assert.equal(res.ok, true);
  assert.deepEqual(estados(res.datos), ['hecha', 'hecha', 'hecha']);
  assert.equal(res.datos.macros[0].estado, 'hecha');
});

test('una versión abierta o devuelta no se envía aunque la revisión del plan esté hecha', () => {
  const ronda = { n: 1, enviadoPor: 'ana', enviadoEn: '2027-01-06T15:00:00.000Z' };
  const hechas = { borrador: { estado: 'hecha' }, revision: { estado: 'hecha' } };
  assert.deepEqual(falta(datos({ ...hechas, entregable: { estado: 'en_revision', rondas: [ronda] } })), ['visto_bueno']);
  const devuelta = { ...ronda, resultado: 'comentarios', comentarios: 'Ajustar', cerradaEn: '2027-01-07T15:00:00.000Z' };
  assert.deepEqual(falta(datos({ ...hechas, entregable: { estado: 'en_curso', rondas: [devuelta] } })), ['visto_bueno']);
});

test('un entregable sin borrador ni revisión en su plan se marca de un toque', () => {
  const d = datos({ entregable: { microId: null } });
  assert.deepEqual(falta(d), []);
  assert.equal(aplicarLote(d, enviar, ctx).ok, true);
});

test('cerrar solo el envío desde lo atrasado no salta el visto bueno; marcar los tres, sí cuenta', () => {
  const resolver = (ids) => [{ op: 'vencidos.resolver', args: { items: ids.map((id) => ({ tipo: 'micro', id, accion: 'hecha' })), cerrarEntregables: true } }];
  assert.equal(aplicarLote(datos(), resolver(['mi3']), ctx).ok, false);
  assert.equal(aplicarLote(datos(), resolver(['mi1', 'mi2', 'mi3']), ctx).ok, true);
});
