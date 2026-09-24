import test from 'node:test';
import assert from 'node:assert/strict';
import { leerComiteCalendario } from './calendar-committee.js';

const data = {
  proyectos: [{ id: 'p-1', codigo: 'P-01', nombre: 'Estudio de prueba' }],
  responsables: [
    { id: 'r-1', nombre: 'Ana Coordinadora' },
    { id: 'r-2', nombre: 'Luis Responsable' },
  ],
  eventos: [{
    id: 'ev-1', responsableIds: ['r-1', 'fantasma'],
    origenComite: {
      tipo: 'cartera',
      reprogramaciones: [{
        fechaCambio: '2026-07-18',
        desde: { fecha: '2026-07-20', horaInicio: '09:00', horaFin: '10:00' },
        hasta: { fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00' },
      }],
      logisticaHistorial: [{
        fechaCambio: '2026-07-18', desde: { ubicacion: '', enlace: '' },
        hasta: { ubicacion: 'Sala Directorio', enlace: 'https://meet.example.com/comite' },
      }],
      agenda: [{
        itemId: 'riesgo:1', prioridad: 'critica', proyectoId: 'p-1', responsableId: 'r-1',
        titulo: 'Riesgo sin mitigación', decision: 'Aprobar mitigación y plazo.',
      }],
    },
  }],
};

test('proyecta una agenda congelada desde el evento fuente', () => {
  const resumen = leerComiteCalendario(data, { sourceKind: 'evento', sourceId: 'ev-1' });
  assert.equal(resumen.estado, 'programado');
  assert.equal(resumen.participantes.length, 1);
  assert.equal(resumen.agenda[0].proyectoCodigo, 'P-01');
  assert.equal(resumen.agenda[0].conductorNombre, 'Ana Coordinadora');
  assert.equal(resumen.agenda[0].resolucion, null);
  assert.equal(resumen.reprogramaciones.length, 1);
  assert.equal(resumen.ultimaReprogramacion.hasta.horaInicio, '11:00');
  assert.equal(resumen.logisticaHistorial.length, 1);
  assert.equal(resumen.ultimaLogistica.hasta.ubicacion, 'Sala Directorio');
  assert.deepEqual(resumen.confirmaciones.map((item) => [item.nombre, item.estado]), [['Ana Coordinadora', 'pendiente']]);
  assert.equal(resumen.confirmadas, 0);
  assert.equal(resumen.preparacion.estado, 'incompleto');
  assert.ok(resumen.preparacion.faltantes.some((item) => item.id === 'logistica'));
});

test('une cada resolución del acta con su decisión de agenda', () => {
  const cerrado = structuredClone(data);
  cerrado.eventos[0].origenComite.acta = {
    cerradaEn: '2026-07-20',
    resoluciones: [{
      itemId: 'riesgo:1', estado: 'escalada', acuerdo: 'Escalar al directorio.',
      responsableId: 'r-2', seguimientoFecha: '2026-07-22',
    }],
  };
  const resumen = leerComiteCalendario(cerrado, { sourceKind: 'evento', sourceId: 'ev-1' });
  assert.equal(resumen.estado, 'cerrado');
  assert.equal(resumen.cerradaEn, '2026-07-20');
  assert.deepEqual(resumen.agenda[0].resolucion, {
    estado: 'escalada', estadoLabel: 'Escalada', acuerdo: 'Escalar al directorio.',
    responsableNombre: 'Luis Responsable', seguimientoFecha: '2026-07-22',
  });
});

test('expone conductores confirmados y el historial de transferencias', () => {
  const reasignado = structuredClone(data);
  reasignado.eventos[0].responsableIds = ['r-1', 'r-2'];
  reasignado.eventos[0].origenComite.confirmaciones = [
    { responsableId: 'r-1', estado: 'declinada' },
    { responsableId: 'r-2', estado: 'confirmada' },
  ];
  reasignado.eventos[0].origenComite.agenda[0].responsableId = 'r-2';
  reasignado.eventos[0].origenComite.conduccionHistorial = [{
    itemId: 'riesgo:1', desdeResponsableId: 'r-1', hastaResponsableId: 'r-2', fechaCambio: '2026-07-19',
  }];
  const resumen = leerComiteCalendario(reasignado, { sourceKind: 'evento', sourceId: 'ev-1' });
  assert.deepEqual(resumen.conductoresConfirmados, [{ responsableId: 'r-2', nombre: 'Luis Responsable' }]);
  assert.equal(resumen.agenda[0].conductorId, 'r-2');
  assert.equal(resumen.agenda[0].conductorEstado, 'confirmada');
  assert.deepEqual(resumen.ultimaReasignacion, {
    itemId: 'riesgo:1', titulo: 'Riesgo sin mitigación',
    desdeResponsableId: 'r-1', desdeNombre: 'Ana Coordinadora',
    hastaResponsableId: 'r-2', hastaNombre: 'Luis Responsable', fechaCambio: '2026-07-19',
  });
});

test('ignora compromisos que no son comités de cartera', () => {
  assert.equal(leerComiteCalendario(data, { sourceKind: 'etapa', sourceId: 'ev-1' }), null);
  assert.equal(leerComiteCalendario({ ...data, eventos: [] }, { sourceKind: 'evento', sourceId: 'ev-1' }), null);
});

test('proyecta una cancelación sin confundirla con un acta cerrada', () => {
  const cancelado = structuredClone(data);
  cancelado.eventos[0].estado = 'cancelado';
  cancelado.eventos[0].origenComite.cancelacion = {
    fecha: '2026-07-18', motivo: 'La decisión se trasladó al siguiente ciclo.',
  };
  const resumen = leerComiteCalendario(cancelado, { sourceKind: 'evento', sourceId: 'ev-1' });
  assert.equal(resumen.estado, 'cancelado');
  assert.equal(resumen.canceladaEn, '2026-07-18');
  assert.equal(resumen.motivoCancelacion, 'La decisión se trasladó al siguiente ciclo.');
  assert.equal(resumen.cerradaEn, null);
});

test('expone la cadena entre una sesión cancelada y su reconvocatoria', () => {
  const enlazado = structuredClone(data);
  enlazado.eventos[0].fecha = '2026-07-20';
  enlazado.eventos[0].estado = 'cancelado';
  enlazado.eventos[0].origenComite.cancelacion = { fecha: '2026-07-18', motivo: 'Cambio de corte ejecutivo.' };
  enlazado.eventos[0].origenComite.reconvocadaComo = 'ev-2';
  enlazado.eventos.push({
    ...structuredClone(enlazado.eventos[0]), id: 'ev-2', fecha: '2026-07-22', horaInicio: '15:00', horaFin: '16:00', estado: 'pendiente',
    origenComite: { ...structuredClone(enlazado.eventos[0].origenComite), cancelacion: undefined, reconvocadaComo: undefined, reconvocadaDe: 'ev-1' },
  });
  const anterior = leerComiteCalendario(enlazado, { sourceKind: 'evento', sourceId: 'ev-1' });
  const nueva = leerComiteCalendario(enlazado, { sourceKind: 'evento', sourceId: 'ev-2' });
  assert.deepEqual(anterior.reconvocadaComo, { eventoId: 'ev-2', fecha: '2026-07-22', horaInicio: '15:00', horaFin: '16:00' });
  assert.deepEqual(nueva.reconvocadaDe, { eventoId: 'ev-1', fecha: '2026-07-20', canceladaEn: '2026-07-18' });
});
