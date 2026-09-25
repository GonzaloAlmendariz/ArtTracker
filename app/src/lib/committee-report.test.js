import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { generarDossierComite, nombreDossierComite } from './committee-report.js';

const require = createRequire(import.meta.url);
const { validatePortfolioReport } = require('../../electron/portfolio-report.cjs');

const data = {
  responsables: [{ id: 'r-1', nombre: 'Ana Coordinadora' }],
  proyectos: [{ id: 'p-1', codigo: 'QA-01', nombre: 'Estudio QA' }],
  eventos: [{
    id: 'ev-1', titulo: 'Comité de cartera · 1 decisión', fecha: '2026-07-20', horaInicio: '11:00', horaFin: '12:00',
    estado: 'pendiente', responsableIds: ['r-1'], recordatorioMinutos: 30, enlace: 'https://meet.example.com/comite',
    origenComite: { tipo: 'cartera', confirmaciones: [{ responsableId: 'r-1', estado: 'confirmada' }], logisticaHistorial: [{
      fechaCambio: '2026-07-18', desde: { ubicacion: '', enlace: '' },
      hasta: { ubicacion: 'Sala Directorio', enlace: 'https://meet.example.com/comite' },
    }], agenda: [{
      itemId: 'a', prioridad: 'critica', proyectoId: 'p-1', responsableId: 'r-1',
      titulo: 'Riesgo expuesto', decision: 'Aprobar mitigación y plazo.',
    }] },
  }],
};

test('genera un dossier inerte con agenda, conductor y metadatos', () => {
  const html = generarDossierComite(data, 'ev-1', { generadoEn: new Date('2026-07-18T15:30:00-05:00') });
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /data-rumbo-report="v1"/);
  assert.match(html, /default-src 'none'/);
  assert.match(html, /Riesgo expuesto/);
  assert.match(html, /Ana Coordinadora/);
  assert.match(html, /Ana Coordinadora \(confirmada\)/);
  assert.match(html, /QA-01/);
  assert.match(html, /Preparación/);
  assert.match(html, /100%/);
  assert.match(html, /Lugar y enlace actuales/);
  assert.match(html, /Cambio de lugar o enlace/);
  assert.match(html, /meet\.example\.com\/comite/);
  assert.doesNotMatch(html, /<script/i);
  assert.equal(validatePortfolioReport(html), html);
  assert.equal(nombreDossierComite(data.eventos[0]), 'rumbo-reunion-estatus-2026-07-20-ev-1.pdf');
});

test('explica cancelación y sucesora sin ejecutar marcado del usuario', () => {
  const cancelado = structuredClone(data);
  cancelado.eventos[0].estado = 'cancelado';
  cancelado.eventos[0].titulo = '<img src=x onerror=alert(1)>';
  cancelado.eventos[0].origenComite.cancelacion = { fecha: '2026-07-18', motivo: 'Cambio solicitado por el cliente.' };
  cancelado.eventos[0].origenComite.reconvocadaComo = 'ev-2';
  cancelado.eventos.push({ ...structuredClone(cancelado.eventos[0]), id: 'ev-2', fecha: '2026-07-22', estado: 'pendiente', origenComite: { ...structuredClone(cancelado.eventos[0].origenComite), cancelacion: undefined, reconvocadaComo: undefined, reconvocadaDe: 'ev-1' } });
  const html = generarDossierComite(cancelado, 'ev-1');
  assert.match(html, /Reunión archivada/);
  assert.match(html, /La agenda continúa/);
  assert.match(html, /&lt;img src&#61;x onerror&#61;alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img src=x/i);
  assert.equal(validatePortfolioReport(html), html);
});

test('documenta una transferencia de conducción sin alterar el mandato', () => {
  const reasignado = structuredClone(data);
  reasignado.responsables.push({ id: 'r-2', nombre: 'Luis Responsable' });
  reasignado.eventos[0].origenComite.conduccionHistorial = [{
    itemId: 'a', desdeResponsableId: 'r-2', hastaResponsableId: 'r-1', fechaCambio: '2026-07-19',
  }];
  const html = generarDossierComite(reasignado, 'ev-1');
  assert.match(html, /Cambio de quién conduce/);
  assert.match(html, /Riesgo expuesto/);
  assert.match(html, /Luis Responsable → Ana Coordinadora/);
  assert.match(html, /La agenda se mantiene/);
  assert.equal(validatePortfolioReport(html), html);
});

test('rechaza eventos que no contienen una agenda de comité', () => {
  assert.throws(() => generarDossierComite({ eventos: [{ id: 'x' }] }, 'x'), /no tiene agenda/);
});
