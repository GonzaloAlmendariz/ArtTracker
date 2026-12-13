import test from 'node:test';
import assert from 'node:assert/strict';
import { MAXIMO_PESTANAS, pestanasDeBarra, RUTA_ESCRIBIR_NOTA, seccionesDelPanel } from './barra-telefono.js';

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

test('el aviso de urgentes va solo en Hoy y solo si hay', () => {
  const p = pestanasDeBarra(grupos, null, { total: 3 });
  assert.equal(p.find((x) => x.id === 'hoy').aviso.total, 3);
  assert.equal(p.find((x) => x.id === 'notas').aviso, null);
  assert.equal(pestanasDeBarra(grupos, null, { total: 0 })[0].aviso, null);
});

test('el panel lista lugares con ruta y deja fuera los modos y lo que pide proyecto', () => {
  const panel = seccionesDelPanel(grupos, 'panorama:vista-general');
  assert.deepEqual(panel.map((g) => g.id), ['hoy', 'proyectos']);
  assert.deepEqual(panel[1].items.map((i) => i.titulo), ['Todos los proyectos']);
  assert.equal(panel[1].items[0].activo, true);
});

test('Escribir nota abre el editor de la Bitácora, como la paleta', () => {
  assert.match(RUTA_ESCRIBIR_NOTA, /^\/gestion-area\/bitacora\?.*escribir=1/);
});
