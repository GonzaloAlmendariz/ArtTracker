import test from 'node:test';
import assert from 'node:assert/strict';
import { entregaEnRiesgo, entregasPorMarcar, faltaMarcarEntregas, fechasNuevas } from './entregas-al-cliente.js';
import { aplicar } from './operaciones/index.js';

const HOY = '2026-12-14';
const base = (clase) => ({
  proyectos: [{ id: 'p', nombre: 'Estudio', estado: 'ejecucion', entregables: [
    { id: 'inf', nombre: 'Informe', fecha: '2026-12-16', estado: 'pendiente', macroId: 'c', ...(clase ? { clase } : {}) },
    { id: 'base', nombre: 'Base', fecha: '2026-12-11', estado: 'pendiente', macroId: 'b' },
    { id: 'plan', nombre: 'Plan', fecha: '2026-12-01', estado: 'entregado' },
  ], etapas: [] }],
  macros: [
    { id: 'a', proyectoId: 'p', nombre: 'Revisión', inicio: '2026-12-07', fin: '2026-12-09', estado: 'en_curso' },
    { id: 'b', proyectoId: 'p', nombre: 'Limpieza', inicio: '2026-12-10', fin: '2026-12-11', estado: 'pendiente', predecesoraClave: 'macro:a' },
    { id: 'c', proyectoId: 'p', nombre: 'Redacción', inicio: '2026-12-14', fin: '2026-12-16', estado: 'pendiente', predecesoraClave: 'macro:b' },
  ],
  micros: [], responsables: [], bitacora: [], cambios: [], ajustes: {},
});

test('se pregunta una vez: mientras nada esté marcado', () => {
  const d = base();
  assert.equal(faltaMarcarEntregas(d.proyectos[0]), true);
  assert.deepEqual(entregasPorMarcar(d.proyectos[0]).map((e) => e.id), ['base', 'inf']);
  const pedir = (entregableIds) => aplicar(d, { op: 'entregable.marcar_al_cliente', args: { proyectoId: 'p', entregableIds } }, { canal: 'interfaz', hoy: HOY });
  const una = pedir(['inf']);
  assert.ok(una.ok, JSON.stringify(una));
  assert.deepEqual(una.datos.proyectos[0].entregables.map((e) => e.clase), ['cliente', 'interno', undefined]);
  assert.equal(faltaMarcarEntregas(una.datos.proyectos[0]), false);
  assert.equal(faltaMarcarEntregas(pedir([]).datos.proyectos[0]), false);
  assert.equal(pedir(['otra']).ok, false);
});

test('dice la entrega al cliente que ya no llega, cuánto y por qué', () => {
  assert.equal(entregaEnRiesgo(base(), base().proyectos[0], HOY), null, 'sin marcar no avisa');
  const d = base('cliente');
  const r = entregaEnRiesgo(d, d.proyectos[0], HOY);
  assert.equal(r.nombre, 'Informe');
  assert.equal(r.causa.nombre, 'Revisión');
  assert.equal(r.tarde, 3);
  assert.equal(r.probable, '2026-12-21');
});

test('las fechas nuevas corren lo que sigue y el aviso desaparece', () => {
  const d = base('cliente');
  const copia = structuredClone(d);
  const r = fechasNuevas(d, d.proyectos[0], entregaEnRiesgo(d, d.proyectos[0], HOY), HOY);
  assert.deepEqual(d, copia, 'no toca el plan');
  assert.deepEqual(r.datos.macros.map((m) => m.fin), ['2026-12-14', '2026-12-16', '2026-12-21']);
  assert.equal(r.datos.proyectos[0].entregables[0].fecha, '2026-12-21');
  assert.equal(entregaEnRiesgo(r.datos, r.datos.proyectos[0], HOY), null);
});

test('las micros se corren con su macro, y lo hecho se queda', () => {
  const d = base('cliente');
  d.micros = [
    { id: 'x', macroId: 'c', proyectoId: 'p', nombre: 'Borrador', fecha: '2026-12-15', dias: 1, estado: 'pendiente' },
    { id: 'y', macroId: 'a', proyectoId: 'p', nombre: 'Lectura', fecha: '2026-12-07', dias: 1, estado: 'hecha' },
  ];
  const r = fechasNuevas(d, d.proyectos[0], entregaEnRiesgo(d, d.proyectos[0], HOY), HOY);
  assert.deepEqual(r.datos.micros.map((m) => m.fecha), ['2026-12-18', '2026-12-07']);
  assert.ok(r.datos.micros[0].fecha >= r.datos.macros[2].inicio);
});
