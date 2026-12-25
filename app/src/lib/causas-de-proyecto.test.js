import test from 'node:test';
import assert from 'node:assert/strict';
import { avisosDelEquipo, causasDeProyecto, textoDeCausas } from './causas-de-proyecto.js';
import { gruposDeCartera, resumenOperativo } from './resumen-operativo.js';

const HOY = '2026-12-22';
const base = (extra = {}) => ({
  ajustes: { miResponsableId: 'r0' }, eventos: [], bitacora: [],
  responsables: [{ id: 'r1', nombre: 'Persona Uno', estado: 'activo' }, { id: 'r2', nombre: 'Persona Dos', estado: 'activo' }],
  proyectos: [{ id: 'p1', nombre: 'Estudio', estado: 'ejecucion', deadline: '2027-03-01', etapaEstudio: 'campo', responsableIds: ['r1'], entregables: [], etapas: [], riesgos: [], controles: [], ...extra }],
  macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Diseño', inicio: '2026-12-01', fin: '2026-12-10', estado: 'en_curso' }],
  micros: [{ id: 'mi1', proyectoId: 'p1', macroId: 'm1', nombre: 'Borrador', fecha: '2026-12-09', dias: 2, estado: 'pendiente' }],
});

test('dice qué venció y cuándo; el paso cubre a su macro', () => {
  const data = base();
  const causas = causasDeProyecto(data, data.proyectos[0], HOY);
  assert.equal(textoDeCausas(causas), 'Borrador de Diseño terminaba el 10 dic');
});

test('una entrega vencida va primero y no se repite con su actividad', () => {
  const data = base({ entregables: [{ id: 'e1', nombre: 'Instrumento', fecha: '2026-12-20', estado: 'pendiente', microId: 'mi1' }] });
  data.macros.push({ id: 'm2', proyectoId: 'p1', nombre: 'Muestra', inicio: '2026-12-01', fin: '2026-12-15', estado: 'pendiente' });
  assert.equal(textoDeCausas(causasDeProyecto(data, data.proyectos[0], HOY)), 'Instrumento vencía el 20 dic. 1 atraso más');
});

test('lo que espera a alguien cuenta solo cuando su respuesta ya debía llegar', () => {
  const data = base();
  data.micros[0].espera = { de: 'Lucía', que: 'la base', desde: '2026-12-01' };
  assert.equal(textoDeCausas(causasDeProyecto(data, data.proyectos[0], HOY)), null);
  data.micros[0].espera.hasta = '2026-12-18';
  assert.equal(textoDeCausas(causasDeProyecto(data, data.proyectos[0], HOY)), 'Falta la respuesta de Lucía desde el 18 dic');
});

test('"Trabada" sube el proyecto sin cambiar su estado; una respuesta nueva manda', () => {
  const data = { ...base(), macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Diseño', inicio: '2026-12-01', fin: '2027-01-30', estado: 'en_curso' }], micros: [] };
  const r = (semana, estado, personaId = 'r1') => ({ semana, proyectoId: 'p1', personaId, estado, nota: 'Falta la base' });
  data.respuestasSemana = [r('2026-12-14', 'trabada')];
  const [p] = resumenOperativo(data, { hoy: HOY }).proyectos;
  assert.equal(p.trabado, true);
  assert.equal(gruposDeCartera([p])[0].id, 'atencion');
  assert.notEqual(p.salud.nivel, 'pausa');
  data.respuestasSemana = [r('2026-12-14', 'trabada'), r('2026-12-21', 'bien'), r('2026-12-21', 'dudas', 'r2')];
  assert.deepEqual(avisosDelEquipo(data, 'p1', HOY).map((a) => [a.personaId, a.estado]), [['r2', 'dudas']]);
  data.respuestasSemana = [r('2026-12-07', 'trabada')];
  assert.deepEqual(avisosDelEquipo(data, 'p1', HOY), []);
});
