import test from 'node:test';
import assert from 'node:assert/strict';
import {
  camposEventoEstatus, equipoDeLaReunion, etiquetaProgramacion, eventoEstatusSemanal, participantesSugeridos,
  proximoLunes, proyectoDelEquipo, proyectosDelRecorrido, TITULO_REUNION_ESTATUS,
} from './reunion-estatus.js';
import { PLANTILLA_REUNION_PROYECTO, sinCompromisoDeRelleno } from './bitacora-format.js';
import { addEvento } from './mutators.js';
import { fechasDeEvento } from './domain.js';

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

test('el recorrido separa los proyectos en marcha de los que aún no empiezan', () => {
  const data = datos([
    proyecto('a', { fechaAprobacion: '2026-06-01' }),
    proyecto('b'),
    proyecto('c', { fechaAprobacion: '2026-06-01', estado: 'finalizado' }),
  ]);
  const { enMarcha, porEmpezar } = proyectosDelRecorrido(data);
  assert.deepEqual(enMarcha.map((item) => item.id), ['a']);
  assert.deepEqual(porEmpezar.map((item) => item.id), ['b']);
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

test('se proponen como participantes quienes coordinan proyectos en marcha y siguen activos', () => {
  const coordina = (responsableId) => ({ responsableId, responsabilidad: 'coordina' });
  const data = datos([
    proyecto('a', { fechaAprobacion: '2026-06-01', asignaciones: [coordina('r-1'), coordina('r-3')] }),
    proyecto('b', { asignaciones: [coordina('r-2')] }),
  ]);
  assert.deepEqual(participantesSugeridos(data), ['r-1']);
  assert.deepEqual(participantesSugeridos(datos([proyecto('a', { fechaAprobacion: '2026-06-01' })])), []);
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
  assert.deepStrictEqual(recorrido.enMarcha.map((p) => p.id), ['p-cuanti']);
  assert.deepStrictEqual(recorrido.otros.map((p) => p.id), ['p-cuali']);
  assert.deepStrictEqual(participantesSugeridos(data), ['jefa', 'analista', 'kamila']);
});

test('sin perfil ni estructura, la reunión recorre todo como antes', () => {
  const data = { ...conEstructura(), ajustes: {} };
  assert.strictEqual(equipoDeLaReunion(data), null);
  assert.strictEqual(proyectosDelRecorrido(data).enMarcha.length, 2);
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

test('un «Tema para reunión» de una nota anterior se sugiere cuando llega su fecha', async () => {
  const { temasDeNotas } = await import('./reunion-estatus.js');
  const data = { bitacora: [
    { id: 'e-1', proyectoId: 'p-1', fecha: '2026-09-29', texto: 'Algo\n**Tema para reunión:** mencionarles el riesgo @[12 oct](fecha:2026-10-12)' },
    { id: 'e-2', proyectoId: 'p-1', fecha: '2026-09-29', texto: '**Tema para reunión:** preguntar por la convocatoria' },
  ] };
  assert.deepEqual([...(temasDeNotas(data, '2026-10-05').get('p-1') ?? [])].map((t) => t.texto), ['preguntar por la convocatoria']);
  const temas = temasDeNotas(data, '2026-10-12').get('p-1');
  assert.equal(temas.length, 2);
});

test('un tema ya conversado en una nota posterior no se vuelve a sugerir', async () => {
  const { temasDeNotas } = await import('./reunion-estatus.js');
  const data = { bitacora: [
    { id: 'e-1', proyectoId: 'p-1', fecha: '2026-09-29', texto: '**Tema para reunión:** preguntar por la convocatoria' },
    { id: 'e-2', proyectoId: 'p-1', fecha: '2026-10-06', texto: 'preguntar por la convocatoria: van 12 de 20' },
  ] };
  assert.equal(temasDeNotas(data, '2026-10-13').get('p-1'), undefined);
});
