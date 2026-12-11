import test from 'node:test';
import assert from 'node:assert/strict';
import {
  avancePorPersona,
  cicloRevisionEntregables,
  compromisosHorizonte,
  desempenoRealizacion,
  flujoPlanPorProyecto,
  medianaDias,
  permanenciaPorFase,
  trabajoEnCursoPorPersona,
} from './coordination.js';
import { GRUPO_EQUIPO_CUANTITATIVO_ID } from './domain.js';

const HOY = '2026-07-20'; // lunes

function baseData() {
  return {
    responsables: [
      { id: 'r-ana', nombre: 'Ana', estado: 'activo', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID },
      { id: 'r-luis', nombre: 'Luis', estado: 'activo', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID },
      // Retirada del equipo cuantitativo: nunca vuelve a medirse.
      { id: 'r-reti', nombre: 'Retirada', estado: 'retirado', grupoId: GRUPO_EQUIPO_CUANTITATIVO_ID },
      // Activa pero fuera del equipo cuantitativo: participa sin métricas.
      { id: 'r-vera', nombre: 'Vera', estado: 'activo', grupoId: 'g-equipo-pulso' },
    ],
    proyectos: [
      {
        id: 'p1', nombre: 'Alfa', estado: 'ejecucion', condicionOperativa: 'operativo',
        etapaEstudio: 'campo',
        historialEtapasEstudio: [
          { id: 'm1', desde: null, hacia: 'precampo', fecha: '2026-06-01' },
          { id: 'm2', desde: 'precampo', hacia: 'campo', fecha: '2026-07-01' },
        ],
        entregables: [
          {
            id: 'd1', nombre: 'Informe piloto', fecha: '2026-07-24', estado: 'en_revision',
            responsableId: 'r-ana',
            transiciones: [
              { de: 'pendiente', a: 'en_curso', fecha: '2026-07-01T12:00:00.000Z' },
              { de: 'en_curso', a: 'en_revision', fecha: '2026-07-10T12:00:00.000Z' },
              { de: 'en_revision', a: 'en_curso', fecha: '2026-07-12T12:00:00.000Z' },
              { de: 'en_curso', a: 'en_revision', fecha: '2026-07-16T12:00:00.000Z' },
            ],
          },
          {
            id: 'd2', nombre: 'Base final', fecha: '2026-07-30', estado: 'entregado',
            transiciones: [
              { de: 'en_curso', a: 'en_revision', fecha: '2026-07-02T12:00:00.000Z' },
              { de: 'en_revision', a: 'aprobado', fecha: '2026-07-06T12:00:00.000Z' },
              { de: 'aprobado', a: 'entregado', fecha: '2026-07-08T12:00:00.000Z' },
            ],
          },
          { id: 'd3', nombre: 'Sin historia', fecha: '2026-08-05', estado: 'pendiente' },
        ],
      },
      {
        id: 'p2', nombre: 'Beta', estado: 'ejecucion', condicionOperativa: 'pausado',
        etapaEstudio: 'inicio', historialEtapasEstudio: [], entregables: [
          { id: 'd4', nombre: 'No cuenta', fecha: '2026-07-22', estado: 'pendiente' },
        ],
      },
      {
        id: 'p3', nombre: 'Gama', estado: 'finalizado', condicionOperativa: 'operativo',
        etapaEstudio: 'cierre', historialEtapasEstudio: [], entregables: [],
      },
    ],
    macros: [
      {
        id: 'ma1', proyectoId: 'p1', nombre: 'Campo urbano', responsableId: 'r-ana',
        responsableIds: ['r-ana', 'r-luis'],
        estado: 'en_curso', inicio: '2026-07-13', fin: '2026-07-24',
      },
      {
        id: 'ma2', proyectoId: 'p1', nombre: 'Diseño muestral', responsableId: 'r-luis',
        estado: 'hecha', inicio: '2026-06-01', fin: '2026-07-10',
        realizacion: { ejecutor: 'pulso', responsableIds: ['r-luis'], confirmadoEn: '2026-07-08T15:00:00.000Z' },
      },
      {
        id: 'ma3', proyectoId: 'p2', nombre: 'Pausada', responsableId: 'r-ana',
        estado: 'en_curso', inicio: '2026-07-13', fin: '2026-07-31',
      },
      {
        id: 'ma4', proyectoId: 'p1', nombre: 'Entrenamiento', responsableId: null,
        estado: 'en_curso', inicio: '2026-07-06', fin: '2026-07-17',
      },
      // Asignada solo a Vera (no medible): fuera del horizonte de 30 días para
      // no alterar los compromisos; declara la actividad fuera de medición.
      {
        id: 'ma5', proyectoId: 'p1', nombre: 'Difusión externa', responsableId: 'r-vera',
        estado: 'en_curso', inicio: '2026-07-13', fin: '2026-08-31',
      },
    ],
    micros: [
      {
        id: 'mi1', proyectoId: 'p1', nombre: 'Llamadas de control', responsableId: 'r-ana',
        estado: 'pendiente', fecha: '2026-07-22', dias: 1,
      },
      {
        id: 'mi2', proyectoId: 'p1', nombre: 'Consistencia rápida', responsableId: 'r-luis',
        estado: 'hecha', fecha: '2026-07-10', dias: 1,
        realizacion: { ejecutor: 'pulso', responsableIds: ['r-luis'], confirmadoEn: '2026-07-13T09:00:00.000Z' },
      },
      // Confirmada por una integrante no medible: no entra a los tiempos.
      {
        id: 'mi3', proyectoId: 'p1', nombre: 'Nota de difusión', responsableId: 'r-vera',
        estado: 'hecha', fecha: '2026-07-14', dias: 1,
        realizacion: { ejecutor: 'pulso', responsableIds: ['r-vera'], confirmadoEn: '2026-07-20T09:00:00.000Z' },
      },
    ],
  };
}

test('medianaDias devuelve null sin datos y la mediana entera con ellos', () => {
  assert.equal(medianaDias([]), null);
  assert.equal(medianaDias([3]), 3);
  assert.equal(medianaDias([1, 5]), 3);
  assert.equal(medianaDias([1, 2, 9]), 2);
});

test('trabajoEnCursoPorPersona acota el roster a medibles y separa lo sin responsable', () => {
  const { personas, sinResponsable, fueraDeMedicion } = trabajoEnCursoPorPersona(baseData(), HOY);
  // Solo el equipo cuantitativo activo se mide; Vera y la retirada no entran.
  assert.deepEqual(personas.map((p) => p.responsableId), ['r-ana', 'r-luis']);
  const ana = personas.find((p) => p.responsableId === 'r-ana');
  // La macro del proyecto en pausa no cuenta como trabajo en marcha.
  assert.deepEqual(ana.actividades.map((a) => a.id), ['ma1']);
  assert.equal(ana.actividades[0].diasDesdeInicioPlan, 7);
  assert.equal(ana.actividades[0].vencida, false);
  // La actividad multi-persona aparece en la fila de CADA asignado medible.
  const luis = personas.find((p) => p.responsableId === 'r-luis');
  assert.deepEqual(luis.actividades.map((a) => a.id), ['ma1']);
  assert.deepEqual(sinResponsable.map((a) => a.id), ['ma4']);
  assert.equal(sinResponsable[0].vencida, true);
  // Lo asignado solo a no medibles se declara, no se oculta con ceros.
  assert.equal(fueraDeMedicion, 1); // ma5 de Vera
});

test('compromisosHorizonte agrupa por semana y separa vencidos', () => {
  const horizonte = compromisosHorizonte(baseData(), HOY, 30);
  // ma4 venció el 17 jul; nada del proyecto pausado entra.
  assert.deepEqual(horizonte.vencidos.map((i) => i.id), ['ma4']);
  assert.ok(horizonte.semanas.every((s) => s.items.every((i) => i.proyectoId === 'p1')));
  const ids = horizonte.proximos.map((i) => i.id);
  // d2 ya está entregado: no vuelve a aparecer como compromiso.
  assert.deepEqual(ids, ['mi1', 'ma1', 'd1', 'd3']);
  assert.equal(horizonte.en7, 3); // ma1 (24), mi1 (22), d1 (24)
  assert.equal(horizonte.semanas[0].semana, '2026-07-20');
  // Los compromisos exponen a TODOS los asignados de la actividad.
  const ma1 = horizonte.proximos.find((i) => i.id === 'ma1');
  assert.deepEqual(ma1.responsableIds, ['r-ana', 'r-luis']);
  assert.equal(ma1.responsableId, 'r-ana');
});

test('compromisosHorizonte lee el equipo actual del entregable, no el campo heredado', () => {
  const data = baseData();
  const d1 = data.proyectos[0].entregables.find((e) => e.id === 'd1');
  delete d1.responsableId;
  d1.responsableIds = ['r-luis'];
  d1.encargadoEntregaId = 'r-ana';
  const item = compromisosHorizonte(data, HOY, 30).proximos.find((i) => i.id === 'd1');
  assert.deepEqual(item.responsableIds, ['r-luis', 'r-ana']);
  assert.equal(item.responsableId, 'r-luis');
});

test('flujoPlanPorProyecto reparte pendiente / en curso / hecha', () => {
  const flujo = flujoPlanPorProyecto(baseData());
  // Solo cartera en marcha: el proyecto pausado no aparece en el flujo.
  assert.deepEqual(flujo.map((f) => f.proyectoId), ['p1']);
  const p1 = flujo[0];
  assert.deepEqual(
    { pendiente: p1.pendiente, enCurso: p1.enCurso, hecha: p1.hecha, total: p1.total },
    { pendiente: 1, enCurso: 3, hecha: 3, total: 7 }
  );
});

test('desempenoRealizacion compara confirmación persistida contra fin planificado', () => {
  const desempeno = desempenoRealizacion(baseData());
  // mi3 (confirmada por Vera, no medible) queda fuera de los tiempos.
  assert.equal(desempeno.confirmadas, 2);
  assert.ok(!desempeno.items.some((item) => item.id === 'mi3'));
  assert.equal(desempeno.adelantadas, 1); // ma2: confirmada el 08 vs fin 10
  assert.equal(desempeno.conAtraso, 1); // mi2: confirmada el 13 vs fin 10
  assert.equal(desempeno.aTiempo, 0);
  assert.equal(desempeno.medianaDesvioDias, 1); // mediana de [-2, 3] → 1 (redondeo)
});

test('desempenoRealizacion sin confirmaciones declara cero sin inventar', () => {
  const data = baseData();
  data.macros = data.macros.map((m) => ({ ...m, realizacion: null }));
  data.micros = data.micros.map((m) => ({ ...m, realizacion: null }));
  const desempeno = desempenoRealizacion(data);
  assert.equal(desempeno.confirmadas, 0);
  assert.equal(desempeno.medianaDesvioDias, null);
});

test('cicloRevisionEntregables mide pases, reincidencia y espera actual', () => {
  const ciclo = cicloRevisionEntregables(baseData(), HOY);
  assert.equal(ciclo.conHistorial, 2);
  assert.equal(ciclo.entregablesRevisados, 2);
  assert.equal(ciclo.pasesARevision, 3);
  assert.equal(ciclo.reincidencias, 1); // d1 volvió a revisión
  assert.equal(ciclo.revisionesCerradas, 1); // d2: 02 → 06 jul
  assert.equal(ciclo.medianaDiasRevision, 4);
  assert.deepEqual(ciclo.enRevision.map((e) => e.id), ['d1']);
  assert.equal(ciclo.enRevision[0].diasEnRevision, 4); // 16 → 20 jul
});

test('cicloRevisionEntregables sin transiciones queda en cero declarado', () => {
  const data = baseData();
  data.proyectos = data.proyectos.map((p) => ({
    ...p,
    entregables: lista(p.entregables).map(({ transiciones: _omit, ...e }) => e),
  }));
  function lista(v) { return Array.isArray(v) ? v : []; }
  const ciclo = cicloRevisionEntregables(data, HOY);
  assert.equal(ciclo.conHistorial, 0);
  assert.equal(ciclo.pasesARevision, 0);
  assert.equal(ciclo.medianaDiasRevision, null);
  // El entregable en revisión sin historia no recibe una espera inventada.
  assert.equal(ciclo.enRevision[0].diasEnRevision, null);
});

test('permanenciaPorFase agrega tramos cerrados y el tramo vigente hasta hoy', () => {
  const permanencia = permanenciaPorFase(baseData(), HOY);
  assert.equal(permanencia.proyectosConHistorial, 1);
  const precampo = permanencia.etapas.find((e) => e.etapa === 'precampo');
  assert.deepEqual(
    { estancias: precampo.estancias, abiertas: precampo.abiertas, medianaDias: precampo.medianaDias },
    { estancias: 1, abiertas: 0, medianaDias: 30 }
  );
  const campo = permanencia.etapas.find((e) => e.etapa === 'campo');
  assert.deepEqual(
    { estancias: campo.estancias, abiertas: campo.abiertas, medianaDias: campo.medianaDias },
    { estancias: 0, abiertas: 1, medianaDias: 19 }
  );
  // El orden respeta la secuencia canónica de etapas del estudio.
  assert.deepEqual(permanencia.etapas.map((e) => e.etapa), ['precampo', 'campo']);
});

test('compromisosHorizonte suma la fecha final y los controles Pulso como fechas clave', () => {
  const data = { ...baseData(), ajustes: { modulos: { riesgos: true } } };
  const alfa = data.proyectos[0];
  alfa.deadline = '2026-08-10'; // 21 días desde HOY
  alfa.asignaciones = [
    { id: 'a1', responsableId: 'r-luis', responsabilidad: 'coordina' },
    { id: 'a2', responsableId: 'r-ana', responsabilidad: 'ejecuta' },
  ];
  alfa.controles = [
    { id: 'planificacion', estado: 'en_curso', fechaObjetivo: '2026-07-15', responsableId: 'r-ana' },
    { id: 'transferencia', estado: 'aprobado', fechaObjetivo: '2026-07-01', responsableId: 'r-luis' },
    { id: 'instrumentos', estado: 'no_aplica', fechaObjetivo: '2026-07-25' },
    { id: 'campo', estado: 'pendiente', fechaObjetivo: '2026-07-27' },
  ];
  // El proyecto en pausa no aporta su fecha final.
  data.proyectos[1].deadline = '2026-07-25';
  const horizonte = compromisosHorizonte(data, HOY, 30);

  // Fecha final dentro de 30 días: fecha clave con quien coordina.
  const final = horizonte.proximos.find((i) => i.kind === 'fecha-final');
  assert.equal(final.proyectoId, 'p1');
  assert.equal(final.clave, true);
  assert.equal(final.dias, 21);
  assert.deepEqual(final.responsableIds, ['r-luis']);
  assert.ok(!horizonte.proximos.some((i) => i.kind === 'fecha-final' && i.proyectoId === 'p2'));

  // Control vencido y no cumplido: fuera de fecha, con su responsable.
  const vencido = horizonte.vencidos.find((i) => i.kind === 'control');
  assert.equal(vencido.id, 'planificacion');
  assert.equal(vencido.clave, true);
  assert.equal(vencido.responsableId, 'r-ana');
  assert.equal(vencido.nombre, 'Control · Planificación inicial');
  // Control abierto sin responsable: próximo, sin responsable inventado.
  const campo = horizonte.proximos.find((i) => i.kind === 'control');
  assert.equal(campo.id, 'campo');
  assert.deepEqual(campo.responsableIds, []);
  // Controles cumplidos (aprobado o no aplica) no aparecen.
  const controles = [...horizonte.vencidos, ...horizonte.proximos].filter((i) => i.kind === 'control');
  assert.deepEqual(controles.map((i) => i.id), ['planificacion', 'campo']);

  // Macros y micros son operativas: siguen en «Todo» con clave: false.
  const ma1 = horizonte.proximos.find((i) => i.id === 'ma1');
  assert.equal(ma1.kind, 'macro');
  assert.equal(ma1.clave, false);
  assert.equal(horizonte.proximos.find((i) => i.id === 'mi1').clave, false);
  assert.equal(horizonte.proximos.find((i) => i.id === 'd1').clave, true);

  // La lectura «Fechas clave» deja fuera macros y micros y recuenta.
  assert.ok(horizonte.clave.proximos.every((i) => i.clave));
  assert.deepEqual(horizonte.clave.proximos.map((i) => i.id), ['d1', 'campo', 'd3', 'p1']);
  assert.deepEqual(horizonte.clave.vencidos.map((i) => i.id), ['planificacion']);
  assert.equal(horizonte.clave.en7, 2); // d1 (24) y campo (27)
  assert.equal(horizonte.clave.en30, 4);
  assert.equal(horizonte.en30, horizonte.proximos.length);
});

test('avancePorPersona: hechas, en curso, pendientes y vencidas del equipo cuantitativo en proyectos en marcha', () => {
  const data = baseData();
  const filas = avancePorPersona(data, HOY);
  // Vera no es medible; la retirada no se mide; la macro del proyecto en
  // pausa no cuenta. La macro de Ana y Luis cuenta para ambos.
  assert.deepEqual(filas.map((f) => f.responsableId), ['r-luis', 'r-ana']);
  assert.deepEqual(filas.find((f) => f.responsableId === 'r-ana'), {
    responsableId: 'r-ana', hecha: 0, enCurso: 1, pendiente: 1, vencidas: 0, total: 2,
  });
  assert.deepEqual(filas.find((f) => f.responsableId === 'r-luis'), {
    responsableId: 'r-luis', hecha: 2, enCurso: 1, pendiente: 0, vencidas: 0, total: 3,
  });
  // Una abierta con el fin ya pasado cuenta como vencida y sube a la persona.
  data.micros.find((m) => m.id === 'mi1').fecha = '2026-07-15';
  const conVencida = avancePorPersona(data, HOY);
  assert.equal(conVencida[0].responsableId, 'r-ana');
  assert.equal(conVencida[0].vencidas, 1);
  // `ids` recorta a Mi equipo.
  assert.deepEqual(avancePorPersona(data, HOY, new Set(['r-luis'])).map((f) => f.responsableId), ['r-luis']);
});
