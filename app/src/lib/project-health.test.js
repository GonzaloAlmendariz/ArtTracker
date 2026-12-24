import test from 'node:test';
import assert from 'node:assert/strict';
import { capturarLineaBaseCronograma } from './schedule-baseline.js';
import { evaluarSaludCartera, evaluarSaludProyecto } from './project-health.js';

const base = () => ({
  proyectos: [{
    id: 'p-1', nombre: 'Estudio', estado: 'activo', deadline: '2026-09-30',
    responsableIds: ['r-1'], asignaciones: [{ responsableId: 'r-1', responsabilidad: 'coordina' }],
    etapas: [], entregables: [], controles: [], riesgos: [],
  }],
  responsables: [{ id: 'r-1', nombre: 'Ana', rol: 'analista' }],
  macros: [], micros: [], bitacora: [], eventos: [], oportunidades: [],
  // Con riesgos y equipo encendidos: estas pruebas miden todos los factores.
  ajustes: { modulos: { riesgos: true, equipo: true } },
});

test('mantiene estable un proyecto futuro sin señales materiales', () => {
  const data = base();
  data.macros.push({
    id: 'm-1', proyectoId: 'p-1', nombre: 'Campo', inicio: '2026-08-03', fin: '2026-08-07',
    estado: 'pendiente', responsableId: 'r-1',
  });
  const salud = evaluarSaludProyecto(data, 'p-1', '2026-07-18');
  assert.equal(salud.puntaje, 100);
  assert.equal(salud.nivelSalud, 'estable');
  assert.equal(salud.estado, 'estable');
  assert.equal(salud.nivelSaludLabel, salud.estadoLabel);
  assert.equal(salud.avance.esperado, 0);
  assert.equal(salud.factores.length, 0);
});

test('explica una intervención con bloqueos, vencimientos y riesgo alto', () => {
  const data = base();
  Object.assign(data.proyectos[0], {
    deadline: '2026-07-10',
    controles: [{ id: 'campo', estado: 'bloqueado' }],
    riesgos: [{ id: 'ri-1', titulo: 'Muestra', probabilidad: 3, impacto: 3, estado: 'abierto' }],
    entregables: [{ id: 'e-1', nombre: 'Informe', fecha: '2026-07-12', estado: 'pendiente' }],
  });
  data.macros.push({
    id: 'm-1', proyectoId: 'p-1', nombre: 'Campo', inicio: '2026-07-01', fin: '2026-07-08',
    estado: 'pendiente', responsableId: 'r-1',
  });
  const salud = evaluarSaludProyecto(data, 'p-1', '2026-07-18');
  assert.equal(salud.nivelSalud, 'critico');
  assert.equal(salud.estado, 'critico');
  assert.ok(salud.puntaje < 50);
  assert.deepEqual(salud.factores.slice(0, 3).map((factor) => factor.id), ['plazo', 'ejecucion', 'bloqueos']);
  assert.match(salud.accionSiguiente, /cierre|reprogramación/i);
});

test('registra una desviación de línea base sin confundirla con ausencia de evidencia', () => {
  const data = base();
  data.macros.push({
    id: 'm-1', proyectoId: 'p-1', nombre: 'Informe', inicio: '2026-08-03', fin: '2026-08-07',
    estado: 'pendiente', responsableId: 'r-1',
  });
  data.proyectos[0].cronogramaBaseline = capturarLineaBaseCronograma(data, 'p-1', '2026-07-18T10:00:00.000Z');
  data.macros[0].fin = '2026-08-17';
  const salud = evaluarSaludProyecto(data, 'p-1', '2026-07-18');
  const factor = salud.factores.find((item) => item.id === 'linea-base');
  assert.ok(factor);
  assert.equal(salud.cobertura, 'media');
  assert.match(factor.detalle, /Atraso mayor: 10 días/);
});

test('la sobrecarga de una persona se informa, pero no baja el estado del proyecto', () => {
  const data = base();
  data.macros.push({
    id: 'm-1', proyectoId: 'p-1', nombre: 'Campo', inicio: '2026-07-13', fin: '2026-07-17',
    estado: 'pendiente', responsableId: 'r-1',
  });
  data.micros.push({
    id: 'mi-1', proyectoId: 'p-1', nombre: 'Control', fecha: '2026-07-14', dias: 3,
    estado: 'pendiente', responsableId: 'r-1',
  });
  const salud = evaluarSaludProyecto(data, 'p-1', '2026-07-11');
  assert.equal(salud.capacidad.maxExceso, 3);
  assert.equal(salud.puntaje, 100);
});

test('un plan que termina después de la fecha final queda en observación y dice cuándo', () => {
  const data = base();
  data.proyectos[0].deadline = '2027-02-01';
  data.macros.push({ id: 'm-1', proyectoId: 'p-1', nombre: 'Informe', inicio: '2027-03-01', fin: '2027-03-17', estado: 'pendiente' });
  const salud = evaluarSaludProyecto(data, 'p-1', '2026-12-23');
  assert.equal(salud.nivelSalud, 'vigilado');
  assert.equal(salud.principal.label, 'El plan termina el 17 mar, después de la fecha final');
  data.macros[0].estado = 'hecha';
  assert.equal(evaluarSaludProyecto(data, 'p-1', '2026-12-23').nivelSalud, 'estable');
  // Una entrega por definir no tiene fecha: no cuenta.
  data.proyectos[0].entregables = [{ id: 'e', nombre: 'Anexo', fecha: '2027-04-01', porDefinir: true, estado: 'pendiente' }];
  assert.equal(evaluarSaludProyecto(data, 'p-1', '2026-12-23').nivelSalud, 'estable');
});

test('sin fases, actividades ni entregables, el proyecto está sin plan', () => {
  const data = base();
  assert.equal(evaluarSaludProyecto(data, 'p-1', '2026-07-18').sinPlan, true);
  data.proyectos[0].etapas = [{ id: 'f', nombre: 'Campo', inicio: '2026-08-01', fin: '2026-08-20' }];
  assert.equal(evaluarSaludProyecto(data, 'p-1', '2026-07-18').sinPlan, false);
});

test('una entrega vencida y la actividad que la produce son un solo atraso', () => {
  const data = base();
  data.macros.push({ id: 'm-1', proyectoId: 'p-1', nombre: 'Campo', inicio: '2026-07-01', fin: '2026-07-10', estado: 'pendiente' });
  data.micros.push({ id: 'mi-1', proyectoId: 'p-1', macroId: 'm-1', nombre: 'Piloto', fecha: '2026-07-09', dias: 1, estado: 'pendiente' });
  data.proyectos[0].entregables = [{ id: 'e-1', nombre: 'Base', fecha: '2026-07-09', estado: 'pendiente', microId: 'mi-1' }];
  const atrasos = () => evaluarSaludProyecto(data, 'p-1', '2026-07-18').factores.find((f) => f.id === 'ejecucion').detalle;
  assert.match(atrasos(), / 1 atraso\./);
  data.micros.push({ id: 'mi-2', proyectoId: 'p-1', macroId: 'm-1', nombre: 'Rutas', fecha: '2026-07-08', dias: 1, estado: 'pendiente' });
  assert.match(atrasos(), / 2 atrasos\./);
});

test('resume solo la cartera viva y ordena primero el proyecto más frágil', () => {
  const data = base();
  data.proyectos.push({
    ...data.proyectos[0], id: 'p-2', nombre: 'Cerrado', estado: 'cerrado', responsableIds: [], asignaciones: [],
  });
  data.proyectos.push({
    ...data.proyectos[0], id: 'p-3', nombre: 'Sin conducción', responsableIds: [], asignaciones: [],
  });
  const cartera = evaluarSaludCartera(data, '2026-07-18');
  assert.equal(cartera.proyectos.length, 2);
  assert.equal(cartera.proyectos[0].proyectoId, 'p-3');
  assert.equal(cartera.factoresActivos, 1);
});

test('incluye los tres estados operativos y sus equivalentes legacy, pero no los finalizados', () => {
  const data = base();
  const estados = [
    'iniciado', 'planificacion', 'ejecucion', 'finalizado',
    'planificado', 'activo', 'pausado', 'cerrado',
  ];
  data.proyectos = estados.map((estado, indice) => ({
    ...data.proyectos[0],
    id: `p-${indice + 1}`,
    nombre: estado,
    estado,
  }));
  const cartera = evaluarSaludCartera(data, '2026-07-18');
  assert.deepEqual(
    new Set(cartera.proyectos.map((proyecto) => proyecto.proyectoId)),
    new Set(['p-1', 'p-2', 'p-3', 'p-5', 'p-6', 'p-7']),
  );
  assert.equal(cartera.nivelSalud, cartera.estado);
  assert.equal(Object.values(cartera.conteo).reduce((total, cantidad) => total + cantidad, 0), 6);
});

test('con riesgos y equipo apagados, ni los controles ni la sobrecarga pesan en la salud', () => {
  const data = { ...base(), ajustes: {} };
  data.proyectos[0].controles = [{ id: 'campo', estado: 'bloqueado', fechaObjetivo: '2026-07-01' }];
  data.proyectos[0].riesgos = [{ id: 'r', nivel: 'alto', estado: 'abierto' }];
  const salud = evaluarSaludProyecto(data, 'p-1', '2026-07-18');
  assert.equal(salud.factores.some((f) => f.id === 'bloqueos'), false);
  const encendido = evaluarSaludProyecto({ ...data, ajustes: { modulos: { riesgos: true } } }, 'p-1', '2026-07-18');
  assert.equal(encendido.factores.some((f) => f.id === 'bloqueos'), true);
});

test('lo que espera a otra persona no cuenta como atraso', () => {
  const data = base();
  data.micros.push({ id: 'mi-1', proyectoId: 'p-1', nombre: 'Base del cliente', fecha: '2026-07-09', dias: 1, estado: 'pendiente', espera: { de: 'cliente', que: 'la base', hasta: '2026-07-20' } });
  const detalle = evaluarSaludProyecto(data, 'p-1', '2026-07-18').factores.find((f) => f.id === 'ejecucion')?.detalle ?? '';
  assert.doesNotMatch(detalle, /atraso/);
});
