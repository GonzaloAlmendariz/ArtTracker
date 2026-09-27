import test from 'node:test';
import assert from 'node:assert/strict';
import { pulsoReferenceData } from './pulso-reference.js';
import { addDays, migrarDatos } from './domain.js';
import { generarCorteEjecutivo, nombreCorteEjecutivo } from './portfolio-report.js';
import { evaluarSaludCartera } from './project-health.js';
import { capturarLineaBaseCronograma } from './schedule-baseline.js';

test('genera un corte ejecutivo autocontenido y trazable', () => {
  const data = pulsoReferenceData();
  const html = generarCorteEjecutivo(data, {
    hoy: '2026-07-18',
    generadoEn: new Date('2026-07-18T15:30:00-05:00'),
  });

  assert.match(html, /^<!doctype html>/);
  assert.match(html, /data-arttracker-report="v1"/);
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /Informe de cartera/);
  assert.match(html, /Indicadores ejecutivos Pulso/);
  assert.match(html, /Próximos 14 días/);
  assert.doesNotMatch(html, /Capacidad futura/, 'no inventa capacidad sin responsables nominales por actividad');
  assert.doesNotMatch(html, /Pico de capacidad previsto/);
  assert.match(html, /data-health-score="\d+"/);
  assert.match(html, /Salud \d+\/100/);
  assert.match(html, /(?:funciones pendientes|Sin conducción)/, 'expone la cobertura real de las siete funciones oficiales');
  assert.match(html, /Agenda de decisiones priorizadas/);
  assert.match(html, /Continuidad de las reuniones de estatus/);
  assert.match(html, /Decisión requerida/);
  assert.match(html, /concentraci(?:ón|ones)/);
  assert.doesNotMatch(html, /<script/i);
});

test('compara la salud contra el último corte previo y muestra cambios por estudio', () => {
  const data = migrarDatos(pulsoReferenceData());
  const actual = evaluarSaludCartera(data, '2026-07-18');
  data.cortesSalud = [{
    fecha: '2026-07-11', puntaje: actual.puntaje - 3, estado: 'vigilado',
    proyectos: actual.proyectos.map((proyecto) => ({
      proyectoId: proyecto.proyectoId, puntaje: proyecto.puntaje - 2, estado: proyecto.estado,
    })),
  }];

  const html = generarCorteEjecutivo(data, { hoy: '2026-07-18' });
  assert.match(html, /\+3 puntos frente al 11 jul 2026/);
  assert.match(html, /\+2 puntos/);
});

test('escapa datos de proyecto y produce un nombre de archivo estable', () => {
  const data = pulsoReferenceData();
  data.proyectos[0].nombre = '<img src=x onerror=alert(1)>';
  const html = generarCorteEjecutivo(data, { hoy: '2026-07-18' });

  assert.doesNotMatch(html, /<img src=x/i);
  assert.match(html, /&lt;img src&#61;x onerror&#61;alert\(1\)&gt;/);
  assert.equal(nombreCorteEjecutivo('2026-07-18'), 'arttracker-informe-de-cartera-2026-07-18.pdf');
});

test('incluye compromisos derivados del cronograma y excluye reuniones inventadas', () => {
  const html = generarCorteEjecutivo(migrarDatos(pulsoReferenceData()), { hoy: '2026-07-18' });
  assert.doesNotMatch(html, /Monitoreo semanal de proyectos/);
  assert.doesNotMatch(html, /Transferencia · FG Arte y Diseño/);
  assert.doesNotMatch(html, /Seguimiento con ACNUR/);
  assert.match(html, /Datos recodificados .* Reporte descriptivo .* script R/);
  assert.match(html, /Procesamiento/);
  assert.match(html, /20 jul 2026/);
  assert.match(html, /24 jul 2026/);
  assert.match(html, /(?:funciones pendientes|Sin conducción)/, 'no presenta como completa una gobernanza parcial');
});

test('lleva las desviaciones de línea base al portafolio y a las decisiones', () => {
  const data = migrarDatos(pulsoReferenceData());
  const proyecto = data.proyectos.find((actual) => actual.codigo === '07_2026');
  data.proyectos = [proyecto];
  data.macros = data.macros.filter((actual) => actual.proyectoId === proyecto.id).slice(-1);
  data.micros = [];
  data.bitacora = data.bitacora.filter((actual) => actual.proyectoId === proyecto.id);
  const actividad = data.macros[0];
  proyecto.cronogramaBaseline = capturarLineaBaseCronograma(data, proyecto.id, '2026-07-18T12:00:00.000Z');
  actividad.fin = addDays(actividad.fin, 8);

  const html = generarCorteEjecutivo(data, { hoy: '2026-07-18' });
  assert.match(html, /Base: 1 variación/);
  assert.match(html, /1 desviación frente al plan aprobado/);
});

test('explica una reconvocatoria y excluye la sesión cancelada de la agenda vigente', () => {
  const data = migrarDatos(pulsoReferenceData());
  data.eventos.push({
    id: 'ev-cancelado-qa', titulo: 'Sesión cancelada QA', tipo: 'reunion', fecha: '2026-07-20',
    horaInicio: '11:00', horaFin: '12:00', estado: 'cancelado', responsableIds: ['r-qa'],
    origenComite: { tipo: 'cartera', reconvocadaComo: 'ev-vigente-qa', agenda: [{ itemId: 'a' }], cancelacion: { fecha: '2026-07-18', motivo: 'Cambio solicitado por el cliente.' } },
  }, {
    id: 'ev-vigente-qa', titulo: 'Sesión vigente QA', tipo: 'reunion', fecha: '2026-07-21',
    horaInicio: '15:00', horaFin: '16:00', estado: 'pendiente', responsableIds: ['r-qa'],
    origenComite: { tipo: 'cartera', reconvocadaDe: 'ev-cancelado-qa', agenda: [{ itemId: 'a' }] },
  });
  const html = generarCorteEjecutivo(data, { hoy: '2026-07-18' });
  const agenda = html.match(/05 · Próximos 14 días[\s\S]+?<footer class="report-footer">/)?.[0] ?? '';
  assert.match(html, /Reprogramado/);
  assert.match(html, /1 cancelación preservada/);
  assert.doesNotMatch(agenda, /Sesión cancelada QA/);
  assert.match(agenda, /Sesión vigente QA/);
});
