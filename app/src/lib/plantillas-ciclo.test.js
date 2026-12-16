import test from 'node:test';
import assert from 'node:assert/strict';
import { aplicarPlantilla, entregablesDeMacro, planDePlantilla } from './constructor-cronograma.js';
import {
  PLANTILLA_CICLO_POR_DEFECTO, cicloComoPlantilla, guardarPlantillaCiclo, normalizarPlantillaCiclo,
  plantillasCicloDe, quitarPlantillaCiclo,
} from './plantillas-ciclo.js';
import { requisitoDeActividad } from './aprobacion-final.js';

// 2026-10-05 es lunes.
const vacio = () => ({
  proyectos: [{ id: 'p1', nombre: 'Estudio', codigo: 'EST', estado: 'activo', etapas: [], entregables: [], riesgos: [], controles: [], controlHistorial: [] }],
  macros: [], micros: [], bitacora: [], eventos: [],
  responsables: [{ id: 'r1', nombre: 'Persona Uno', iniciales: 'PU', estado: 'activo' }],
  catalogos: { categorias: [] },
});

test('sin plantillas guardadas vale la de partida: nueve pasos y carpetas 1 a 5', () => {
  const [ciclo] = plantillasCicloDe(vacio());
  assert.equal(ciclo.pasos.length, 9);
  assert.deepEqual([...new Set(ciclo.pasos.map((p) => p.carpeta).filter((c) => c != null))].sort(), [1, 2, 3, 4, 5]);
  assert.equal(ciclo.pasos.find((p) => p.id === 'campo').esperaA, 'instrumento');
  // Una lista vacía guardada a propósito no trae la de partida.
  assert.deepEqual(plantillasCicloDe({ catalogos: { plantillasCiclo: [] } }), []);
});

test('normalizar limpia pasos, ids repetidos, carpetas, enlaces y esperas inválidas', () => {
  const limpia = normalizarPlantillaCiclo({
    nombre: '  Mi ciclo ',
    pasos: [
      { nombre: 'Uno', dias: 0, carpeta: 7, enlace: 'https://ejemplo.org/x', entregables: ['A', ''] },
      { nombre: 'Uno', dias: 500, carpeta: 150, enlace: 'javascript:alert(1)', esperaA: 'uno' },
      { nombre: 'Tres', esperaA: 'no-existe' },
      { nombre: '' },
    ],
  });
  assert.equal(limpia.id, 'mi-ciclo');
  assert.deepEqual(limpia.pasos.map((p) => p.id), ['uno', 'uno-2', 'tres']);
  assert.equal(limpia.pasos[0].dias, 1);
  assert.equal(limpia.pasos[0].carpeta, 7);
  assert.equal(limpia.pasos[0].enlace, 'https://ejemplo.org/x');
  assert.deepEqual(limpia.pasos[0].entregables, ['A']);
  assert.equal(limpia.pasos[1].dias, 120);
  assert.equal(limpia.pasos[1].carpeta, undefined);
  assert.equal(limpia.pasos[1].enlace, undefined);
  assert.equal(limpia.pasos[1].esperaA, 'uno');
  assert.equal(limpia.pasos[2].esperaA, undefined);
  assert.equal(normalizarPlantillaCiclo({ nombre: 'Sin pasos', pasos: [] }), null);
});

test('el ciclo se arma por fases y cuenta sus entregables', () => {
  const plantilla = cicloComoPlantilla(PLANTILLA_CICLO_POR_DEFECTO);
  assert.deepEqual(plantilla.fases.map((f) => f.nombre), ['Diseño', 'Preparación del campo', 'Trabajo de campo', 'Procesamiento', 'Informe y cierre']);
  const plan = planDePlantilla(plantilla, '2026-10-05');
  assert.equal(plan.macros, 9);
  assert.equal(plan.entregables, 3);
  assert.equal(plan.inicio, '2026-10-05');
  // Encajado en una fecha final más corta.
  const corto = planDePlantilla(plantilla, '2026-10-05', { hasta: '2026-11-13' });
  assert.equal(corto.encajado, true);
  assert.ok(corto.fin <= '2026-11-13');
});

test('aplicar el ciclo crea macros con carpeta, entregables en su carpeta y campo esperando al instrumento', () => {
  const plantilla = cicloComoPlantilla(PLANTILLA_CICLO_POR_DEFECTO);
  const d = aplicarPlantilla({ plantilla, proyectoId: 'p1', inicio: '2026-10-05', responsableIds: ['r1'] })(vacio());
  const proyecto = d.proyectos[0];
  assert.equal(proyecto.etapas.length, 5);
  assert.equal(d.macros.length, 9);
  const instrumento = d.macros.find((m) => m.nombre === 'Instrumento');
  assert.equal(instrumento.carpeta, 2);
  assert.equal(d.macros.find((m) => m.nombre === 'Cierre').carpeta, undefined);
  assert.deepEqual(proyecto.entregables.map((e) => [e.nombre, e.carpeta]), [['Instrumento aprobado', 2], ['Base final', 4], ['Informe final', 5]]);
  const campo = d.macros.find((m) => m.nombre === 'Campo');
  const aprobado = proyecto.entregables.find((e) => e.nombre === 'Instrumento aprobado');
  assert.deepEqual(campo.esperaAprobacion, { entregableId: aprobado.id });
  assert.equal(requisitoDeActividad(d, campo).aviso, 'Falta aprobar «Instrumento aprobado»');
  // Cada paso va después del anterior.
  assert.ok(d.macros.slice(1).every((m) => m.predecesoraClave));
});

test('se pueden quitar entregables antes de aplicar; sin el del instrumento, campo no espera', () => {
  const plantilla = cicloComoPlantilla(PLANTILLA_CICLO_POR_DEFECTO);
  const claves = plantilla.fases.flatMap((f) => f.macros.flatMap(entregablesDeMacro));
  assert.deepEqual(claves.map((c) => c.clave), ['instrumento:0', 'limpieza:0', 'entregables:0']);
  const d = aplicarPlantilla({ plantilla, proyectoId: 'p1', inicio: '2026-10-05', sinEntregables: ['instrumento:0'] })(vacio());
  assert.deepEqual(d.proyectos[0].entregables.map((e) => e.nombre), ['Base final', 'Informe final']);
  assert.equal(d.macros.find((m) => m.nombre === 'Campo').esperaAprobacion, undefined);
});

test('las plantillas de cronograma de siempre siguen igual', () => {
  const d = aplicarPlantilla({ plantillaId: 'encuesta', proyectoId: 'p1', inicio: '2026-10-05' })(vacio());
  assert.equal(d.proyectos[0].entregables.length, 3);
  assert.ok(d.proyectos[0].entregables.every((e) => e.carpeta === undefined));
});

test('guardar y quitar plantillas en el catálogo', () => {
  let d = guardarPlantillaCiclo({ nombre: 'Cualitativo corto', pasos: [{ nombre: 'Guía', entregables: ['Guía aprobada'] }, { nombre: 'Entrevistas', esperaA: 'guia' }] })(vacio());
  assert.deepEqual(plantillasCicloDe(d).map((p) => p.id), ['ciclo-estudio', 'cualitativo-corto']);
  assert.equal(plantillasCicloDe(d)[1].pasos[1].esperaA, 'guia');
  // Reemplazo por id.
  d = guardarPlantillaCiclo({ id: 'cualitativo-corto', nombre: 'Cualitativo', pasos: [{ nombre: 'Guía' }] })(d);
  assert.equal(plantillasCicloDe(d)[1].nombre, 'Cualitativo');
  d = quitarPlantillaCiclo('ciclo-estudio')(d);
  assert.deepEqual(plantillasCicloDe(d).map((p) => p.id), ['cualitativo-corto']);
  assert.equal(guardarPlantillaCiclo({ nombre: '', pasos: [] })(d), d);
});

test('quitar el primer entregable de un paso con varios no pasa la espera al siguiente', () => {
  const plantilla = cicloComoPlantilla({ nombre: 'Ciclo', pasos: [
    { id: 'instrumento', nombre: 'Instrumento', entregables: ['Instrumento aprobado', 'Anexo'] },
    { id: 'campo', nombre: 'Campo', esperaA: 'instrumento' },
  ] });
  const sin = aplicarPlantilla({ plantilla, proyectoId: 'p1', inicio: '2026-10-05', sinEntregables: ['instrumento:0'] })(vacio());
  assert.deepEqual(sin.proyectos[0].entregables.map((e) => e.nombre), ['Anexo']);
  assert.equal(sin.macros.find((m) => m.nombre === 'Campo').esperaAprobacion, undefined);
  const con = aplicarPlantilla({ plantilla, proyectoId: 'p1', inicio: '2026-10-05' })(vacio());
  const primero = con.proyectos[0].entregables.find((e) => e.nombre === 'Instrumento aprobado');
  assert.deepEqual(con.macros.find((m) => m.nombre === 'Campo').esperaAprobacion, { entregableId: primero.id });
});

test('un paso de la plantilla de ciclo puede traer su lista para marcar', () => {
  const ciclo = normalizarPlantillaCiclo({ nombre: 'Corto', pasos: [{ nombre: 'Guía', dias: 3, pasos: ['  Borrador ', '', 'Aprobada'] }] });
  assert.deepEqual(ciclo.pasos[0].pasos, ['Borrador', 'Aprobada']);
  assert.deepEqual(cicloComoPlantilla(ciclo).fases[0].macros[0].pasos, ['Borrador', 'Aprobada']);
});
