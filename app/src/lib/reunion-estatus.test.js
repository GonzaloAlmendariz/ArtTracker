import test from 'node:test';
import assert from 'node:assert/strict';
import {
  proyectoDelEquipo, anadirTemaANota, camposEventoEstatus, etiquetaProgramacion, eventoEstatusSemanal, fechasClaveDelRecorrido,
  lineaDeTema, participantesSugeridos, plazoCompacto, proximoLunes, proyectosDelRecorrido, equipoDeLaReunion,
  temaEnNota, temasSugeridosPorProyecto, TITULO_REUNION_ESTATUS,
} from './reunion-estatus.js';
import { PLANTILLA_REUNION_PROYECTO, sinCompromisoDeRelleno } from './bitacora-format.js';
import { addEvento } from './mutators.js';
import { fechasDeEvento } from './domain.js';

const HOY = '2026-09-25'; // viernes

const proyecto = (id, extra = {}) => ({
  id, codigo: id.toUpperCase(), nombre: `Proyecto ${id}`, estado: 'planificacion',
  riesgos: [], controles: [], controlHistorial: [], entregables: [], asignaciones: [], ...extra,
});

const datos = (proyectos, extra = {}) => ({
  proyectos,
  responsables: [
    { id: 'r-1', nombre: 'Ana', rol: 'coordinador', estado: 'activo' },
    { id: 'r-2', nombre: 'Beto', rol: 'analista', estado: 'activo' },
    { id: 'r-3', nombre: 'Ciro', rol: 'analista', estado: 'retirado' },
  ],
  macros: [], micros: [], bitacora: [], eventos: [], oportunidades: [],
  ...extra,
});

test('el recorrido separa aprobados de los que aún no tienen fecha de aprobación', () => {
  const data = datos([
    proyecto('a', { fechaAprobacion: '2026-06-01' }),
    proyecto('b'),
    proyecto('c', { fechaAprobacion: '2026-06-01', estado: 'finalizado' }),
  ]);
  const { aprobados, sinAprobar } = proyectosDelRecorrido(data);
  assert.deepEqual(aprobados.map((item) => item.id), ['a']);
  assert.deepEqual(sinAprobar.map((item) => item.id), ['b']);
});

test('plazo compacto', () => {
  assert.equal(plazoCompacto(0), 'hoy');
  assert.equal(plazoCompacto(1), 'mañana');
  assert.equal(plazoCompacto(12), 'en 12 días');
  assert.equal(plazoCompacto(-1), 'venció ayer');
  assert.equal(plazoCompacto(-4), 'venció hace 4 días');
  assert.equal(plazoCompacto(null), '');
});

test('las fechas clave del recorrido dejan fuera lo cumplido', () => {
  const p = proyecto('a', {
    fechaAprobacion: '2026-06-01',
    deadline: '2026-11-30',
    entregables: [
      { id: 'e-1', nombre: 'Informe final', fecha: '2026-09-20', estado: 'pendiente' },
      { id: 'e-2', nombre: 'Plan', fecha: '2026-07-01', estado: 'entregado' },
    ],
  });
  const fechas = fechasClaveDelRecorrido(datos([p]), p, HOY);
  assert.deepEqual(fechas.map((item) => item.titulo), ['Informe final', 'Fecha final']);
  assert.equal(fechas[0].estado, 'vencida');
  assert.equal(fechas[0].plazo, 'venció hace 5 días');
  assert.equal(fechas[1].plazo, 'en 66 días');
});

test('los temas sugeridos salen de las alertas del proyecto, sin su nombre y como mucho cinco', () => {
  const atenciones = [
    { id: 'x1', tipo: 'entregable', prioridad: 'critica', proyectoId: 'a', titulo: 'Entregable vencido: Informe final', detalle: '' },
    { id: 'x2', tipo: 'proyecto', prioridad: 'alta', proyectoId: 'a', titulo: 'Fecha final próxima: Proyecto a', detalle: '' },
    { id: 'x3', tipo: 'gobernanza', prioridad: 'alta', proyectoId: 'a', titulo: 'Coordinación sin asignar: Proyecto a', detalle: '' },
    { id: 'x4', tipo: 'bitacora', prioridad: 'media', proyectoId: 'a', titulo: 'Seguimiento abierto en bitácora', detalle: 'Proyecto a · Confirmar **muestra** con el cliente' },
    { id: 'x5', tipo: 'riesgo', prioridad: 'media', proyectoId: 'a', titulo: 'Riesgo expuesto: Retraso de campo', detalle: '' },
    { id: 'x6', tipo: 'actividad', prioridad: 'media', proyectoId: 'a', titulo: '2 macros o micros fuera de fecha', detalle: '' },
    { id: 'x7', tipo: 'carga', prioridad: 'critica', proyectoId: null, titulo: 'Sobrecarga semanal: Ana', detalle: '' },
    { id: 'x8', tipo: 'entregable', prioridad: 'alta', proyectoId: 'b', titulo: 'Entregable próximo · Base', detalle: '' },
  ];
  const temas = temasSugeridosPorProyecto(datos([proyecto('a'), proyecto('b')]), HOY, { atenciones });
  const deA = temas.get('a');
  assert.equal(deA.length, 5);
  assert.deepEqual(deA.map((tema) => tema.texto), [
    'Entregable vencido: Informe final',
    'Fecha final próxima',
    'Coordinación sin asignar',
    'Seguimiento abierto en bitácora: Confirmar muestra con el cliente',
    'Riesgo expuesto: Retraso de campo',
  ]);
  assert.deepEqual(deA.map((tema) => tema.linea), ['estado', 'estado', 'pendiente', 'estado', 'pendiente']);
  assert.equal(temas.get('b').length, 1);
  assert.equal(temas.has(null), false);
});

test('los temas sugeridos se calculan con las alertas reales del proyecto', () => {
  const data = datos([proyecto('a', {
    fechaAprobacion: '2026-06-01',
    entregables: [{ id: 'e-1', nombre: 'Informe final', fecha: '2026-09-20', estado: 'pendiente' }],
  })]);
  const temas = temasSugeridosPorProyecto(data, HOY).get('a') ?? [];
  assert.ok(temas.some((tema) => tema.texto === 'Entregable vencido: Informe final' && tema.linea === 'estado'));
});

test('qué línea escribe cada tipo de alerta', () => {
  for (const tipo of ['control', 'riesgo', 'gobernanza']) assert.equal(lineaDeTema(tipo), 'pendiente');
  for (const tipo of ['proyecto', 'entregable', 'linea-base', 'actividad', 'dependencia', 'compromiso', 'bitacora', 'agenda']) {
    assert.equal(lineaDeTema(tipo), 'estado');
  }
});

test('añadir un tema de estado completa la línea «Estado» de la plantilla y luego suma', () => {
  const tema = { texto: 'Entregable vencido: Informe final', linea: 'estado' };
  const primero = anadirTemaANota(PLANTILLA_REUNION_PROYECTO, tema);
  assert.match(primero, /^\*\*Estado:\*\* Entregable vencido: Informe final$/m);
  assert.ok(temaEnNota(primero, tema));
  // Idempotente: el botón queda «Añadido».
  assert.equal(anadirTemaANota(primero, tema), primero);
  const segundo = anadirTemaANota(primero, { texto: 'Fecha final próxima', linea: 'estado' });
  assert.match(segundo, /^\*\*Estado:\*\* Entregable vencido: Informe final; Fecha final próxima$/m);
  assert.equal(segundo.split('\n').filter((linea) => linea.startsWith('**Estado:**')).length, 1);
});

test('sin línea «Estado» la crea al principio; en una nota vacía es la única línea', () => {
  const tema = { texto: 'Fecha final próxima', linea: 'estado' };
  assert.equal(anadirTemaANota('', tema), '**Estado:** Fecha final próxima');
  assert.equal(anadirTemaANota('**Acuerdos:** seguir', tema), '**Estado:** Fecha final próxima\n\n**Acuerdos:** seguir');
});

test('un tema pendiente ocupa el compromiso de ejemplo o se suma como casilla', () => {
  const tema = { texto: 'Coordinación sin asignar', linea: 'pendiente' };
  const conPlantilla = anadirTemaANota(PLANTILLA_REUNION_PROYECTO, tema);
  assert.match(conPlantilla, /^- \[ \] Coordinación sin asignar$/m);
  assert.doesNotMatch(conPlantilla, /Próximo paso, responsable y fecha/);
  // Lo que queda sigue siendo una nota válida al guardar.
  assert.equal(sinCompromisoDeRelleno(conPlantilla), conPlantilla.trimEnd());
  const suelta = anadirTemaANota('**Estado:** bien', tema);
  assert.equal(suelta, '**Estado:** bien\n\n- [ ] Coordinación sin asignar');
  assert.equal(anadirTemaANota(suelta, tema), suelta);
});

test('el evento semanal empieza el próximo lunes y dura un año', () => {
  assert.equal(proximoLunes('2026-09-25'), '2026-09-28');
  assert.equal(proximoLunes('2026-09-28'), '2026-09-28');
  assert.equal(proximoLunes('2026-09-27'), '2026-09-28');
  const campos = camposEventoEstatus({ fecha: '2026-09-28', responsableIds: ['r-1', 'r-1'] });
  assert.equal(campos.titulo, TITULO_REUNION_ESTATUS);
  assert.equal(campos.recurrencia, 'semanal');
  assert.equal(campos.horaInicio, '09:00');
  assert.equal(campos.horaFin, '10:00');
  assert.deepEqual(campos.responsableIds, ['r-1']);
  const data = addEvento(campos)(datos([]));
  assert.equal(data.eventos.length, 1);
  const fechas = fechasDeEvento(data.eventos[0]);
  assert.equal(fechas[0], '2026-09-28');
  assert.equal(fechas[1], '2026-10-05');
  assert.equal(fechas.length, 53);
});

test('una serie ya programada se reconoce y no se ofrece duplicarla', () => {
  const vacio = datos([]);
  assert.equal(eventoEstatusSemanal(vacio), null);
  const conComite = { ...vacio, eventos: [{ id: 'c', titulo: TITULO_REUNION_ESTATUS, recurrencia: 'semanal', fecha: '2026-09-28', origenComite: { tipo: 'cartera' } }] };
  assert.equal(eventoEstatusSemanal(conComite), null);
  const data = addEvento(camposEventoEstatus({ fecha: '2026-09-28' }))(vacio);
  const evento = eventoEstatusSemanal(data);
  assert.ok(evento);
  assert.equal(etiquetaProgramacion(evento), 'Programada los lunes 09:00');
  const cancelado = { ...data, eventos: data.eventos.map((item) => ({ ...item, estado: 'cancelado' })) };
  assert.equal(eventoEstatusSemanal(cancelado), null);
});

test('se proponen como participantes quienes coordinan proyectos aprobados y siguen activos', () => {
  const coordina = (responsableId) => ({ responsableId, responsabilidad: 'coordina' });
  const data = datos([
    proyecto('a', { fechaAprobacion: '2026-06-01', asignaciones: [coordina('r-1'), coordina('r-3')] }),
    proyecto('b', { asignaciones: [coordina('r-2')] }),
  ]);
  assert.deepEqual(participantesSugeridos(data), ['r-1']);
  assert.deepEqual(participantesSugeridos(datos([proyecto('a', { fechaAprobacion: '2026-06-01' })])), []);
});

test('resumenDeEjemplos nombra los primeros y cuenta el resto', async () => {
  const { resumenDeEjemplos } = await import('./reunion-estatus.js');
  assert.equal(resumenDeEjemplos([]), '');
  assert.equal(resumenDeEjemplos(['A']), 'A');
  assert.equal(resumenDeEjemplos(['A', 'B']), 'A y B');
  assert.equal(resumenDeEjemplos(['A', 'B', 'C', 'D']), 'A, B y 2 más');
});

// U36: la reunión del lunes sigue la estructura del equipo.
const conEstructura = () => ({
  ajustes: { miResponsableId: 'analista' },
  gruposEquipo: [{ id: 'cuali', nombre: 'Cualitativo', jefeId: 'jefa' }, { id: 'cuanti', nombre: 'Cuantitativo', jefeId: 'analista' }],
  responsables: [
    { id: 'jefa', nombre: 'Laura' },
    { id: 'analista', nombre: 'Gonzalo', grupoId: 'cuanti', jefeId: 'jefa' },
    { id: 'kamila', nombre: 'Kamila', grupoId: 'cuanti' },
    { id: 'lucia', nombre: 'Lucía', grupoId: 'cuali' },
  ],
  proyectos: [
    { id: 'p-cuanti', nombre: 'Encuesta', estado: 'ejecucion', fechaAprobacion: '2026-06-01', etapas: [], entregables: [] },
    { id: 'p-cuali', nombre: 'Grupos focales', estado: 'ejecucion', fechaAprobacion: '2026-06-01', etapas: [], entregables: [] },
  ],
  macros: [
    { id: 'm1', proyectoId: 'p-cuanti', nombre: 'Campo', responsableIds: ['kamila'] },
    { id: 'm2', proyectoId: 'p-cuali', nombre: 'Focales', responsableIds: ['lucia'] },
  ],
  micros: [],
});

test('reunión según la estructura: preside la jefa, participa el equipo cuantitativo y el cualitativo queda aparte', () => {
  const data = conEstructura();
  const equipo = equipoDeLaReunion(data);
  assert.strictEqual(equipo.preside.nombre, 'Laura');
  assert.deepStrictEqual(equipo.integrantes.map((p) => p.id), ['analista', 'kamila']);
  const recorrido = proyectosDelRecorrido(data, { equipo });
  assert.deepStrictEqual(recorrido.aprobados.map((p) => p.id), ['p-cuanti']);
  assert.deepStrictEqual(recorrido.otros.map((p) => p.id), ['p-cuali']);
  assert.deepStrictEqual(participantesSugeridos(data), ['jefa', 'analista', 'kamila']);
});

test('sin perfil ni estructura, la reunión recorre todo como antes', () => {
  const data = { ...conEstructura(), ajustes: {} };
  assert.strictEqual(equipoDeLaReunion(data), null);
  assert.strictEqual(proyectosDelRecorrido(data).aprobados.length, 2);
  assert.deepStrictEqual(proyectosDelRecorrido(data).otros, []);
});

test('el compromiso de ejemplo se retira al guardar, también con la redacción anterior', () => {
  assert.equal(sinCompromisoDeRelleno('**Estado:** bien\n\n- [ ] Próximo paso, responsable y fecha'), '**Estado:** bien');
  assert.equal(sinCompromisoDeRelleno('**Estado:** bien\n\n- [ ] Próximo paso — responsable — fecha'), '**Estado:** bien');
  assert.doesNotMatch(PLANTILLA_REUNION_PROYECTO, /—/);
});

test('un proyecto sin nadie asignado se muestra con los propios, no en «De otros equipos»', () => {
  const ids = new Set(['r-1']);
  const data = {
    macros: [{ id: 'm-1', proyectoId: 'p-ajeno', responsableIds: ['r-9'] }],
    micros: [],
  };
  assert.equal(proyectoDelEquipo(data, proyecto('p-libre'), ids), true);
  assert.equal(proyectoDelEquipo(data, proyecto('p-ajeno'), ids), false);
  assert.equal(proyectoDelEquipo(data, proyecto('p-ajeno2', { asignaciones: [{ responsabilidad: 'coordinador', responsableId: 'r-9' }] }), ids), false);
});

test('un «Tema para reunión» de una nota anterior se sugiere cuando llega su fecha y se agrega como línea', async () => {
  const { temasDeNotas, anadirTemaANota } = await import('./reunion-estatus.js');
  const data = { bitacora: [
    { id: 'e-1', proyectoId: 'p-1', fecha: '2026-09-29', texto: 'Algo\n**Tema para reunión:** mencionarles el riesgo @[12 oct](fecha:2026-10-12)' },
    { id: 'e-2', proyectoId: 'p-1', fecha: '2026-09-29', texto: '**Tema para reunión:** preguntar por la convocatoria' },
  ] };
  assert.deepEqual([...(temasDeNotas(data, '2026-10-05').get('p-1') ?? [])].map((t) => t.texto), ['preguntar por la convocatoria']);
  const temas = temasDeNotas(data, '2026-10-12').get('p-1');
  assert.equal(temas.length, 2);
  assert.equal(anadirTemaANota('**Estado:** en campo', temas[0]), '**Estado:** en campo\n\nmencionarles el riesgo 12 oct');
});

test('un tema ya conversado en una nota posterior no se vuelve a sugerir', async () => {
  const { temasDeNotas } = await import('./reunion-estatus.js');
  const data = { bitacora: [
    { id: 'e-1', proyectoId: 'p-1', fecha: '2026-09-29', texto: '**Tema para reunión:** preguntar por la convocatoria' },
    { id: 'e-2', proyectoId: 'p-1', fecha: '2026-10-06', texto: 'preguntar por la convocatoria: van 12 de 20' },
  ] };
  assert.equal(temasDeNotas(data, '2026-10-13').get('p-1'), undefined);
});
