import test from 'node:test';
import assert from 'node:assert/strict';
import { alternativasReconvocacionComite, alternativasReprogramacionComite, decisionRequerida, prepararComiteCartera } from './committee-planning.js';
import { pulsoReferenceData } from './pulso-reference.js';
import { migrarDatos } from './domain.js';

const datos = () => ({
  proyectos: [{
    id: 'p-1', codigo: 'QA-01', nombre: 'Estudio QA', estado: 'activo', deadline: '2026-07-17',
    responsableIds: ['r-1'], asignaciones: [{ responsableId: 'r-1', responsabilidad: 'coordina' }],
    etapas: [], entregables: [], riesgos: [], controles: [],
  }],
  responsables: [{ id: 'r-1', nombre: 'Ana Coordinadora', rol: 'Analista' }],
  eventos: [{
    id: 'ev-ocupado', titulo: 'Revisión previa', fecha: '2026-07-20', horaInicio: '09:00', horaFin: '10:00',
    responsableIds: ['r-1'], recurrencia: 'ninguna', estado: 'pendiente',
  }],
  macros: [], micros: [], bitacora: [], oportunidades: [],
});

test('propone el primer bloque laborable libre para quienes deben decidir', () => {
  const plan = prepararComiteCartera(datos(), '2026-07-18');
  assert.equal(plan.agenda.length, 2, 'incluye la decisión contractual y el compromiso próximo');
  assert.equal(plan.criticas, 1);
  assert.deepEqual(plan.participantes, ['r-1']);
  assert.deepEqual(plan.recomendado, { fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00' });
  assert.match(plan.agenda[0].decision, /cierre|reprogramación/);
});

test('propone el lunes siguiente para la reunión de estatus de proyectos', () => {
  const plan = prepararComiteCartera(datos(), '2026-07-22');
  assert.deepEqual(plan.participantes, ['r-1']);
  assert.deepEqual(plan.recomendado, { fecha: '2026-07-27', horaInicio: '09:00', horaFin: '10:00' });
  assert.equal(plan.criterioRecomendado, 'lunes');
});

test('pasa al lunes de la semana siguiente si ese lunes está ocupado para un participante', () => {
  const data = datos();
  data.eventos.push({
    id: 'ev-lunes-ocupado', titulo: 'Trabajo de campo', fecha: '2026-07-27', horaInicio: '08:00', horaFin: '17:00',
    responsableIds: ['r-1'], recurrencia: 'ninguna', estado: 'pendiente',
  });
  const plan = prepararComiteCartera(data, '2026-07-22');
  assert.deepEqual(plan.recomendado, { fecha: '2026-08-03', horaInicio: '09:00', horaFin: '10:00' });
  assert.equal(plan.criterioRecomendado, 'lunes');
});

test('vuelve al primer horario libre si los próximos tres lunes están ocupados', () => {
  const data = datos();
  for (const fecha of ['2026-07-27', '2026-08-03', '2026-08-10']) {
    data.eventos.push({
      id: `ev-${fecha}`, titulo: 'Trabajo de campo', fecha, horaInicio: '08:00', horaFin: '17:00',
      responsableIds: ['r-1'], recurrencia: 'ninguna', estado: 'pendiente',
    });
  }
  const plan = prepararComiteCartera(data, '2026-07-22');
  assert.deepEqual(plan.recomendado, { fecha: '2026-07-23', horaInicio: '09:00', horaFin: '10:00' });
  assert.equal(plan.criterioRecomendado, 'primer-libre');
});

test('distingue señales nuevas de la agenda ya congelada en un comité', () => {
  const data = datos();
  const inicial = prepararComiteCartera(data, '2026-07-18');
  data.eventos.push({
    id: 'ev-comite', titulo: 'Comité de cartera', fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00',
    responsableIds: ['r-1'], recurrencia: 'ninguna', estado: 'pendiente',
    origenComite: { tipo: 'cartera', agenda: inicial.agenda },
  });
  const actualizado = prepararComiteCartera(data, '2026-07-18');
  assert.equal(actualizado.programado.id, 'ev-comite');
  assert.equal(actualizado.nuevas.length, 0);
});

test('ofrece una decisión segura para fuentes todavía no especializadas', () => {
  assert.equal(decisionRequerida({ tipo: 'desconocida' }), 'Definir responsable, decisión y fecha de comprobación.');
});

test('prioriza la evidencia crítica de los cronogramas reales en una agenda densa', () => {
  const plan = prepararComiteCartera(migrarDatos(pulsoReferenceData()), '2026-07-18');
  assert.equal(plan.agenda.length, 6);
  assert.ok(plan.agenda.every((item) => item.prioridad === 'critica'));
  assert.ok(plan.agenda.some((item) => item.tipo === 'actividad'));
  assert.ok(plan.agenda.some((item) => item.tipo === 'entregable'));
});

test('propone bloques alternativos sin cruzar a las personas convocadas', () => {
  const data = datos();
  data.eventos.push({
    id: 'ev-comite', titulo: 'Comité de cartera', fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00',
    responsableIds: ['r-1'], recurrencia: 'ninguna', estado: 'pendiente',
    origenComite: { tipo: 'cartera', agenda: [{ itemId: 'a' }] },
  });
  const alternativas = alternativasReprogramacionComite(data, 'ev-comite', '2026-07-18', 3);
  assert.deepEqual(alternativas, [
    { fecha: '2026-07-20', horaInicio: '15:00', horaFin: '16:00' },
    { fecha: '2026-07-21', horaInicio: '09:00', horaFin: '10:00' },
    { fecha: '2026-07-21', horaInicio: '11:00', horaFin: '12:00' },
  ]);
});

test('recalcula disponibilidad para una sesión cancelada antes de reconvocarla', () => {
  const data = datos();
  data.eventos.push({
    id: 'ev-cancelado', titulo: 'Comité de cartera', fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00',
    responsableIds: ['r-1'], recurrencia: 'ninguna', estado: 'cancelado',
    origenComite: { tipo: 'cartera', cancelacion: { fecha: '2026-07-18', motivo: 'Cambio de corte ejecutivo.' }, agenda: [{ itemId: 'a' }] },
  });
  assert.deepEqual(alternativasReconvocacionComite(data, 'ev-cancelado', '2026-07-18', 2), [
    { fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00' },
    { fecha: '2026-07-20', horaInicio: '15:00', horaFin: '16:00' },
  ]);
  assert.deepEqual(alternativasReprogramacionComite(data, 'ev-cancelado', '2026-07-18'), []);
});
