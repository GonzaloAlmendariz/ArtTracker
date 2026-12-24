import test from 'node:test';
import assert from 'node:assert/strict';
import { cambiarDeProyecto, gruposFueraDeBarra, herramientasDelPanel, MAXIMO_PESTANAS, pestanasDeBarra, proyectosDelPanel, RUTA_ESCRIBIR_NOTA, TOPE_PROYECTOS } from './barra-telefono.js';

const grupos = [
  { id: 'hoy', titulo: 'Hoy', corto: 'Hoy', path: '/panorama/hoy', conAviso: true, secciones: [{ id: 'panorama:hoy', titulo: 'Prioridades', to: '/panorama/hoy' }] },
  { id: 'proyectos', titulo: 'Proyectos', corto: 'Proyectos', path: '/panorama/vista-general', secciones: [
    { id: 'proyectos:ficha', titulo: 'Resumen', to: null, deProyecto: true },
    { id: 'proyectos:cronograma', titulo: 'Gantt', to: '/x', soloPestana: true },
    { id: 'panorama:vista-general', titulo: 'Todos los proyectos', to: '/panorama/vista-general' },
  ] },
  { id: 'notas', titulo: 'Notas', corto: 'Notas', path: '/gestion-area/bitacora', secciones: [] },
  { id: 'calendario', titulo: 'Calendario', corto: 'Calendario', path: '/calendario/calendario', secciones: [] },
  { id: 'equipo', titulo: 'Equipo', corto: 'Equipo', path: '/equipo/integrantes', secciones: [] },
];

test('la barra lleva los cinco grupos, Equipo incluido', () => {
  const p = pestanasDeBarra(grupos, 'notas');
  assert.deepEqual(p.map((x) => x.id), ['hoy', 'proyectos', 'notas', 'calendario', 'equipo']);
  assert.equal(p.filter((x) => x.activo).length, 1);
  assert.equal(p.find((x) => x.activo).id, 'notas');
});

test('sin Equipo (módulo apagado) quedan cuatro, y nunca más de cinco', () => {
  assert.equal(pestanasDeBarra(grupos.filter((g) => g.id !== 'equipo')).length, 4);
  assert.equal(pestanasDeBarra([...grupos, { id: 'extra', titulo: 'Extra', path: '/e' }]).length, MAXIMO_PESTANAS);
});

test('el grupo que no cabe en la barra sale en el panel, sin repetir los demás', () => {
  const conChat = [...grupos.slice(0, 3), { id: 'chat', titulo: 'Chat', path: '/equipo/chat' }, ...grupos.slice(3)];
  assert.deepEqual(gruposFueraDeBarra(conChat, 'equipo'), [{ id: 'equipo', titulo: 'Equipo', to: '/equipo/integrantes', activo: true }]);
  assert.deepEqual(gruposFueraDeBarra(grupos), []);
});

test('el aviso de urgentes va solo en Hoy y solo si hay', () => {
  const p = pestanasDeBarra(grupos, null, { total: 3 });
  assert.equal(p.find((x) => x.id === 'hoy').aviso.total, 3);
  assert.equal(p.find((x) => x.id === 'notas').aviso, null);
  assert.equal(pestanasDeBarra(grupos, null, { total: 0 })[0].aviso, null);
});

test('el panel no repite: lleva proyectos y herramientas, no grupos ni pestañas', () => {
  const herramientas = herramientasDelPanel({ conPersonas: false });
  const nombres = herramientas.map((h) => h.titulo);
  const enBarraOPestanas = grupos.flatMap((g) => [g.titulo, ...g.secciones.map((s) => s.titulo)]);
  assert.equal(nombres.some((n) => enBarraOPestanas.includes(n)), false);
  assert.equal(nombres.includes('Ajustes'), false);
  assert.deepEqual(herramientas.map((h) => h.id), []);
  assert.deepEqual(herramientasDelPanel({ conPersonas: true }).map((h) => h.id), ['personas']);
});

test('los proyectos del panel: fijados primero, luego activos, con tope y el abierto siempre', () => {
  const p = (id, extra = {}) => ({ id, nombre: id.toUpperCase(), fase: 'en-curso', ...extra });
  const proyectos = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => p(id));
  const { fijados, activos } = proyectosDelPanel({ proyectos, fijados: ['c'], recientes: ['h', 'g'] });
  assert.deepEqual(fijados.map((x) => x.id), ['c']);
  assert.equal(fijados.length + activos.length, TOPE_PROYECTOS);
  assert.deepEqual(activos.slice(0, 2).map((x) => x.id), ['h', 'g']);
  const conAbierto = proyectosDelPanel({ proyectos, fijados: ['c'], recientes: ['h', 'g'], proyecto: proyectos[5] });
  assert.ok([...conAbierto.fijados, ...conAbierto.activos].some((x) => x.id === 'f'));
});

test('Escribir nota abre el editor de la Bitácora, como la paleta', () => {
  assert.match(RUTA_ESCRIBIR_NOTA, /^\/gestion-area\/bitacora\?modo=escribir$/);
});

test('cambiar de proyecto: el abierto aparte y el que se acaba de dejar, primero', () => {
  const p = (id, extra = {}) => ({ id, nombre: id.toUpperCase(), fase: 'en-curso', ...extra });
  const proyectos = [p('a'), p('b'), p('c'), p('d')];
  const ids = (r) => r.otros.map((x) => x.id);
  const enA = cambiarDeProyecto({ proyectos, proyecto: proyectos[0], fijados: ['d'], recientes: ['a', 'c'] });
  assert.equal(enA.abierto.id, 'a');
  assert.deepEqual(ids(enA), ['c', 'd', 'b']);
  // De A a B: A queda primero. De vuelta en A, B queda primero.
  assert.deepEqual(ids(cambiarDeProyecto({ proyectos, proyecto: proyectos[1], fijados: ['d'], recientes: ['b', 'a', 'c'] })), ['a', 'c', 'd']);
  assert.deepEqual(ids(cambiarDeProyecto({ proyectos, proyecto: proyectos[0], fijados: ['d'], recientes: ['a', 'b', 'c'] })), ['b', 'c', 'd']);
  // La navegación llega un instante antes que la lista de recientes: el orden no cambia.
  assert.deepEqual(ids(cambiarDeProyecto({ proyectos, proyecto: proyectos[1], fijados: ['d'], recientes: ['a', 'c'] })), ['a', 'c', 'd']);
  assert.equal(cambiarDeProyecto({ proyectos }).abierto, null);
});

test('con más proyectos que lugares: dice cuántos faltan y los que tienen algo vencido entran siempre', () => {
  const proyectos = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, nombre: `P${String(i).padStart(2, '0')}`, estado: 'ejecucion' }));
  const recientes = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5'];
  const lista = proyectosDelPanel({ proyectos, recientes, conAtraso: new Set(['p11']) });
  assert.deepEqual(lista.activos.map((p) => p.id), ['p0', 'p1', 'p2', 'p3', 'p4', 'p11']);
  assert.equal(lista.masProyectos, 6);
  assert.equal(proyectosDelPanel({ proyectos: proyectos.slice(0, 6) }).masProyectos, 0);
});
