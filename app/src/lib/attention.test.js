import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularAtenciones } from './attention.js';
import { capturarLineaBaseCronograma } from './schedule-baseline.js';
import { MODULOS_OPCIONALES } from './modulos.js';

// Estas pruebas miden las alertas de todos los módulos: los encienden todos.
const TODOS = Object.fromEntries(MODULOS_OPCIONALES.map((modulo) => [modulo.id, true]));
const base = () => ({
  proyectos: [], responsables: [], macros: [], micros: [], bitacora: [], oportunidades: [], eventos: [],
  ajustes: { modulos: TODOS },
});

test('proyecta compromisos recurrentes próximos sin alertar ocurrencias pasadas', () => {
  const data = {
    ...base(),
    responsables: [{ id: 'r-1', nombre: 'Ana' }],
    eventos: [{
      id: 'ev-1', titulo: 'Monitoreo semanal', fecha: '2026-07-06',
      recurrencia: 'semanal', recurrenciaHasta: '2026-08-03',
      horaInicio: '09:00', horaFin: '09:45', responsableIds: ['r-1'],
    }],
  };
  const items = calcularAtenciones(data, '2026-07-18').filter((i) => i.tipo === 'agenda');
  assert.deepEqual(items.map((i) => i.fecha), ['2026-07-20']);
  assert.equal(items[0].prioridad, 'media');
  assert.match(items[0].detalle, /09:00–09:45/);
});

test('un compromiso compartido conserva todas las personas sin elegir la primera por orden', () => {
  const crear = (responsableIds) => ({
    ...base(), responsables: responsableIds.map((id) => ({ id, nombre: id })),
    eventos: [{
      id: 'ev-compartido', titulo: 'Revisión conjunta', fecha: '2026-07-20',
      horaInicio: '09:00', horaFin: '10:00', responsableIds,
    }],
  });
  const primero = calcularAtenciones(crear(['r-1', 'r-2']), '2026-07-18')[0];
  const invertido = calcularAtenciones(crear(['r-2', 'r-1']), '2026-07-18')[0];
  assert.equal(primero.responsableId, null);
  assert.deepEqual(new Set(primero.responsableIds), new Set(['r-1', 'r-2']));
  assert.equal(invertido.responsableId, null);
  assert.deepEqual(new Set(invertido.responsableIds), new Set(['r-1', 'r-2']));
});

test('una reunión de estatus antigua ya no pide preparación: se lee como agenda', () => {
  const data = {
    ...base(), proyectos: [{ id: 'p-1' }], responsables: [{ id: 'r-1', nombre: 'Ana' }],
    eventos: [{
      id: 'ev-comite', titulo: 'Reunión de estatus de proyectos', fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00',
      estado: 'pendiente', responsableIds: ['r-1'], recordatorioMinutos: 30,
      origenComite: { tipo: 'cartera', confirmaciones: [{ responsableId: 'r-1', estado: 'declinada' }], agenda: [{ itemId: 'a', proyectoId: 'p-1', responsableId: 'r-1' }] },
    }],
  };
  const items = calcularAtenciones(data, '2026-07-18');
  assert.ok(!items.some((item) => item.tipo === 'alistamiento'));
  assert.ok(items.some((item) => item.tipo === 'agenda' && item.titulo.includes('Reunión de estatus de proyectos')));
});

test('prioriza vencimientos, bloqueos y riesgos sin duplicar actividades por proyecto', () => {
  const data = {
    ...base(),
    proyectos: [{
      id: 'p-1', nombre: 'Estudio QA', estado: 'activo', deadline: '2026-07-17',
      responsableIds: ['r-1'], asignaciones: [], entregables: [
        { id: 'e-1', nombre: 'Informe', fecha: '2026-07-18', estado: 'pendiente' },
      ],
      controles: [{ id: 'campo', estado: 'bloqueado' }],
      riesgos: [{ id: 'ri-1', titulo: 'Muestra insuficiente', probabilidad: 4, impacto: 4, estado: 'abierto' }],
    }],
    responsables: [{ id: 'r-1', nombre: 'Ana' }],
    macros: [
      { id: 'm-1', proyectoId: 'p-1', estado: 'pendiente', fin: '2026-07-10', responsableId: 'r-1', inicio: '2026-07-08' },
      { id: 'm-2', proyectoId: 'p-1', estado: 'en_curso', fin: '2026-07-12', responsableId: 'r-1', inicio: '2026-07-11' },
    ],
  };
  const items = calcularAtenciones(data, '2026-07-18');
  assert.equal(items[0].prioridad, 'critica');
  assert.ok(items.some((i) => i.id === 'control:p-1:campo' && i.prioridad === 'critica'));
  assert.ok(items.some((i) => i.id === 'riesgo:p-1:ri-1' && i.prioridad === 'alta'));
  assert.equal(items.filter((i) => i.id === 'actividades:p-1').length, 1);
  assert.deepEqual(items.find((i) => i.id === 'control:p-1:campo')?.sourceRef, { kind: 'control', id: 'campo' });
  assert.equal(items.find((i) => i.id === 'control:p-1:campo')?.target.path, '/proyectos/p-1/control-riesgos?control=campo');
  assert.equal(items.find((i) => i.id === 'entregable:p-1:e-1')?.target.path, '/proyectos/p-1/insumos-entregables?entregable=e-1');
});

test('integra seguimiento, oportunidades y sobrecarga de la semana', () => {
  const data = {
    ...base(),
    proyectos: [{ id: 'p-1', nombre: 'Campo', estado: 'activo', deadline: '2026-10-01', entregables: [], controles: [], riesgos: [], asignaciones: [], responsableIds: ['r-1'] }],
    responsables: [{ id: 'r-1', nombre: 'Ana' }],
    bitacora: [{ id: 'b-1', proyectoId: 'p-1', tipo: 'dificultad', texto: 'Validar cuotas', fecha: '2026-07-15', seguimientoFecha: '2026-07-17', autorId: 'r-1' }],
    oportunidades: [{ id: 'op-1', nombre: 'Nueva medición', cliente: 'Cliente', estado: 'evaluacion', fechaLimitePropuesta: '2026-07-20', responsableId: 'r-1' }],
    macros: [
      { id: 'm-1', proyectoId: 'p-1', estado: 'en_curso', inicio: '2026-07-13', fin: '2026-07-22', responsableId: 'r-1' },
      { id: 'm-2', proyectoId: 'p-1', estado: 'en_curso', inicio: '2026-07-13', fin: '2026-07-14', responsableId: 'r-1' },
    ],
  };
  const items = calcularAtenciones(data, '2026-07-18');
  assert.ok(items.some((i) => i.id === 'bitacora:b-1' && i.prioridad === 'critica'));
  assert.ok(items.some((i) => i.id === 'oportunidad:op-1' && i.prioridad === 'alta'));
  assert.ok(items.some((i) => i.id === 'carga:2026-07-13:r-1'));
  assert.equal(items.find((i) => i.id === 'bitacora:b-1')?.target.path, '/gestion-area/bitacora?modo=pendientes&entrada=b-1');
  assert.equal(items.find((i) => i.id === 'carga:2026-07-13:r-1')?.target.path, '/equipo/proyeccion-carga?modo=aliviar');
  assert.ok(items.every((item) => item.sourceRef && item.target), 'cada señal accionable conserva referencia causal y destino');
});

test('eleva al centro de atención una desviación material de línea base', () => {
  const data = {
    ...base(),
    proyectos: [{
      id: 'p-1', nombre: 'Estudio con línea base', estado: 'activo', deadline: '2026-10-31',
      etapas: [], entregables: [], controles: [], riesgos: [], asignaciones: [], responsableIds: ['r-1'],
    }],
    responsables: [{ id: 'r-1', nombre: 'Ana' }],
    macros: [{
      id: 'm-1', proyectoId: 'p-1', nombre: 'Campo', estado: 'pendiente',
      inicio: '2026-08-03', fin: '2026-08-10', responsableId: 'r-1',
    }],
  };
  data.proyectos[0].cronogramaBaseline = capturarLineaBaseCronograma(data, 'p-1', '2026-07-18T12:00:00.000Z');
  data.macros[0].fin = '2026-08-18';

  const item = calcularAtenciones(data, '2026-07-18').find((actual) => actual.id === 'linea-base:p-1');
  assert.equal(item?.prioridad, 'alta');
  assert.match(item?.titulo ?? '', /1 desviación/);
  assert.match(item?.detalle ?? '', /Atraso máximo: 8 días/);
});

test('anticipa el mayor pico futuro por persona sin multiplicar alertas semanales', () => {
  const data = {
    ...base(),
    proyectos: [{
      id: 'p-1', nombre: 'Cartera futura', codigo: 'FUT-01', estado: 'activo', deadline: '2026-09-30',
      etapas: [], entregables: [], controles: [], riesgos: [], asignaciones: [], responsableIds: ['r-1'],
    }],
    responsables: [{ id: 'r-1', nombre: 'Ana' }],
    macros: [{
      id: 'm-1', proyectoId: 'p-1', nombre: 'Campo futuro', estado: 'pendiente',
      inicio: '2026-08-10', fin: '2026-08-14', responsableId: 'r-1',
    }],
    micros: [
      { id: 'mi-1', proyectoId: 'p-1', nombre: 'Control 1', estado: 'pendiente', fecha: '2026-08-11', dias: 2, responsableId: 'r-1' },
      { id: 'mi-2', proyectoId: 'p-1', nombre: 'Control 2', estado: 'pendiente', fecha: '2026-08-13', dias: 2, responsableId: 'r-1' },
    ],
  };
  const items = calcularAtenciones(data, '2026-07-25').filter((item) => item.tipo === 'capacidad-futura');
  assert.equal(items.length, 1);
  assert.equal(items[0].prioridad, 'alta');
  assert.equal(items[0].fecha, '2026-08-10');
  assert.match(items[0].detalle, /\(4 días de más\)/);
});

test('un control de recuperación vive en calendario sin duplicar su seguimiento en atención', () => {
  const data = {
    ...base(),
    proyectos: [{ id: 'p-1', nombre: 'Estudio', estado: 'activo', deadline: '2026-10-01', entregables: [], controles: [], riesgos: [], asignaciones: [], responsableIds: ['r-1'] }],
    responsables: [{ id: 'r-1', nombre: 'Ana' }],
    bitacora: [{
      id: 'b-1', proyectoId: 'p-1', tipo: 'decision', texto: 'Plan de recuperación', fecha: '2026-07-18',
      seguimientoEstado: 'en_seguimiento', seguimientoFecha: '2026-07-21', seguimientoResponsableId: 'r-1',
      origenSalud: { clave: 'salud:p-1:ejecucion' },
    }],
    eventos: [{
      id: 'ev-1', titulo: 'Control de recuperación', fecha: '2026-07-21', proyectoId: 'p-1',
      responsableIds: ['r-1'], origenSalud: { bitacoraId: 'b-1' },
    }],
  };
  const items = calcularAtenciones(data, '2026-07-18');
  assert.ok(items.some((item) => item.id === 'bitacora:b-1'));
  assert.ok(!items.some((item) => item.tipo === 'agenda' && item.titulo.includes('recuperación')));
});

test('avisa de los proyectos sin funciones; coordinar varios no es una alerta', () => {
  const data = base();
  data.proyectos = Array.from({ length: 5 }, (_, indice) => ({
    ...data.proyectos[0], id: `p-gob-${indice}`, codigo: `G-${indice}`,
    deadline: '2026-12-31', entregables: [], controles: [], riesgos: [],
    responsableIds: ['r-1'],
    asignaciones: indice < 3 ? [
      { responsableId: 'r-1', responsabilidad: 'coordina' },
      { responsableId: 'r-1', responsabilidad: 'informa' },
    ] : [],
  }));
  data.responsables = [{ id: 'r-1', nombre: 'Ana', rol: 'analista' }];
  data.macros = [];
  data.micros = [];
  data.eventos = [];
  data.bitacora = [];
  const items = calcularAtenciones(data, '2026-07-18').filter((item) => item.tipo === 'gobernanza');
  assert.equal(items.filter((item) => item.id.startsWith('gobernanza:formalizar:')).length, 2);
  assert.equal(items.filter((item) => item.id.startsWith('gobernanza:concentracion:')).length, 0);
});

test('un compromiso de reunión vencido pide atención a su dueño y lleva al calendario', () => {
  const data = {
    ...base(),
    proyectos: [{ id: 'p-1', nombre: 'Encuesta', estado: 'ejecucion' }],
    responsables: [{ id: 'r-1', nombre: 'Ana' }],
    bitacora: [{
      id: 'e-1', tipo: 'reunion', fecha: '2026-08-17', proyectoId: 'p-1',
      texto: [
        '- [ ] Enviar la base @[Ana](persona:r-1) @[18 ago](fecha:2026-08-18)',
        '- [ ] Testear saltos @[Equipo](responsable:equipo) @[Esta semana](plazo:esta-semana)',
        '- [ ] Verificar comunicados @[Ana](persona:r-1) @[18 ago](fecha:2026-08-18) @[Listo, 18 ago](estado:listo@2026-08-18)',
        '- [ ] Revisar el instrumento sin fecha',
      ].join('\n'),
    }],
  };
  const items = calcularAtenciones(data, '2026-08-24').filter((item) => item.tipo === 'compromiso');
  // Vencidos: el de Ana (18) y el del equipo (viernes 21). No el cumplido ni el que no tiene día.
  assert.deepEqual(items.map((item) => item.fecha), ['2026-08-18', '2026-08-21']);
  const [deAna, delEquipo] = items;
  assert.deepEqual(deAna.responsableIds, ['r-1']);
  assert.equal(deAna.prioridad, 'critica');
  assert.equal(deAna.proyectoId, 'p-1');
  assert.match(deAna.titulo, /Compromiso vencido/);
  assert.equal(deAna.target.path, `/calendario/calendario?evento=${encodeURIComponent(deAna.compromisoId)}`);
  assert.deepEqual(delEquipo.responsableIds, []);

  // Un proyecto cerrado ya no pide atención por lo que quedó en sus notas.
  const cerrado = { ...data, proyectos: [{ ...data.proyectos[0], estado: 'finalizado' }] };
  assert.equal(calcularAtenciones(cerrado, '2026-08-24').some((item) => item.tipo === 'compromiso'), false);
});

test('una dependencia externa que llega después del inicio de su actividad pide atención', () => {
  const data = {
    ...base(),
    proyectos: [{ id: 'p-1', nombre: 'Encuesta', estado: 'ejecucion' }],
    macros: [{ id: 'm-cap', proyectoId: 'p-1', nombre: 'Capacitación', inicio: '2026-09-15', fin: '2026-09-18', estado: 'pendiente', responsableIds: ['r-1'] }],
    bitacora: [{ id: 'b-1', proyectoId: 'p-1', tipo: 'reunion', fecha: '2026-08-17',
      texto: '**Dependencia:** comunicado externo @[19 set](fecha:2026-09-19) condiciona @[Capacitación](macro:m-cap)' }],
  };
  const [item] = calcularAtenciones(data, '2026-09-01').filter((i) => i.tipo === 'dependencia');
  assert.equal(item.prioridad, 'alta');
  assert.equal(item.proyectoId, 'p-1');
  assert.deepEqual(item.responsableIds, ['r-1']);
  assert.match(item.titulo, /Capacitación/);
  assert.equal(item.target.path, '/proyectos/p-1/cronograma');
  // Si la actividad ya terminó o la dependencia llega a tiempo, no hay señal.
  const aTiempo = { ...data, macros: [{ ...data.macros[0], inicio: '2026-09-22', fin: '2026-09-25' }] };
  assert.equal(calcularAtenciones(aTiempo, '2026-09-01').some((i) => i.tipo === 'dependencia'), false);
});

test('calcularAtenciones: la alerta de agenda dice qué evento abrir (D20)', async () => {
  const { calcularAtenciones } = await import('./attention.js');
  const hoy = '2026-09-29';
  const data = {
    proyectos: [], macros: [], micros: [], bitacora: [], responsables: [], feriados: [],
    eventos: [{ id: 'ev-1', titulo: 'Reunión con el cliente', fecha: '2026-10-01', horaInicio: '10:00', horaFin: '11:00', estado: 'pendiente', recurrencia: 'ninguna', responsableIds: [] }],
  };
  const agenda = calcularAtenciones(data, hoy).filter((item) => item.tipo === 'agenda');
  assert.equal(agenda.length, 1);
  assert.equal(agenda[0].eventoId, 'ev-1');
});

test('el atraso de un entregable se dice en singular cuando es un día', () => {
  const data = {
    ...base(),
    responsables: [{ id: 'r-1', nombre: 'Kamila' }],
    proyectos: [{
      id: 'p-1', nombre: 'Uno', codigo: 'UNO', estado: 'ejecucion', etapas: [], insumos: [], controles: [],
      entregables: [
        { id: 'e-1', nombre: 'Script de limpieza', fecha: '2026-09-30', estado: 'en_curso', responsableId: 'r-1' },
        { id: 'e-2', nombre: 'Informe', fecha: '2026-10-02', estado: 'pendiente', responsableId: 'r-1' },
      ],
    }],
  };
  const items = calcularAtenciones(data, '2026-10-01').filter((i) => i.tipo === 'entregable');
  const detalle = (id) => items.find((i) => i.id === `entregable:p-1:${id}`)?.detalle;
  assert.equal(detalle('e-1'), '1 día de atraso.');
  assert.equal(detalle('e-2'), 'Falta 1 día.');
});

test('una fecha a un día o de hoy no dice "1 días" ni "0 días"', () => {
  const con = (deadline) => calcularAtenciones({ proyectos: [{ id: 'p', nombre: 'P', deadline, entregables: [], responsableIds: [] }], macros: [], micros: [], eventos: [], bitacora: [], responsables: [] }, '2026-12-22', { ahora: null })
    .find((a) => a.tipo === 'proyecto').detalle;
  assert.equal(con('2026-12-22'), 'Vence hoy.');
  assert.equal(con('2026-12-23'), 'Falta 1 día para la fecha final.');
  assert.equal(con('2026-12-21'), '1 día fuera del plazo contractual.');
});

test('lo atrasado es de todas las personas que lo comparten', () => {
  const data = {
    ...base(),
    responsables: [{ id: 'r-1', nombre: 'Ana' }, { id: 'r-2', nombre: 'Luis' }],
    proyectos: [{ id: 'p-1', nombre: 'Estudio', estado: 'ejecucion', entregables: [{ id: 'e-1', nombre: 'Base', fecha: '2026-07-10', estado: 'pendiente', responsableId: 'r-1', responsableIds: ['r-1', 'r-2'] }] }],
    macros: [{ id: 'm-1', proyectoId: 'p-1', nombre: 'Campo', inicio: '2026-07-01', fin: '2026-07-10', estado: 'en_curso', responsableId: 'r-1', responsableIds: ['r-1', 'r-2'] }],
  };
  const items = calcularAtenciones(data, '2026-07-18');
  for (const tipo of ['actividad', 'entregable']) assert.deepEqual(items.find((i) => i.tipo === tipo).responsableIds, ['r-1', 'r-2'], tipo);
});
