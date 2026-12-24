import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analizarPlanCapacidad, capacidadEfectivaPorSemana, diagnosticoEsfuerzoDiario,
  nivelCargaDiaria, nivelEsfuerzoActividad,
} from './capacity-planning.js';
import { normalizarAjustesCarga } from './domain.js';
import { aplicarReprogramacionCarga } from './mutators.js';
import { datosCargaPorGrupo } from './team-management.js';

function escenario(deadline = '2026-10-28') {
  return {
    proyectos: [{ id: 'p-1', codigo: 'CAP-01', nombre: 'Capacidad', estado: 'activo', deadline, etapas: [] }],
    responsables: [{ id: 'r-1', nombre: 'Ana' }],
    macros: [{
      id: 'm-1', proyectoId: 'p-1', nombre: 'Trabajo principal', estado: 'pendiente',
      inicio: '2026-08-31', fin: '2026-09-04', responsableId: 'r-1',
    }],
    micros: [{
      id: 'mi-1', proyectoId: 'p-1', nombre: 'Control puntual', estado: 'pendiente',
      fecha: '2026-09-02', dias: 1, responsableId: 'r-1',
    }],
    bitacora: [],
  };
}

const semanas = ['2026-08-31', '2026-09-07', '2026-09-14'];

test('propone el movimiento mínimo que elimina exceso sin crear otra sobrecarga', () => {
  const plan = analizarPlanCapacidad(escenario(), semanas);
  assert.equal(plan.excesoTotal, 1);
  assert.equal(plan.celdasSobrecargadas, 1);
  assert.equal(plan.sobrecargas[0].dias, 6);
  assert.equal(plan.sugerencias[0].kind, 'micro');
  assert.equal(plan.sugerencias[0].tipoAjuste, 'mover');
  assert.equal(plan.sugerencias[0].propuesta.inicio, '2026-09-09');
  assert.equal(plan.sugerencias[0].excesoPortafolioDespues, 0);
});

test('prefiere reasignar dentro del equipo y del mismo rol cuando conserva las fechas', () => {
  const data = escenario();
  data.responsables.push({ id: 'r-2', nombre: 'Luis', rol: 'analista' });
  data.responsables[0].rol = 'analista';
  data.proyectos[0].responsableIds = ['r-1', 'r-2'];
  data.proyectos[0].asignaciones = [
    { responsableId: 'r-1', responsabilidad: 'coordina' },
    { responsableId: 'r-2', responsabilidad: 'apoya' },
  ];
  const sugerencia = analizarPlanCapacidad(data, semanas).sugerencias[0];
  assert.equal(sugerencia.tipoAjuste, 'reasignar');
  assert.equal(sugerencia.responsableDestinoId, 'r-2');
  assert.deepEqual(sugerencia.propuesta, sugerencia.original);

  const actualizado = aplicarReprogramacionCarga(sugerencia, '2026-08-15')(data);
  assert.equal(actualizado.micros[0].responsableId, 'r-2');
  assert.match(actualizado.bitacora[0].texto, /se reasignó de Ana a Luis/);
});

test('reasignar cambia la lista de responsables, con su esfuerzo, y la sugerencia no vuelve a salir', () => {
  const data = escenario();
  data.responsables.push({ id: 'r-2', nombre: 'Luis', rol: 'analista' }, { id: 'r-9', nombre: 'Coordinación', rol: 'coordinacion' });
  data.responsables[0].rol = 'analista';
  data.proyectos[0].responsableIds = ['r-1', 'r-2'];
  const sugerencia = analizarPlanCapacidad(data, semanas).sugerencias[0];
  assert.equal(sugerencia.tipoAjuste, 'reasignar');
  // Lo guardado lleva la lista, que es la que manda, y puede tener a alguien más.
  Object.assign(data.micros.find((mi) => mi.id === sugerencia.tareaId), {
    responsableIds: ['r-9', 'r-1'], responsableId: 'r-9', esfuerzoPorResponsable: { 'r-9': 'alto', 'r-1': 'bajo' },
  });
  const actualizado = aplicarReprogramacionCarga(sugerencia, '2026-08-15')(data);
  const micro = actualizado.micros.find((mi) => mi.id === sugerencia.tareaId);
  assert.deepEqual(micro.responsableIds, ['r-9', 'r-2']);
  assert.equal(micro.responsableId, 'r-9');
  assert.deepEqual(micro.esfuerzoPorResponsable, { 'r-9': 'alto', 'r-2': 'bajo' });
  assert.match(actualizado.bitacora.at(-1).texto, /se reasignó de Ana a Luis/);
  // Ya no es de Ana: aplicarla otra vez no cambia nada ni deja otra nota.
  assert.equal(aplicarReprogramacionCarga(sugerencia, '2026-08-15')(actualizado), actualizado);
});

test('propone reasignar también lo que ya guarda su lista de responsables', () => {
  const data = escenario();
  data.responsables[0].rol = 'analista';
  data.responsables.push({ id: 'r-2', nombre: 'Luis', rol: 'analista' });
  data.proyectos[0].responsableIds = ['r-1', 'r-2'];
  data.macros[0].responsableIds = ['r-1'];
  Object.assign(data.micros[0], { responsableIds: ['r-1'], esfuerzoPorResponsable: { 'r-1': 'alto' } });
  const sugerencia = analizarPlanCapacidad(data, semanas).sugerencias[0];
  assert.equal(sugerencia.tipoAjuste, 'reasignar');
  // Quien va segundo en la lista también se puede aliviar.
  data.responsables.push({ id: 'r-9', nombre: 'Coordinación', rol: 'coordinacion' });
  Object.assign(data.micros[0], { responsableIds: ['r-9', 'r-1'], responsableId: 'r-9' });
  const segunda = analizarPlanCapacidad(data, semanas).sugerencias[0];
  assert.deepEqual([segunda.responsableId, segunda.responsableDestinoId], ['r-1', 'r-2']);
});

test('no recomienda movimientos que rompen el deadline contractual', () => {
  const plan = analizarPlanCapacidad(escenario('2026-09-04'), semanas);
  assert.equal(plan.excesoTotal, 1);
  assert.deepEqual(plan.sugerencias, []);
});

test('aplica una propuesta vigente y deja una decisión trazable en bitácora', () => {
  const data = escenario();
  const sugerencia = analizarPlanCapacidad(data, semanas).sugerencias[0];
  const actualizado = aplicarReprogramacionCarga(sugerencia, '2026-08-15')(data);
  assert.equal(actualizado.micros[0].fecha, '2026-09-09');
  assert.equal(actualizado.bitacora.length, 1);
  assert.equal(actualizado.bitacora[0].tipo, 'decision');
  assert.match(actualizado.bitacora[0].texto, /reduce el exceso estimado de 1 a 0 días de carga/);
});

test('rechaza silenciosamente una propuesta obsoleta', () => {
  const data = escenario();
  const sugerencia = analizarPlanCapacidad(data, semanas).sugerencias[0];
  data.micros[0].fecha = '2026-09-03';
  assert.equal(aplicarReprogramacionCarga(sugerencia, '2026-08-15')(data), data);
});

test('el filtro de equipo acota matriz, exceso y propuestas al mismo grupo', () => {
  const data = escenario();
  data.gruposEquipo = [
    { id: 'g-cuanti', nombre: 'Equipo cuantitativo' },
    { id: 'g-pulso', nombre: 'Equipo Pulso' },
  ];
  data.responsables[0] = { ...data.responsables[0], grupoId: 'g-cuanti' };
  data.responsables.push({ id: 'r-2', nombre: 'Luis', grupoId: 'g-pulso' });
  data.macros.push({
    id: 'm-2', proyectoId: 'p-1', nombre: 'Trabajo Pulso', estado: 'pendiente',
    inicio: '2026-08-31', fin: '2026-09-04', responsableId: 'r-2',
  });
  data.micros.push({
    id: 'mi-2', proyectoId: 'p-1', nombre: 'Control Pulso', estado: 'pendiente',
    fecha: '2026-09-02', dias: 1, responsableId: 'r-2',
  });

  const plan = analizarPlanCapacidad(datosCargaPorGrupo(data, 'g-cuanti'), semanas);
  assert.deepEqual([...plan.matriz.get(semanas[0]).keys()], ['r-1']);
  assert.deepEqual(plan.sobrecargas.map((carga) => carga.responsableId), ['r-1']);
  assert.ok(plan.sugerencias.every((sugerencia) => sugerencia.responsableId === 'r-1'));
});

test('usa la disponibilidad semanal efectiva para detectar exceso y evaluar reasignaciones', () => {
  const data = escenario();
  data.disponibilidades = [{
    responsableId: 'r-1', semana: semanas[0], horasDisponibles: 32,
    motivo: 'Jornada parcial', nota: '',
  }];

  const plan = analizarPlanCapacidad(data, semanas);

  assert.equal(plan.sobrecargas[0].capacidadDias, 4);
  assert.equal(plan.sobrecargas[0].dias, 6);
  assert.equal(plan.sobrecargas[0].exceso, 2);
  assert.equal(plan.excesoTotal, 2);
});

test('no propone reasignar a una persona sin disponibilidad suficiente esa semana', () => {
  const data = escenario();
  data.responsables = [
    { id: 'r-1', nombre: 'Ana', rol: 'analista' },
    { id: 'r-2', nombre: 'Luis', rol: 'analista' },
  ];
  data.proyectos[0].responsableIds = ['r-1', 'r-2'];
  data.proyectos[0].asignaciones = [
    { responsableId: 'r-1', responsabilidad: 'coordina' },
    { responsableId: 'r-2', responsabilidad: 'apoya' },
  ];
  data.disponibilidades = [{ responsableId: 'r-2', semana: semanas[0], horasDisponibles: 0 }];

  const plan = analizarPlanCapacidad(data, semanas);

  assert.equal(plan.sugerencias.some((item) => item.tipoAjuste === 'reasignar'), false);
  assert.equal(plan.sugerencias[0]?.tipoAjuste, 'mover');
});

test('no propone reasignar a una persona solo histórica cuando ya existen asignaciones formales', () => {
  const data = escenario();
  data.responsables = [
    { id: 'r-1', nombre: 'Ana', rol: 'analista' },
    { id: 'r-historica', nombre: 'Luz', rol: 'analista' },
  ];
  data.proyectos[0].responsableIds = ['r-1', 'r-historica'];
  data.proyectos[0].asignaciones = [
    { responsableId: 'r-1', responsabilidad: 'coordina' },
  ];

  const plan = analizarPlanCapacidad(data, semanas);

  assert.equal(plan.sugerencias.some((item) => item.tipoAjuste === 'reasignar'), false);
  assert.equal(plan.sugerencias[0]?.tipoAjuste, 'mover');
});

test('distribuye macros y micros por cada día laborable y acumula su esfuerzo', () => {
  const data = escenario();
  data.macros[0] = {
    ...data.macros[0], inicio: '2026-08-31', fin: '2026-09-11', estado: 'en_curso',
  };
  data.micros[0] = {
    ...data.micros[0], fecha: '2026-09-04', dias: 2, estado: 'pendiente',
  };

  const diagnostico = diagnosticoEsfuerzoDiario(
    data, ['r-1'], '2026-08-31', '2026-09-11'
  );
  const carga = diagnostico.porResponsable.get('r-1');

  assert.equal(diagnostico.dias.length, 10, 'excluye sábados y domingos');
  assert.equal(carga.get('2026-09-03').esfuerzo, 1, 'la macro se distribuye en todo el rango');
  assert.equal(carga.get('2026-09-04').esfuerzo, 2, 'la micro suma esfuerzo adicional');
  assert.equal(carga.get('2026-09-07').micros, 1, 'la micro continúa el lunes, no el fin de semana');
  assert.equal(carga.get('2026-09-11').macros, 1, 'la macro conserva la segunda semana');
});

test('un feriado no suma esfuerzo aunque la actividad lo cruce', () => {
  const data = escenario();
  data.macros[0] = { ...data.macros[0], inicio: '2026-08-31', fin: '2026-09-04', estado: 'en_curso' };
  data.micros = [];
  data.feriados = [{ fecha: '2026-09-03', nombre: 'Feriado de prueba' }];

  const diagnostico = diagnosticoEsfuerzoDiario(data, ['r-1'], '2026-08-31', '2026-09-04');
  const carga = diagnostico.porResponsable.get('r-1');

  assert.equal(diagnostico.dias.length, 5, 'el feriado permanece en el eje L–V (se muestra en gris)');
  assert.equal(diagnostico.dias.includes('2026-09-03'), true, 'la columna del feriado sigue presente');
  assert.ok(diagnostico.feriados.has('2026-09-03'), 'el diagnóstico expone el set de feriados');
  assert.equal(carga.get('2026-09-03').esfuerzo, 0, 'el feriado no acumula carga aunque la actividad lo cruce');
  assert.equal(carga.get('2026-09-02').esfuerzo, 1, 'los días previos conservan su carga');
  assert.equal(carga.get('2026-09-04').esfuerzo, 1, 'la actividad sigue cruzando y cargando tras el feriado');
});

test('clasifica exposición de actividad y tensión diaria con umbrales explícitos', () => {
  assert.equal(nivelEsfuerzoActividad(2).id, 'acotado');
  assert.equal(nivelEsfuerzoActividad(8).id, 'elevado');
  assert.equal(nivelEsfuerzoActividad(12).id, 'intensivo');
  assert.equal(nivelCargaDiaria(0), 0);
  assert.equal(nivelCargaDiaria(1), 2);
  assert.equal(nivelCargaDiaria(2), 3);
  assert.equal(nivelCargaDiaria(3), 4);
});

test('los márgenes configurables corren los umbrales de alto y crítico', () => {
  // Más tolerante: se admite una actividad extra antes de "alto" y dos antes de "crítico".
  const tolerante = { margenAlto: 1, margenCritico: 2 };
  assert.equal(nivelCargaDiaria(2, 1, tolerante), 2, 'una sobre capacidad sigue siendo sostenido');
  assert.equal(nivelCargaDiaria(3, 1, tolerante), 3, 'dos sobre capacidad es alto');
  assert.equal(nivelCargaDiaria(4, 1, tolerante), 4, 'tres sobre capacidad es crítico');
  // Más estricto: cualquier exceso salta directo a crítico.
  const estricto = { margenAlto: 0, margenCritico: 1 };
  assert.equal(nivelCargaDiaria(2, 1, estricto), 3);
  assert.equal(nivelCargaDiaria(3, 1, estricto), 4);
});

// ---- capacidad efectiva del grupo por semana (override + tolerancia) ----
test('normalizarAjustesCarga sanea la tolerancia y los overrides de capacidad', () => {
  const n = normalizarAjustesCarga({
    margenAlto: 1, margenCritico: 1, toleranciaGrupoDias: -3,
    capacidadSemanal: { '2026-09-28': 6, basura: 9, '2026-10-05': -2, '2026-10-12': 4.3 },
  });
  assert.equal(n.toleranciaGrupoDias, 0, 'tolerancia negativa cae a 0');
  assert.equal(n.margenCritico, 2, 'crítico se mantiene por encima de alto');
  assert.deepEqual(n.capacidadSemanal, { '2026-09-28': 6, '2026-10-12': 4.5 },
    'descarta clave inválida y valor no positivo; redondea a medios días');
});

test('capacidadEfectivaPorSemana deriva de disponibilidad y respeta override y tolerancia', () => {
  const data = {
    responsables: [{ id: 'r-1' }, { id: 'r-2' }],
    disponibilidades: [],
    ajustesCarga: { capacidadSemanal: { '2026-09-28': 6 }, toleranciaGrupoDias: 2 },
  };
  const cap = capacidadEfectivaPorSemana(data, data.responsables, ['2026-09-21', '2026-09-28']);
  const derivada = cap.get('2026-09-21');
  assert.equal(derivada.derivada, 10, '2 personas × 5 días por defecto');
  assert.equal(derivada.efectiva, 10);
  assert.equal(derivada.tieneOverride, false);
  assert.equal(derivada.umbral, 12, 'capacidad + tolerancia');
  const override = cap.get('2026-09-28');
  assert.equal(override.efectiva, 6, 'usa el override manual');
  assert.equal(override.tieneOverride, true);
  assert.equal(override.umbral, 8, 'override + tolerancia');
});

test('cambiar el aporte de una sola actividad da la misma carga que recalcular todo', async () => {
  const { aportesCarga, matrizCarga, matrizDesdeAportes, addDays: sumar, lunesDe: lunes } = await import('./domain.js');
  const { demoDataset } = await import('./demo-dataset.js');
  const hoy = '2026-10-26';
  const data = demoDataset({ hoy });
  const semanas = Array.from({ length: 4 }, (_, i) => sumar(lunes(hoy), i * 7));
  const base = aportesCarga(data, semanas);
  const plano = (matriz) => JSON.stringify(matriz, (k, v) => (v instanceof Map ? [...v.entries()] : v));
  assert.equal(plano(matrizDesdeAportes(semanas, base)), plano(matrizCarga(data, semanas)));
  let casos = 0;
  for (const [key, kind] of [['macros', 'macro'], ['micros', 'micro']]) {
    for (const item of data[key]) {
      const cambios = [
        kind === 'macro' ? { inicio: sumar(item.inicio, 7), fin: sumar(item.fin, 7) } : { fecha: sumar(item.fecha, 7) },
        { responsableId: data.responsables[0].id },
      ];
      for (const cambio of cambios) {
        const simulado = { ...data, [key]: data[key].map((x) => (x.id === item.id ? { ...x, ...cambio } : x)) };
        // Cambia con el resto de su macro: el día de una micro no se cuenta dos veces.
        const familia = kind === 'macro' ? item.id : item.macroId;
        const nuevos = aportesCarga({
          ...simulado,
          macros: simulado.macros.filter((x) => x.id === familia),
          micros: simulado.micros.filter((x) => x.id === item.id || (familia && x.macroId === familia)),
        }, semanas);
        const aportes = base.map((aporte) => nuevos.find((x) => x.kind === aporte.kind && x.id === aporte.id) ?? aporte);
        assert.equal(plano(matrizDesdeAportes(semanas, aportes)), plano(matrizCarga(simulado, semanas)), `${kind} ${item.nombre}`);
        casos += 1;
      }
    }
  }
  assert.ok(casos >= 20, `casos probados: ${casos}`);
});
