import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularIndicadores } from './indicators.js';

const porId = (indicadores, id) => indicadores.find((i) => i.id === id);

test('calcula los indicadores de cierre solo desde datos contractuales explícitos', () => {
  const data = {
    proyectos: [
      {
        id: 'p-cerrado', estado: 'cerrado', deadline: '2026-01-12',
        etapas: [{ inicio: '2026-01-01', fin: '2026-01-04' }],
        desempeno: {
          fechaCierreReal: '2026-01-10', usoImprevistos: 'no',
          presupuestoPlan: '1000', presupuestoUsado: '800', adendaMotivo: 'alcance',
          conformidadCalificacion: '5', facturaTotal: '1200', facturaCobrada: '1200',
          cobroEnPlazo: 'si',
        },
      },
      { id: 'p-activo', estado: 'activo', deadline: '2026-03-01', etapas: [], desempeno: {} },
    ],
  };
  const indicadores = calcularIndicadores(data);

  assert.equal(porId(indicadores, 13).valor, 1);
  assert.equal(porId(indicadores, 14).valor, 100);
  assert.equal(porId(indicadores, 15).valor, 100);
  assert.equal(porId(indicadores, 16).valor, 100);
  assert.equal(porId(indicadores, 18).valor, 100);
  assert.equal(porId(indicadores, 22).valor, 100);
  assert.equal(porId(indicadores, 23).valor, 100);
  assert.equal(porId(indicadores, 24).valor, 100);
  assert.equal(porId(indicadores, 25).valor, 10);
  assert.equal(porId(indicadores, 26).valor, 80);
});

test('mantiene visibles las métricas comerciales cuando aún no existe su fuente', () => {
  const indicadores = calcularIndicadores({ proyectos: [] });
  assert.equal(indicadores.length, 26);
  assert.equal(porId(indicadores, 1).estado, 'instrumentar');
  assert.equal(porId(indicadores, 1).display, 'Sin datos');
});

test('mide el embudo comercial incluyendo decisiones de no continuar', () => {
  const indicadores = calcularIndicadores({
    proyectos: [],
    oportunidades: [
      {
        id: 'op-1', estado: 'ganada', resultado: 'ganada', presentada: true,
        fechaIdentificada: '2026-01-01', fechaPresentacion: '2026-01-05',
      },
      { id: 'op-2', estado: 'no_continuar', motivoNoPresentada: 'plazo' },
    ],
  });
  assert.equal(porId(indicadores, 1).valor, 2);
  assert.equal(porId(indicadores, 2).valor, 50);
  assert.equal(porId(indicadores, 6).valor, 1);
  assert.equal(porId(indicadores, 9).valor, 5);
  assert.equal(porId(indicadores, 10).valor, 1);
  assert.equal(porId(indicadores, 11).valor, 50);
  assert.equal(porId(indicadores, 12).valor, 100);
});

test('las oportunidades cuentan por su estado de hoy, no por una marca vieja', () => {
  const indicadores = calcularIndicadores({
    proyectos: [],
    oportunidades: [
      // Se marcó ganada por error y volvió a evaluación.
      { id: 'op-1', estado: 'evaluacion', resultado: 'ganada', presentada: true, motivoNoPresentada: 'plazo' },
      // El motivo se eligió al editar, sin arrastrar la tarjeta.
      { id: 'op-2', estado: 'no_ganada', motivoResultado: 'presupuestal' },
    ],
  });
  assert.equal(porId(indicadores, 2).valor, 0);
  assert.equal(porId(indicadores, 6).valor, 1);
  assert.equal(porId(indicadores, 7).valor, 100);
  assert.equal(porId(indicadores, 10).valor, 0);
});

test('un cierre sin calificar ni cobro anotado no cuenta como dato', () => {
  const proyecto = {
    id: 'p1', estado: 'cerrado', activo: false, etapas: [], entregables: [],
    desempeno: { conformidadCalificacion: '', facturaTotal: '100', facturaCobrada: '' },
  };
  const indicadores = calcularIndicadores({ proyectos: [proyecto] });
  assert.equal(porId(indicadores, 13).valor, 1);
  assert.equal(porId(indicadores, 22).display, 'Sin datos');
  assert.equal(porId(indicadores, 23).display, 'Sin datos');
});
