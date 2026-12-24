import test from 'node:test';
import assert from 'node:assert/strict';
import {
  derivarEventosCalendario, detectarProyecto, esEvento, horarioEventoTexto, grupoMedidoId, responsablesMedibles, GRUPO_EQUIPO_CUANTITATIVO_ID, migrarDatos,
  ESTADO_ENTREGABLE, ESTADO_ENTREGABLE_LABEL, entregableCerrado,
  ESFUERZO_FACTOR, matrizCarga, responsableMedible, responsablesDeActividad,
  macroAceptaEntregables, entregableRequiereReasignacion,
  diasLaborables, feriadosSet, esFeriado, feriadoDe,
  fechasDeEvento,
} from './domain.js';
import { omitirFechaDeEvento, updEvento } from './mutators.js';

const idsUnicos = (lista) => new Set(lista.map((item) => item.id)).size === lista.length;

test('la carga pesa por esfuerzo declarado y cada responsable asignado la carga completa', () => {
  const data = {
    proyectos: [{ id: 'p-1', estado: 'activo' }],
    macros: [{
      id: 'm-1', proyectoId: 'p-1', inicio: '2026-07-20', fin: '2026-07-21',
      estado: 'pendiente', esfuerzo: 'intenso', responsableIds: ['r-a', 'r-b'],
    }],
    micros: [{
      id: 'mi-1', proyectoId: 'p-1', fecha: '2026-07-20', dias: 1,
      estado: 'pendiente', esfuerzo: 'ligero', responsableId: 'r-a',
    }],
  };
  const semana = '2026-07-20';
  const carga = matrizCarga(data, [semana]).get(semana);
  // Macro intensa de 2 días laborables: 2 × 1.5 = 3 por persona asignada.
  assert.equal(carga.get('r-b').dias, 2 * ESFUERZO_FACTOR.intenso);
  // r-a suma además la micro ligera de 1 día (0.5).
  assert.equal(carga.get('r-a').dias, 2 * ESFUERZO_FACTOR.intenso + 1 * ESFUERZO_FACTOR.ligero);
  assert.deepEqual(responsablesDeActividad(data.macros[0]), ['r-a', 'r-b']);
});

test('diasLaborables excluye feriados solo cuando se le pasa el set', () => {
  // Lun 20 a vie 24 de jul 2026; 22 marcado feriado.
  const feriados = new Set(['2026-07-22']);
  assert.deepEqual(
    diasLaborables('2026-07-20', '2026-07-24'),
    ['2026-07-20', '2026-07-21', '2026-07-22', '2026-07-23', '2026-07-24'],
    'sin set, mantiene todos los L–V (geometría intacta)'
  );
  assert.deepEqual(
    diasLaborables('2026-07-20', '2026-07-24', feriados),
    ['2026-07-20', '2026-07-21', '2026-07-23', '2026-07-24'],
    'con set, el feriado deja de ser día laborable'
  );
});

test('los selectores de feriado leen la lista normalizada', () => {
  const data = { feriados: [{ fecha: '2026-12-24', nombre: '' }] };
  assert.equal(esFeriado(data, '2026-07-28'), true);
  assert.equal(esFeriado(data, '2026-12-24'), true);
  assert.equal(esFeriado(data, '2026-07-30'), false);
  assert.equal(feriadosSet(data).has('2026-12-25'), true, 'los nacionales valen sin cargarlos');
  assert.equal(feriadoDe(data, '2026-07-28').nombre, 'Fiestas Patrias');
  assert.equal(feriadoDe(data, '2026-07-30'), null);
});

test('matrizCarga no acumula carga en un feriado que la actividad cruza', () => {
  const data = {
    proyectos: [{ id: 'p-1', estado: 'activo' }],
    macros: [{
      id: 'm-1', proyectoId: 'p-1', inicio: '2026-07-20', fin: '2026-07-22',
      estado: 'pendiente', esfuerzo: 'moderado', responsableIds: ['r-a'],
    }],
    micros: [],
    feriados: [{ fecha: '2026-07-22', nombre: 'Feriado' }],
  };
  const semana = '2026-07-20';
  const carga = matrizCarga(data, [semana]).get(semana);
  // Lun 20 y mar 21 cargan; mié 22 (feriado) no. 2 días × factor moderado.
  assert.equal(carga.get('r-a').dias, 2 * ESFUERZO_FACTOR.moderado);
});

test('sólo el equipo cuantitativo es medible; el resto participa sin métricas', () => {
  assert.equal(responsableMedible({ id: 'r-1', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID }), true);
  assert.equal(responsableMedible({ id: 'r-2', grupoId: 'g-otro' }), false);
  assert.equal(responsableMedible({ id: 'r-3', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID, estado: 'retirado' }), false);
});

test('el ciclo del entregable es canónico, etiquetado y sólo "entregado" cierra', () => {
  assert.deepEqual(ESTADO_ENTREGABLE, ['pendiente', 'en_curso', 'en_revision', 'aprobado', 'entregado']);
  for (const estado of ESTADO_ENTREGABLE) {
    assert.equal(typeof ESTADO_ENTREGABLE_LABEL[estado], 'string');
    assert.equal(entregableCerrado({ estado }), estado === 'entregado');
  }
});

test('solo la macro-hoja acepta entregables; con micros exige reasignar a una micro', () => {
  const data = {
    macros: [{ id: 'm-hoja', proyectoId: 'p' }, { id: 'm-padre', proyectoId: 'p' }],
    micros: [{ id: 'mi-1', proyectoId: 'p', macroId: 'm-padre' }],
  };
  assert.equal(macroAceptaEntregables(data, 'm-hoja'), true);
  assert.equal(macroAceptaEntregables(data, 'm-padre'), false);
  assert.equal(macroAceptaEntregables(data, null), false);
  // Un entregable colgado de la macro-hoja está en regla; colgado de la macro
  // con micros quedó fuera y debe reasignarse. Un entregable de micro nunca.
  assert.equal(entregableRequiereReasignacion(data, { macroId: 'm-hoja' }), false);
  assert.equal(entregableRequiereReasignacion(data, { macroId: 'm-padre' }), true);
  assert.equal(entregableRequiereReasignacion(data, { microId: 'mi-1' }), false);
});

test('un dataset anterior a v3 conserva lo del usuario y no reinyecta una cartera empaquetada', () => {
  const origen = {
    version: 2,
    responsables: [{ id: 'r-propia', nombre: 'Persona Ficticia', rol: 'practicante', iniciales: 'PF' }],
    proyectos: [{
      id: 'p-propio', codigo: 'FIC-2026', nombre: 'Estudio ficticio',
      cliente: 'Cliente ficticio', estado: 'activo', deadline: '2026-09-15',
      etapas: [], insumos: [], entregables: [], riesgos: [], asignaciones: [], responsableIds: [],
    }],
    macros: [{ id: 'm-propia', proyectoId: 'p-propio', nombre: 'Actividad propia' }],
    bitacora: [{ id: 'b-propia', proyectoId: 'p-propio', texto: 'Nota propia' }],
  };

  const migrado = migrarDatos(origen);

  assert.equal(migrado.version, 8);
  assert.deepEqual(migrado.proyectos.map((p) => p.id), ['p-propio']);
  assert.deepEqual(migrado.macros.map((m) => m.id), ['m-propia']);
  assert.deepEqual(migrado.bitacora.map((b) => b.id), ['b-propia']);
  assert.deepEqual(migrado.responsables.map((r) => r.nombre), ['Persona Ficticia']);
  assert.deepEqual(migrado.gruposEquipo.map((grupo) => grupo.nombre), ['Equipo Pulso', 'Equipo cuantitativo']);
});

test('un dataset sin versión ni datos queda vacío: la app no trae cartera propia', () => {
  for (const origen of [undefined, {}, { version: 1 }]) {
    const migrado = migrarDatos(origen);
    assert.equal(migrado.version, 8);
    assert.equal(migrado.proyectos.length, 0);
    assert.equal(migrado.macros.length, 0);
    assert.equal(migrado.responsables.length, 0);
    assert.equal(migrado.bitacora.length, 0);
  }
});

test('la migración es idempotente y mantiene identificadores únicos', () => {
  const unaVez = migrarDatos({
    version: 2, responsables: [], proyectos: [], macros: [], micros: [],
    bitacora: [], eventos: [], oportunidades: [],
  });
  const dosVeces = migrarDatos(structuredClone(unaVez));

  for (const clave of ['gruposEquipo', 'responsables', 'proyectos', 'macros', 'micros', 'bitacora', 'eventos']) {
    assert.equal(dosVeces[clave].length, unaVez[clave].length, `${clave} conserva su cardinalidad`);
    assert.ok(idsUnicos(dosVeces[clave]), `${clave} conserva ids únicos`);
  }
  assert.deepEqual(dosVeces, unaVez);
});

test('desde v3 conserva registros del usuario y agrega los grupos una sola vez', () => {
  const migrado = migrarDatos({
    version: 3,
    responsables: [{
      id: 'r-usuario', nombre: 'Persona real', rol: 'analista', iniciales: 'PR', grupoId: 'g-propio',
    }],
    gruposEquipo: [{ id: 'g-propio', nombre: 'Laboratorio' }],
    oportunidades: [{ id: 'op-1', nombre: 'Estudio', estado: 'no_continuar', motivoNoPresentada: 'plazo' }],
  });
  assert.equal(migrado.version, 8);
  assert.equal(migrado.responsables[0].grupoId, 'g-propio');
  assert.deepEqual(migrado.gruposEquipo.map((grupo) => grupo.nombre), [
    'Laboratorio', 'Equipo Pulso', 'Equipo cuantitativo',
  ]);
  assert.equal(migrado.oportunidades[0].estado, 'no_continuar');
  assert.equal(migrado.oportunidades[0].motivoNoPresentada, 'plazo');
  assert.equal(migrado.oportunidades[0].tipoCliente, 'externo_publico');
  assert.ok(migrado.oportunidades[0].fechaIdentificada);
});

test('desde v4 conserva la configuración exacta de grupos, incluso si se eliminan los iniciales', () => {
  const migrado = migrarDatos({
    version: 4,
    gruposEquipo: [{ id: 'g-propio', nombre: 'Equipo editado' }],
    responsables: [{ id: 'r-1', nombre: 'Ana', rol: 'consultor', iniciales: 'AN', grupoId: 'g-propio' }],
  });
  assert.deepEqual(migrado.gruposEquipo, [{ id: 'g-propio', nombre: 'Equipo editado' }]);
  assert.equal(migrado.responsables[0].grupoId, 'g-propio');
});

test('la v5 normaliza disponibilidad semanal, conserva el último registro y descarta huérfanos', () => {
  const migrado = migrarDatos({
    version: 4,
    responsables: [{ id: 'r-1', nombre: 'Ana', rol: 'analista', iniciales: 'AN' }],
    disponibilidades: [
      { responsableId: 'r-1', semana: '2026-07-22', horasDisponibles: 24, motivo: 'Campo' },
      { responsableId: 'r-1', semana: '2026-07-20', horasDisponibles: 16, motivo: 'Jornada parcial' },
      { responsableId: 'r-huerfano', semana: '2026-07-20', horasDisponibles: 8 },
    ],
  });

  assert.equal(migrado.version, 8);
  assert.deepEqual(migrado.disponibilidades, [{
    responsableId: 'r-1', semana: '2026-07-20', horasDisponibles: 16,
    motivo: 'Jornada parcial', nota: '',
  }]);
  assert.deepEqual(migrarDatos(structuredClone(migrado)), migrado);
});

test('la v6 activa personas legacy y conserva retiradas de forma idempotente', () => {
  const migrado = migrarDatos({
    version: 5,
    responsables: [
      { id: 'r-1', nombre: 'Ana' },
      { id: 'r-2', nombre: 'Luis', estado: 'retirado', retiradoEn: '2026-07-01T10:00:00.000Z' },
    ],
  });
  assert.deepEqual(migrado.responsables.map(({ id, estado, retiradoEn }) => ({ id, estado, retiradoEn })), [
    { id: 'r-1', estado: 'activo', retiradoEn: null },
    { id: 'r-2', estado: 'retirado', retiradoEn: '2026-07-01T10:00:00.000Z' },
  ]);
  assert.deepEqual(migrarDatos(structuredClone(migrado)), migrado);
});

test('la v7 separa ESTADO, ETAPA y pausa sin inventar una etapa ambigua', () => {
  const migrado = migrarDatos({
    version: 6,
    proyectos: [
      { id: 'p-fuente', estado: 'activo', estadoFuente: 'Ejecución', etapaPipeline: 'diseno', etapaFuente: 'Precampo' },
      { id: 'p-ambiguo', estado: 'pausado', etapaPipeline: 'diseno' },
      { id: 'p-final', estado: 'cerrado', etapaPipeline: 'cierre', desempeno: {} },
    ],
  });
  assert.deepEqual(migrado.proyectos.map(({ estado, condicionOperativa, etapaEstudio, etapaEstudioRevisionPendiente }) => ({ estado, condicionOperativa, etapaEstudio, etapaEstudioRevisionPendiente })), [
    { estado: 'ejecucion', condicionOperativa: 'operativo', etapaEstudio: 'precampo', etapaEstudioRevisionPendiente: false },
    { estado: 'ejecucion', condicionOperativa: 'pausado', etapaEstudio: 'inicio', etapaEstudioRevisionPendiente: true },
    { estado: 'finalizado', condicionOperativa: 'operativo', etapaEstudio: 'inicio', etapaEstudioRevisionPendiente: true },
  ]);
  assert.deepEqual(migrado.catalogos.estadosProyecto.map(({ id, nombre }) => ({ id, nombre })), [
    { id: 'iniciado', nombre: 'Iniciado' },
    { id: 'planificacion', nombre: 'Planificación' },
    { id: 'ejecucion', nombre: 'Ejecución' },
    { id: 'finalizado', nombre: 'Finalizado' },
  ]);
});

test('proyecta el estado operativo y la continuidad de los comités en calendario', () => {
  const base = { proyectos: [], responsables: [], macros: [], micros: [], eventos: [{
    id: 'ev-1', titulo: 'Comité', tipo: 'reunion', fecha: '2026-07-20', estado: 'cancelado',
    origenComite: { tipo: 'cartera', agenda: [{ itemId: 'a' }], cancelacion: { fecha: '2026-07-18', motivo: 'Cambio de corte.' } },
  }, {
    id: 'ev-2', titulo: 'Comité', tipo: 'reunion', fecha: '2026-07-21', estado: 'pendiente',
    origenComite: { tipo: 'cartera', agenda: [{ itemId: 'a' }], reconvocadaDe: 'ev-1' },
  }] };
  const eventos = derivarEventosCalendario(base);
  assert.deepEqual(eventos.map((evento) => [evento.estadoComite, evento.esReconvocatoria]), [
    ['cancelado', false], ['programado', true],
  ]);
});

test('uno o varios entregables vinculados usan la macro como única fuente de fechas del calendario', () => {
  const base = {
    proyectos: [{
      id: 'p-1', codigo: 'P-1', nombre: 'Proyecto', color: '#123456', estado: 'activo',
      asignaciones: [], responsableIds: [], etapas: [],
      entregables: [
        { id: 'd-1', macroId: 'm-1', nombre: 'Informe final', fecha: '2026-07-24', estado: 'pendiente' },
        { id: 'd-3', macroId: 'm-1', nombre: 'Base procesada', fecha: '2026-07-24', estado: 'entregado' },
        { id: 'd-2', nombre: 'Cierre externo', fecha: '2026-07-30', estado: 'pendiente' },
      ],
    }],
    responsables: [], eventos: [], micros: [],
    macros: [{
      id: 'm-1', proyectoId: 'p-1', etapaId: null, nombre: 'Informe final',
      inicio: '2026-07-24', fin: '2026-07-28', responsableId: null, estado: 'pendiente',
    }],
  };

  const eventos = derivarEventosCalendario(base);
  const informe = eventos.filter((evento) => evento.titulo === 'Informe final');

  assert.equal(informe.length, 1);
  assert.deepEqual(informe[0], {
    id: 'macro:m-1', sourceId: 'm-1', sourceKind: 'macro', titulo: 'Informe final', tipo: 'actividad',
    fechaInicio: '2026-07-24', fechaFin: '2026-07-28', todoElDia: true, proyectoId: 'p-1',
    responsableIds: [], descripcion: 'Macro del cronograma, 2 entregables vinculados', color: '#123456',
    nota: '', quienes: [], quienesIds: [],
    estado: 'pendiente', esEntregable: true, entregableId: 'd-1',
    entregableIds: ['d-1', 'd-3'], entregablesCount: 2,
  });
  assert.equal(eventos.find((evento) => evento.titulo === 'Cierre externo')?.sourceKind, 'entregable');
});

test('completar todas las tareas no suplanta el cierre formal del proyecto', () => {
  const proyecto = { id: 'p-1', estado: 'activo', etapaPipeline: 'cierre', etapas: [] };
  const data = {
    proyectos: [proyecto],
    macros: [{ id: 'm-1', proyectoId: 'p-1', estado: 'hecha' }],
    micros: [{ id: 'mi-1', proyectoId: 'p-1', estado: 'hecha' }],
  };

  assert.deepEqual(detectarProyecto(data, proyecto, '2026-07-19'), {});
});

test('la capacitación del equipo es de Campo, como en el importador', () => {
  const proyecto = { id: 'p-1', estado: 'ejecucion', etapaPipeline: null, etapas: [{ id: 'e-1', nombre: 'Capacitación del equipo', inicio: '2026-09-01', fin: '2026-10-30' }] };
  assert.equal(detectarProyecto({ macros: [], micros: [] }, proyecto, '2026-09-30').pipeline, 'campo');
  const diseno = { ...proyecto, etapas: [{ ...proyecto.etapas[0], nombre: 'Diseño muestral' }] };
  assert.equal(detectarProyecto({ macros: [], micros: [] }, diseno, '2026-09-30').pipeline, 'diseno');
});

test('un evento es una macro marcada de un solo día', () => {
  assert.equal(esEvento({ evento: true, inicio: '2026-10-05', fin: '2026-10-05' }), true);
  assert.equal(esEvento({ evento: true, inicio: '2026-10-05', fin: '2026-10-06' }), false);
  assert.equal(esEvento({ inicio: '2026-10-05', fin: '2026-10-05' }), false);
  assert.equal(esEvento(null), false);
});

test('un evento con hora se lee con su hora y ocupa su franja en el calendario', () => {
  const evento = { evento: true, inicio: '2026-10-20', fin: '2026-10-20', horaInicio: '09:00', horaFin: '11:00' };
  assert.equal(horarioEventoTexto(evento), 'de 09:00 a 11:00');
  assert.equal(horarioEventoTexto({ ...evento, horaFin: null }), 'a las 09:00');
  assert.equal(horarioEventoTexto({ ...evento, fin: '2026-10-21' }), '', 'una macro de varios días no tiene hora');
  assert.equal(horarioEventoTexto({ inicio: '2026-10-20', fin: '2026-10-20', horaInicio: '09:00' }), '', 'sin evento no hay hora');
  const data = {
    proyectos: [{ id: 'p1', nombre: 'Uno', estado: 'ejecucion', etapas: [], entregables: [] }],
    macros: [
      { id: 'm1', proyectoId: 'p1', nombre: 'Capacitación', ...evento },
      { id: 'm2', proyectoId: 'p1', nombre: 'Campo', inicio: '2026-10-21', fin: '2026-10-25' },
    ],
    micros: [], eventos: [],
  };
  const items = derivarEventosCalendario(data);
  const cap = items.find((item) => item.id === 'macro:m1');
  assert.deepEqual([cap.horaInicio, cap.horaFin, cap.todoElDia, cap.eventoDelPlan], ['09:00', '11:00', false, true]);
  const campo = items.find((item) => item.id === 'macro:m2');
  assert.deepEqual([campo.todoElDia, campo.eventoDelPlan], [true, undefined]);
});

test('el calendario operativo excluye finalizados y no atribuye hitos a todo el equipo', () => {
  const data = {
    proyectos: [{
      id: 'p-activo', nombre: 'Activo', color: '#123456', estado: 'activo', deadline: '2026-07-30',
      etapas: [{ id: 'e-1', nombre: 'Campo', inicio: '2026-07-20', fin: '2026-07-24' }],
      entregables: [{ id: 'd-1', nombre: 'Informe', fecha: '2026-07-29', estado: 'pendiente' }],
      responsableIds: ['r-historica'],
      asignaciones: [{ responsableId: 'r-coordina', responsabilidad: 'coordina' }],
    }, {
      id: 'p-cerrado', nombre: 'Cerrado', color: '#654321', estado: 'cerrado', deadline: '2026-07-18',
      etapas: [{ id: 'e-2', nombre: 'Cierre', inicio: '2026-07-17', fin: '2026-07-18' }],
      entregables: [], responsableIds: [], asignaciones: [],
    }],
    responsables: [],
    eventos: [
      { id: 'ev-activo', titulo: 'Reunión activa', fecha: '2026-07-22', proyectoId: 'p-activo' },
      { id: 'ev-cerrado', titulo: 'Reunión cerrada', fecha: '2026-07-18', proyectoId: 'p-cerrado' },
    ],
    macros: [
      { id: 'm-activa', proyectoId: 'p-activo', nombre: 'Macro activa', inicio: '2026-07-20', fin: '2026-07-21', responsableId: 'r-ejecuta', estado: 'pendiente' },
      { id: 'm-cerrada', proyectoId: 'p-cerrado', nombre: 'Macro cerrada', inicio: '2026-07-17', fin: '2026-07-18', responsableId: 'r-ejecuta', estado: 'hecha' },
    ],
    micros: [],
  };

  const eventos = derivarEventosCalendario(data);
  assert.equal(eventos.some((evento) => evento.proyectoId === 'p-cerrado'), false);
  assert.deepEqual(eventos.find((evento) => evento.sourceKind === 'etapa')?.responsableIds, []);
  assert.deepEqual(eventos.find((evento) => evento.sourceKind === 'entregable')?.responsableIds, []);
  assert.deepEqual(eventos.find((evento) => evento.sourceKind === 'deadline')?.responsableIds, []);
  assert.deepEqual(eventos.find((evento) => evento.sourceKind === 'macro')?.responsableIds, ['r-ejecuta']);
});

test('factorDeEsfuerzo: 5 es una jornada normal y cada punto es una quinta parte', async () => {
  const { factorDeEsfuerzo, nivelDeEsfuerzo, esfuerzoDeActividad } = await import('./domain.js');
  assert.equal(factorDeEsfuerzo(5), 1);
  assert.equal(factorDeEsfuerzo(8), 1.6);
  assert.equal(factorDeEsfuerzo(1), 0.2);
  assert.equal(factorDeEsfuerzo(10), 2);
  // Sin declarar o inválido: jornada normal.
  assert.equal(factorDeEsfuerzo(undefined), 1);
  assert.equal(factorDeEsfuerzo('brutal'), 1);
  // La escala anterior se traduce al leer.
  assert.deepEqual(['ligero', 'moderado', 'intenso'].map(nivelDeEsfuerzo), [3, 5, 8]);
  assert.equal(esfuerzoDeActividad({}), 5);
});

test('contar pone el sustantivo en número', async () => {
  const { contar } = await import('./domain.js');
  assert.equal(contar(1, 'proyecto activo', 'proyectos activos'), '1 proyecto activo');
  assert.equal(contar(0, 'día', 'días'), '0 días');
  assert.equal(contar(3, 'cambio', 'cambios'), '3 cambios');
});

test('un entregable agendado con hora se ve como su evento, no repetido como ítem de todo el día', async () => {
  const { derivarEventosCalendario } = await import('./domain.js');
  const data = {
    proyectos: [{ id: 'p-1', nombre: 'P', estado: 'ejecucion', etapas: [], entregables: [
      { id: 'd-1', nombre: 'Informe', estado: 'pendiente', fecha: '2026-10-10' },
      { id: 'd-2', nombre: 'Acta', estado: 'pendiente', fecha: '2026-10-02', macroId: 'ma-1' },
    ] }],
    macros: [{ id: 'ma-1', proyectoId: 'p-1', nombre: 'Reunión', estado: 'pendiente', inicio: '2026-10-02', fin: '2026-10-02' }],
    micros: [], responsables: [], bitacora: [], feriados: [],
    eventos: [
      { id: 'ev-1', titulo: 'Informe', tipo: 'reunion', fecha: '2026-10-10', horaInicio: '15:00', horaFin: '16:00', estado: 'pendiente', responsableIds: [], origenEntregable: { proyectoId: 'p-1', entregableId: 'd-1' } },
      { id: 'ev-2', titulo: 'Reunión', tipo: 'reunion', fecha: '2026-10-02', horaInicio: '10:00', horaFin: '11:00', estado: 'pendiente', responsableIds: [], origenEntregable: { proyectoId: 'p-1', entregableId: 'd-2' } },
    ],
  };
  const ids = derivarEventosCalendario(data).map((item) => item.id);
  assert.ok(!ids.includes('entregable:p-1:d-1'));
  assert.ok(!ids.includes('macro:ma-1'));
  assert.ok(ids.some((id) => id.startsWith('evento:ev-1')));
  assert.equal(derivarEventosCalendario(data).find((item) => item.id.startsWith('evento:ev-1')).origenEntregable.entregableId, 'd-1');
});

test('el equipo que se mide se reconoce por su nombre si no tiene el id fijo', () => {
  const personas = [
    { id: 'r1', nombre: 'Renzo', estado: 'activo', grupoId: 'ge-propio' },
    { id: 'r2', nombre: 'Kamila', estado: 'activo', grupoId: 'ge-propio' },
    { id: 'r3', nombre: 'Gabriela', estado: 'activo', grupoId: 'ge-cuali' },
    { id: 'r4', nombre: 'Ulises', estado: 'retirado', grupoId: 'ge-propio' },
  ];
  const propio = { gruposEquipo: [{ id: 'ge-propio', nombre: 'Equipo Cuantitativo' }, { id: 'ge-cuali', nombre: 'Equipo cualitativo' }], responsables: personas };
  assert.equal(grupoMedidoId(propio), 'ge-propio');
  assert.deepEqual(responsablesMedibles(propio).map((p) => p.nombre), ['Renzo', 'Kamila']);
  const conFijo = { gruposEquipo: [{ id: GRUPO_EQUIPO_CUANTITATIVO_ID, nombre: 'Equipo cuantitativo' }, { id: 'ge-propio', nombre: 'Equipo cuantitativo' }], responsables: [{ id: 'a', estado: 'activo', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID }] };
  assert.equal(grupoMedidoId(conFijo), GRUPO_EQUIPO_CUANTITATIVO_ID, 'la demo sigue igual');
  assert.equal(responsablesMedibles({ gruposEquipo: [], responsables: personas }).length, 0);
  // «Cuantitativo» a secas, o un único grupo, también es el equipo medido (18 dic).
  assert.equal(grupoMedidoId({ gruposEquipo: [{ id: 'ge-a', nombre: 'Cuali' }, { id: 'ge-c', nombre: 'Cuantitativo' }] }), 'ge-c');
  assert.equal(grupoMedidoId({ gruposEquipo: [{ id: 'ge-unico', nombre: 'Analistas' }] }), 'ge-unico');
  assert.equal(grupoMedidoId({ gruposEquipo: [{ id: 'ge-a', nombre: 'Analistas' }, { id: 'ge-b', nombre: 'Campo' }] }), GRUPO_EQUIPO_CUANTITATIVO_ID);
});

test('hoyISO da el día de Lima aunque el reloj del equipo esté en otra zona', async () => {
  const { hoyISO, ZONA_HORARIA } = await import('./domain.js');
  assert.equal(ZONA_HORARIA, 'America/Lima');
  // 23:30 en Lima del 11 dic = 04:30 UTC del 12 dic.
  assert.equal(hoyISO(new Date('2026-12-12T04:30:00Z')), '2026-12-11');
  // 00:30 en Lima del 12 dic = 05:30 UTC del 12 dic.
  assert.equal(hoyISO(new Date('2026-12-12T05:30:00Z')), '2026-12-12');
  assert.match(hoyISO(), /^\d{4}-\d{2}-\d{2}$/);
});

test('uid no repite ids aunque se pidan muchos en el mismo milisegundo', async () => {
  const { uid } = await import('./domain.js');
  const ids = Array.from({ length: 5000 }, () => uid('m'));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => /^m-[0-9a-z]+-[0-9a-z]+$/.test(id)));
});

test('calendario: la micro dice de qué macro es y quién la hace; macro y micro traen su nota', () => {
  const data = {
    proyectos: [{ id: 'p', nombre: 'P', color: '#123456', estado: 'activo', entregables: [], etapas: [] }],
    responsables: [{ id: 'r1', nombre: 'Ulises Ramos' }],
    macros: [{ id: 'm', proyectoId: 'p', nombre: 'Tablas de Acreditación', inicio: '2026-12-21', fin: '2026-12-30', responsableIds: ['r1'], nota: 'Con el formato nuevo' }],
    micros: [{ id: 'u', proyectoId: 'p', macroId: 'm', nombre: 'Entrega final', fecha: '2026-12-23', dias: 1, responsableIds: ['r1'] }],
    eventos: [], bitacora: [],
  };
  const eventos = derivarEventosCalendario(data);
  const micro = eventos.find((e) => e.sourceKind === 'micro');
  assert.equal(micro.macroNombre, 'Tablas de Acreditación');
  assert.deepEqual(micro.quienes, ['Ulises']);
  assert.equal(eventos.find((e) => e.sourceKind === 'macro').nota, 'Con el formato nuevo');
});

test('fmtSegunAnio omite el año en curso y lo dice si es otro', async () => {
  const { fmtSegunAnio } = await import('./domain.js');
  assert.equal(fmtSegunAnio('2026-12-23', '2026-12-18'), '23 dic');
  assert.equal(fmtSegunAnio('2027-01-06', '2026-12-18'), '6 ene 2027');
  assert.equal(fmtSegunAnio('2027-01-06'), '6 ene 2027');
});

test('fmtCorto y fmtLargo no rompen sin fecha', async () => {
  const { fmtCorto, fmtLargo } = await import('./domain.js');
  assert.equal(fmtCorto(null), '');
  assert.equal(fmtLargo(undefined), '');
  assert.equal(fmtCorto(''), '');
  assert.equal(fmtCorto('2027-02-05'), '5 feb');
});

test('eliminar una fecha de un evento que se repite deja las demás', () => {
  const evento = { id: 'ev', titulo: 'Estatus', fecha: '2026-12-14', recurrencia: 'semanal', recurrenciaHasta: '2027-01-04' };
  const base = { proyectos: [], eventos: [evento] };
  const sinUna = omitirFechaDeEvento('ev', '2026-12-28')(base);
  assert.deepEqual(fechasDeEvento(sinUna.eventos[0]), ['2026-12-14', '2026-12-21', '2027-01-04']);
  assert.equal(omitirFechaDeEvento('ev', '2026-12-29')(base), base);
  // Mover la serie corre también la fecha eliminada.
  const movida = updEvento('ev', { ...sinUna.eventos[0], fecha: '2026-12-15', recurrenciaHasta: '2027-01-05' })(sinUna);
  assert.deepEqual(fechasDeEvento(movida.eventos[0]), ['2026-12-15', '2026-12-22', '2027-01-05']);
  const ninguna = fechasDeEvento(evento).reduce((d, fecha) => omitirFechaDeEvento('ev', fecha)(d), base);
  assert.deepEqual(ninguna.eventos, []);
});

test('las fases en otro orden no dan por cerrado ni por empezado el proyecto', () => {
  const fase = (nombre, inicio, fin) => ({ id: nombre, nombre, inicio, fin });
  const proyecto = { id: 'p-1', estado: 'planificacion', etapaPipeline: null, etapas: [fase('Ejecución', '2026-11-02', '2027-02-26'), fase('Kickoff', '2026-09-07', '2026-10-09')] };
  assert.deepEqual(detectarProyecto({ macros: [], micros: [] }, proyecto, '2026-10-20'), { estado: 'ejecucion' });
  assert.deepEqual(detectarProyecto({ macros: [], micros: [] }, proyecto, '2026-08-20'), { pipeline: 'diseno' });
});
