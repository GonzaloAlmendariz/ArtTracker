import test from 'node:test';
import assert from 'node:assert/strict';
import { alternativasReprogramacionComite, decisionRequerida } from './committee-planning.js';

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

test('ofrece una decisión segura para fuentes todavía no especializadas', () => {
  assert.equal(decisionRequerida({ tipo: 'desconocida' }), 'Definir responsable, decisión y fecha de comprobación.');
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

test('una reunión cancelada no ofrece horarios: ya no se reconvoca', () => {
  const data = datos();
  data.eventos.push({
    id: 'ev-cancelado', titulo: 'Comité de cartera', fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00',
    responsableIds: ['r-1'], recurrencia: 'ninguna', estado: 'cancelado',
    origenComite: { tipo: 'cartera', cancelacion: { fecha: '2026-07-18', motivo: 'Cambio de corte ejecutivo.' }, agenda: [{ itemId: 'a' }] },
  });
  assert.deepEqual(alternativasReprogramacionComite(data, 'ev-cancelado', '2026-07-18'), []);
});
