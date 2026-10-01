import test from 'node:test';
import assert from 'node:assert/strict';
import { entregablesPorPlan } from './entregables-plan.js';

const plan = () => ({
  etapas: [{ id: 'f1', nombre: 'Planificación' }, { id: 'f2', nombre: 'Ejecución' }],
  macros: [
    { id: 'm-campo', etapaId: 'f2', nombre: 'Trabajo de campo', inicio: '2026-10-01', fin: '2026-10-20' },
    { id: 'm-instrumento', etapaId: 'f1', nombre: 'Instrumento', inicio: '2026-09-10', fin: '2026-09-25' },
    { id: 'm-informe', etapaId: 'f2', nombre: 'Informe', inicio: '2026-09-28', fin: '2026-10-30' },
    { id: 'm-suelta', etapaId: null, nombre: 'Coordinación', inicio: '2026-09-01', fin: '2026-12-01' },
  ],
  micros: [
    { id: 'mi-piloto', macroId: 'm-campo', nombre: 'Piloto', fecha: '2026-10-02', dias: 2 },
    { id: 'mi-calidad', macroId: 'm-campo', nombre: 'Control de calidad', fecha: '2026-10-08', dias: 1 },
  ],
  entregables: [
    { id: 'e-base', nombre: 'Base final', fecha: '2026-10-20', macroId: 'm-campo' },
    { id: 'e-calidad', nombre: 'Reporte de calidad', fecha: '2026-10-08', microId: 'mi-calidad' },
    { id: 'e-piloto', nombre: 'Informe del piloto', fecha: '2026-10-03', microId: 'mi-piloto' },
    { id: 'e-cuestionario', nombre: 'Cuestionario', fecha: '2026-09-25', macroId: 'm-instrumento' },
    { id: 'e-avance', nombre: 'Avance del informe', fecha: '2026-10-05' },
    { id: 'e-informe', nombre: 'Informe final', fecha: '2026-10-30', macroId: 'm-informe' },
    { id: 'e-acta', nombre: 'Acta', fecha: '2026-11-01', macroId: 'm-suelta' },
    { id: 'e-huerfano', nombre: 'Huérfano', fecha: '2026-10-01', microId: 'mi-borrada' },
  ],
});

test('los entregables se ordenan por fase y, dentro, por la macro o micro de la que salen', () => {
  const secciones = entregablesPorPlan(plan());
  assert.deepEqual(secciones.map((s) => s.etapa?.nombre ?? s.clave), ['Planificación', 'Ejecución', 'sin-fase', 'sin-actividad']);
  const ejecucion = secciones[1];
  // La macro que empieza antes va primero; la macro va antes que sus micros.
  assert.deepEqual(ejecucion.grupos.map((g) => `${g.tipo}:${g.actividad.nombre}`),
    ['macro:Informe', 'macro:Trabajo de campo', 'micro:Piloto', 'micro:Control de calidad']);
  assert.deepEqual(secciones[2].grupos.map((g) => g.actividad.nombre), ['Coordinación']);
  // Sin actividad, o con una actividad que ya no existe: al final, por fecha.
  assert.equal(secciones[3].sinActividad, true);
  assert.deepEqual(secciones[3].grupos[0].entregables.map((e) => e.id), ['e-huerfano', 'e-avance']);
  // Nada se pierde ni se repite.
  const ids = secciones.flatMap((s) => s.grupos.flatMap((g) => g.entregables.map((e) => e.id)));
  assert.equal(ids.length, plan().entregables.length);
  assert.equal(new Set(ids).size, ids.length);
});

test('sin entregables no hay secciones', () => {
  assert.deepEqual(entregablesPorPlan({ etapas: [], macros: [], micros: [], entregables: [] }), []);
  assert.deepEqual(entregablesPorPlan({}), []);
});

test('una serie va en un solo grupo, con sus entregas en orden', () => {
  const datos = plan();
  datos.micros.push(
    { id: 'mi-s2', macroId: 'm-campo', nombre: 'Reporte de avance, semana 2', fecha: '2026-10-16', dias: 1 },
    { id: 'mi-s1', macroId: 'm-campo', nombre: 'Reporte de avance, semana 1', fecha: '2026-10-09', dias: 1 },
  );
  datos.entregables.push(
    { id: 'e-s2', nombre: 'Reporte de avance, semana 2', fecha: '2026-10-16', microId: 'mi-s2' },
    { id: 'e-s1', nombre: 'Reporte de avance, semana 1', fecha: '2026-10-09', microId: 'mi-s1' },
  );
  const ejecucion = entregablesPorPlan(datos)[1];
  const serie = ejecucion.grupos.find((g) => g.tipo === 'serie');
  assert.equal(serie.actividad.nombre, 'Reporte de avance, cada semana');
  assert.deepEqual(serie.entregables.map((e) => e.id), ['e-s1', 'e-s2']);
  assert.deepEqual(ejecucion.grupos.map((g) => g.tipo), ['macro', 'macro', 'micro', 'micro', 'serie']);
});
