import test from 'node:test';
import assert from 'node:assert/strict';
import {
  avanceDeActividad, avanceDePersona, avanceParaBarra, fraccionDeActividad, semanaDe,
} from './avance.js';

const pasos = (marcados, total) => Array.from({ length: total }, (_, i) => ({ id: `p${i}`, texto: `Paso ${i + 1}`, hecho: i < marcados }));

test('una actividad hecha cuenta entera y una sin nada marcado no se mide', () => {
  assert.equal(avanceDeActividad({ estado: 'hecha' }), 100);
  assert.equal(avanceDeActividad({ estado: 'en_curso' }), null);
  assert.equal(avanceDeActividad({ estado: 'pendiente', noAplica: true }), null);
});

test('los pasos marcados dan la parte hecha', () => {
  assert.equal(avanceDeActividad({ estado: 'en_curso', pasos: pasos(1, 4) }), 25);
  assert.equal(avanceDeActividad({ estado: 'pendiente', pasos: pasos(0, 3) }), 0);
});

test('una macro avanza por sus micros; una micro sin marcar suma cero', () => {
  const macro = { id: 'm1', estado: 'en_curso' };
  const data = {
    micros: [
      { id: 'a', macroId: 'm1', estado: 'hecha' },
      { id: 'b', macroId: 'm1', estado: 'en_curso', pasos: pasos(1, 2) },
      { id: 'c', macroId: 'm1', estado: 'pendiente' },
      { id: 'd', macroId: 'm1', estado: 'pendiente', noAplica: true },
      { id: 'e', macroId: 'otra', estado: 'hecha' },
    ],
  };
  assert.equal(avanceDeActividad(macro, 'macro', { data }), 50);
  assert.equal(fraccionDeActividad({ id: 'm1', estado: 'hecha' }, 'macro', { data }), 1);
  // Sin micros, la macro se mide por sus propios pasos.
  assert.equal(avanceDeActividad({ id: 'm2', pasos: pasos(3, 4) }, 'macro', { data }), 75);
});

test('la barra solo se rellena a medio camino', () => {
  assert.equal(avanceParaBarra(null), null);
  assert.equal(avanceParaBarra(0), null);
  assert.equal(avanceParaBarra(100), null);
  assert.equal(avanceParaBarra(40), 40);
});

test('la semana va de lunes a domingo', () => {
  assert.deepEqual(semanaDe('2026-12-16'), { desde: '2026-12-14', hasta: '2026-12-20' });
});

test('avance de una persona: sus productos y lo que termina esta semana', () => {
  const data = {
    proyectos: [
      {
        id: 'p1', nombre: 'Estudio', estado: 'activo', entregables: [
          { id: 'e1', nombre: 'Instrumento', estado: 'entregado', responsableId: 'r1' },
          { id: 'e2', nombre: 'Base', estado: 'pendiente', fecha: '2026-12-30', responsableId: 'r1', rondas: [{ n: 1, enviadoEn: '2026-12-10T10:00:00Z' }] },
          { id: 'e3', nombre: 'Informe', estado: 'pendiente', fecha: '2027-01-15', responsableId: 'r1' },
          { id: 'e4', nombre: 'De otra persona', estado: 'pendiente', responsableId: 'r2' },
        ],
      },
      { id: 'p2', nombre: 'Pausado', estado: 'pausado', entregables: [{ id: 'e5', estado: 'pendiente', responsableId: 'r1' }] },
    ],
    macros: [
      { id: 'm1', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-12-01', fin: '2026-12-18', estado: 'hecha', responsableId: 'r1' },
      { id: 'm2', proyectoId: 'p1', nombre: 'Análisis', inicio: '2026-12-10', fin: '2026-12-20', estado: 'en_curso', responsableId: 'r1' },
      { id: 'm3', proyectoId: 'p1', nombre: 'Informe', inicio: '2026-12-21', fin: '2026-12-30', estado: 'pendiente', responsableId: 'r1' },
      { id: 'm4', proyectoId: 'p2', nombre: 'Pausada', inicio: '2026-12-10', fin: '2026-12-17', estado: 'pendiente', responsableId: 'r1' },
    ],
    micros: [
      { id: 'u1', proyectoId: 'p1', macroId: 'm2', nombre: 'Revisar', fecha: '2026-12-16', dias: 1, estado: 'pendiente', responsableId: 'r2' },
    ],
  };
  const avance = avanceDePersona(data, 'r1', '2026-12-16');
  assert.equal(avance.productos.total, 3);
  assert.equal(avance.productos.listos, 1);
  assert.equal(avance.productos.enRevision, 1);
  assert.deepEqual({ hechas: avance.semana.hechas, total: avance.semana.total }, { hechas: 1, total: 2 });
  assert.equal(avanceDePersona(data, null, '2026-12-16').productos.total, 0);
});

test('una macro con sus pasos completos y micros abiertas no llega a 100', async () => {
  const { fraccionDeActividad } = await import('./avance.js');
  const macro = { id: 'm', estado: 'en_curso', pasos: [{ id: 'a', texto: 'x', hecho: true }] };
  const micros = [{ id: 'u1', macroId: 'm', estado: 'hecha' }, { id: 'u2', macroId: 'm', estado: 'pendiente' }];
  assert.equal(fraccionDeActividad(macro, 'macro', { micros }), 0.5);
});
