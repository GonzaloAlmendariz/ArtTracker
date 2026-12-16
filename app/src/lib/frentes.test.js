import test from 'node:test';
import assert from 'node:assert/strict';
import {
  esFrente, frentesInternos, iniciativasDeFrente, proyectosConCliente, resumenDeFrente, seccionAplica, textoResumenFrente,
} from './frentes.js';
import { actualizarFichaProyecto, addProyecto } from './mutators.js';
import { proyectoAprobado, proyectoOperativo } from './project-lifecycle.js';
import { proyectosDelPanel } from './barra-telefono.js';

const datos = () => ({
  proyectos: [{ id: 'p1', nombre: 'Estudio', codigo: 'EST', estado: 'ejecucion' }],
  macros: [], micros: [], bitacora: [], eventos: [], oportunidades: [], catalogos: { categorias: [] },
});

test('un frente nace sin cliente ni fecha final, en marcha y con cronograma flexible', () => {
  const d = addProyecto({ nombre: 'Herramientas del equipo', codigo: 'HERR', cliente: 'X', deadline: '2026-12-31', naturaleza: 'frente' })(datos());
  const frente = d.proyectos.find((p) => p.id === d._nuevoProyectoId);
  assert.equal(esFrente(frente), true);
  assert.equal(frente.cliente, '');
  assert.equal(frente.deadline, null);
  assert.equal(frente.tipoCronograma, 'flexible');
  assert.equal(proyectoOperativo(frente), true);
  assert.equal(proyectoAprobado(frente), true);
});

test('un proyecto de siempre no es frente y conserva sus datos', () => {
  const d = addProyecto({ nombre: 'Encuesta', codigo: 'ENC', cliente: 'Cliente', deadline: '2026-12-31' })(datos());
  const p = d.proyectos.find((x) => x.id === d._nuevoProyectoId);
  assert.equal(esFrente(p), false);
  assert.equal(p.deadline, '2026-12-31');
  assert.equal(p.naturaleza, undefined);
});

test('la ficha acepta pasar a frente y volver, y rechaza otros valores', () => {
  const d = datos();
  const frente = actualizarFichaProyecto('p1', { naturaleza: 'frente' })(d);
  assert.equal(esFrente(frente.proyectos[0]), true);
  const vuelta = actualizarFichaProyecto('p1', { naturaleza: null })(frente);
  assert.equal(esFrente(vuelta.proyectos[0]), false);
  assert.strictEqual(actualizarFichaProyecto('p1', { naturaleza: 'otra' })(d), d);
});

test('separa frentes de proyectos con cliente y oculta las secciones que no aplican', () => {
  const lista = [{ id: 'a' }, { id: 'b', naturaleza: 'frente' }];
  assert.deepEqual(proyectosConCliente(lista).map((p) => p.id), ['a']);
  assert.deepEqual(frentesInternos(lista).map((p) => p.id), ['b']);
  assert.equal(seccionAplica(lista[1], 'cierre'), false);
  assert.equal(seccionAplica(lista[1], 'fase-estudio'), false);
  assert.equal(seccionAplica(lista[1], 'plan-trabajo'), true);
  assert.equal(seccionAplica(lista[0], 'cierre'), true);
});

test('las iniciativas cuentan sus pasos hechos y lo que dejaron', () => {
  const d = {
    macros: [
      { id: 'm1', proyectoId: 'f', nombre: 'Guía de uso', estado: 'en_curso' },
      { id: 'm2', proyectoId: 'f', nombre: 'Capacitación de abril', estado: 'hecha', producto: ' Guía escrita ' },
      { id: 'm3', proyectoId: 'otro', nombre: 'Ajena' },
    ],
    micros: [
      { id: 's1', macroId: 'm1', estado: 'hecha' }, { id: 's2', macroId: 'm1', estado: 'pendiente' },
    ],
  };
  const iniciativas = iniciativasDeFrente(d, 'f');
  assert.equal(iniciativas.length, 2);
  assert.deepEqual([iniciativas[0].hechos, iniciativas[0].pasos], [1, 2]);
  assert.equal(iniciativas[1].producto, 'Guía escrita');
  const resumen = resumenDeFrente(d, 'f');
  assert.deepEqual(resumen, { total: 2, enCurso: 1, terminadas: 1 });
  assert.equal(textoResumenFrente(resumen), '1 iniciativa en curso · 1 terminada');
  assert.equal(textoResumenFrente({ enCurso: 0, terminadas: 0 }), 'Sin iniciativas todavía');
});

test('el panel lista los frentes aparte de los proyectos activos', () => {
  const proyectos = [
    { id: 'a', nombre: 'A', estado: 'ejecucion' },
    { id: 'f', nombre: 'Frente', estado: 'ejecucion', naturaleza: 'frente' },
  ];
  const { activos, frentes } = proyectosDelPanel({ proyectos });
  assert.deepEqual(activos.map((p) => p.id), ['a']);
  assert.deepEqual(frentes.map((p) => p.id), ['f']);
  const abiertoFrente = proyectosDelPanel({ proyectos, proyecto: proyectos[1] });
  assert.deepEqual(abiertoFrente.activos.map((p) => p.id), ['a']);
  assert.deepEqual(abiertoFrente.frentes.map((p) => p.id), ['f']);
});

test('un frente sin fecha final no rompe el rango del cronograma ni pide entregables', async () => {
  const { rangoProyecto } = await import('./domain.js');
  const { revisarLista } = await import('./lo-que-entregamos.js');
  const frente = { id: 'f', naturaleza: 'frente', estado: 'ejecucion', deadline: null, etapas: [], entregables: [] };
  const data = { macros: [{ id: 'm', proyectoId: 'f', inicio: '2026-12-04', fin: '2026-12-17' }], micros: [] };
  assert.deepEqual(rangoProyecto(data, frente), { inicio: '2026-12-04', fin: '2026-12-17' });
  assert.equal(revisarLista(data, frente).faltaDefinir, false);
});

test('el cronograma general deja los frentes al final', async () => {
  const { proyectosCronogramaVisibles } = await import('./gantt-model.js');
  const lista = proyectosCronogramaVisibles([
    { id: 'f', nombre: 'A frente', estado: 'ejecucion', naturaleza: 'frente' },
    { id: 'p', nombre: 'Z proyecto', estado: 'ejecucion', deadline: '2027-01-10' },
  ]);
  assert.deepEqual(lista.map((p) => p.id), ['p', 'f']);
});

test('en el reporte del día, el encabezado con el nombre del frente lleva sus líneas al frente', async () => {
  const { lineasCandidatas } = await import('./transcripcion.js');
  const data = {
    responsables: [], macros: [], micros: [], bitacora: [], eventos: [], lecciones: [],
    proyectos: [
      { id: 'p-1', codigo: 'CONV', nombre: 'Convivencia', estado: 'ejecucion', etapaEstudio: 'campo', entregables: [], insumos: [], etapas: [] },
      { id: 'f-1', codigo: 'HERR', nombre: 'Herramientas del equipo', estado: 'ejecucion', naturaleza: 'frente', deadline: null, entregables: [], insumos: [], etapas: [] },
    ],
  };
  const texto = ['Convivencia:', '- Revisar la base', 'Herramientas del equipo:', '- Dicté la sesión 4 de la guía de uso'].join('\n');
  const lineas = lineasCandidatas(texto, data, { proyectoIds: ['p-1', 'f-1'], fechaReunion: '2026-12-16', reporte: true });
  assert.deepEqual(lineas.map((l) => l.proyectoId), ['p-1', 'f-1']);
});

test('la salud de la cartera deja fuera a los frentes internos', async () => {
  const { evaluarSaludCartera } = await import('./project-health.js');
  const d = actualizarFichaProyecto('p1', { naturaleza: 'frente' })({
    ...datos(),
    proyectos: [
      { id: 'p1', nombre: 'Herramientas', codigo: 'HERR', estado: 'ejecucion' },
      { id: 'p2', nombre: 'Estudio', codigo: 'EST', estado: 'ejecucion', deadline: '2026-12-31' },
    ],
  });
  const cartera = evaluarSaludCartera(d, '2026-12-16');
  assert.deepEqual(cartera.proyectos.map((p) => p.proyectoId), ['p2']);
});

test('un frente en pausa se puede reanudar', async () => {
  const { cambiarEstadoProyecto } = await import('./mutators.js');
  const { proyectoEnPausa } = await import('./project-lifecycle.js');
  const frente = actualizarFichaProyecto('p1', { naturaleza: 'frente' })(datos());
  const pausado = cambiarEstadoProyecto({ proyectoId: 'p1', estado: 'ejecucion', condicionOperativa: 'pausado', fecha: '2026-12-16' })(frente);
  assert.equal(proyectoEnPausa(pausado.proyectos[0]), true);
  const reanudado = cambiarEstadoProyecto({ proyectoId: 'p1', estado: 'ejecucion', condicionOperativa: 'operativo', fecha: '2026-12-16' })(pausado);
  assert.equal(proyectoEnPausa(reanudado.proyectos[0]), false);
  assert.equal(esFrente(reanudado.proyectos[0]), true);
});
