import test from 'node:test';
import assert from 'node:assert/strict';
import { fechaDeReferencia, ordenarResumen, resumenOperativo } from './resumen-operativo.js';
import { guardarOrdenResumenOperativo, updMacro } from './mutators.js';

const base = () => ({
  ajustes: { miResponsableId: 'r1' },
  responsables: [{ id: 'r1', nombre: 'Gonzalo', estado: 'activo' }],
  proyectos: [
    {
      id: 'p-1', nombre: 'Encuesta', codigo: 'E1', estado: 'ejecucion', deadline: '2026-10-30', fechaAprobacion: '2026-06-01',
      etapaEstudio: 'campo', etapas: [], riesgos: [], controles: [], controlHistorial: [],
      entregables: [{ id: 'en-1', nombre: 'Informe', fecha: '2026-10-05', estado: 'en_curso', macroId: null, transiciones: [{ de: 'pendiente', a: 'en_curso', fecha: '2026-09-25' }] }],
      historialEtapasEstudio: [{ id: 'm1', desde: 'precampo', hacia: 'campo', fecha: '2026-09-24' }],
    },
    {
      id: 'p-2', nombre: 'Diagnóstico', codigo: 'D1', estado: 'ejecucion', deadline: '2026-12-15', fechaAprobacion: '2026-06-01',
      etapaEstudio: 'inicio', etapas: [], riesgos: [], controles: [], controlHistorial: [], entregables: [],
    },
  ],
  macros: [{ id: 'ma-1', proyectoId: 'p-1', nombre: 'Campo', inicio: '2026-09-20', fin: '2026-10-08', estado: 'en_curso' }],
  micros: [],
  bitacora: [
    { id: 'b-1', tipo: 'reunion', reunionId: 'r-1', proyectoId: 'p-1', fecha: '2026-09-21', texto: '**Estado:** Campo arrancó bien' },
  ],
  eventos: [],
});

test('cuenta desde la última reunión de estatus anterior a hoy; sin reuniones, una semana', () => {
  assert.deepEqual(fechaDeReferencia(base(), '2026-09-28'), { desde: '2026-09-21', origen: 'reunion', reunionId: 'r-1' });
  assert.equal(fechaDeReferencia({ ...base(), bitacora: [] }, '2026-09-28').desde, '2026-09-21');
  assert.equal(fechaDeReferencia({ ...base(), bitacora: [] }, '2026-09-28').origen, 'semana');
});

test('por proyecto: frase, lo que pasó (con motivo), lo que viene y lo conversado', () => {
  const data = updMacro('ma-1', { fin: '2026-10-10' }, { motivo: 'Lluvias' })(base());
  const resumen = resumenOperativo(data, { hoy: '2026-09-28' });
  const encuesta = resumen.proyectos.find((p) => p.proyectoId === 'p-1');
  assert.match(encuesta.frase, /En campo, \d+ % de avance/);
  assert.match(encuesta.frase, /Cierra el 30 oct, en 32 días\./);
  const textos = encuesta.paso.items.map((h) => h.texto);
  assert.ok(textos.includes('Pasó a la etapa Campo'));
  assert.ok(textos.some((t) => t.startsWith('«Informe» pasó a en curso')));
  const movida = encuesta.paso.items.find((h) => h.tipo === 'fecha');
  assert.match(movida.texto, /Se movió «Campo»: fin del 8 oct al 10 oct/);
  assert.equal(movida.detalle, 'Motivo: Lluvias');
  assert.equal(encuesta.paso.conversado.texto, 'Campo arrancó bien');
  assert.deepEqual(encuesta.viene.items.map((i) => i.texto), ['Entrega de «Informe»', 'Termina «Campo»']);
  assert.match(resumen.apertura, /^Tienes 2 proyectos en curso/);
});

test('orden: por fecha final, por etapa y el orden propio con los nuevos al final', () => {
  const proyectos = [
    { proyectoId: 'a', deadline: '2026-12-01', etapaEstudio: 'campo', salud: { puntaje: 90 } },
    { proyectoId: 'b', deadline: '2026-10-01', etapaEstudio: 'cierre', salud: { puntaje: 40 } },
    { proyectoId: 'c', deadline: '2026-11-01', etapaEstudio: 'inicio', salud: { puntaje: 70 } },
  ];
  const ids = (lista) => lista.map((p) => p.proyectoId);
  assert.deepEqual(ids(ordenarResumen(proyectos, 'atencion')), ['b', 'c', 'a']);
  assert.deepEqual(ids(ordenarResumen(proyectos, 'fecha')), ['b', 'c', 'a']);
  assert.deepEqual(ids(ordenarResumen(proyectos, 'etapa')), ['c', 'a', 'b']);
  assert.deepEqual(ids(ordenarResumen(proyectos, 'mio', ['a', 'c'])), ['a', 'c', 'b']);
});

test('el orden propio solo guarda proyectos que existen, sin repetir', () => {
  const data = guardarOrdenResumenOperativo(['p-2', 'x', 'p-2', 'p-1'])(base());
  assert.deepEqual(data.ajustes.ordenResumenOperativo, ['p-2', 'p-1']);
});
