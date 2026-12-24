import { ESPACIO_POR_DEFECTO } from '../espacio.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from '../demo-dataset.js';
import { migrarDatos } from '../domain.js';
import { vistaEquipo } from './consultas.js';

// Campos de gestión que nunca deben llegar al equipo. Si una clave nueva del
// modelo aparece en la vista, la prueba de «solo campos conocidos» falla.
const GESTION = [
  'presupuesto', 'propuestaEconomica', 'riesgos', 'controles', 'desempeno', 'oportunidades', 'lecciones',
  'bitacora', 'eventos', 'disponibilidades', 'ajustesCarga', 'cierresDia', 'reportesDia', 'tareasFijas',
  'gruposEquipo', 'grupoId', 'correo', 'rol', 'calendarioExternoUrl', 'reporteEquipo', 'miResponsableId',
  'plantillaCierre', 'equipoAbierto', 'fuente', 'importSource', 'cronogramaImportaciones', 'preimage',
  'historialSistema', 'motivo', 'cierre', 'notas', 'valorEstimado', 'esfuerzo', 'esfuerzoPorResponsable',
];

const conGestion = () => {
  const d = migrarDatos(demoDataset({ hoy: '2026-07-22', conReporte: true }));
  d.ajustes = {
    ...d.ajustes,
    calendarioExternoUrl: 'https://calendar.google.com/calendar/ical/privado/basic.ics',
    espacio: { organizacion: 'Org de prueba', plantillaCierre: ['Paso secreto'], equipoAbierto: true },
  };
  d.responsables = d.responsables.map((r) => ({ ...r, correo: `${r.id}@ejemplo.org` }));
  const p = d.proyectos[0];
  p.presupuesto = { ...p.presupuesto, montoTotal: 987654 };
  p.riesgos = [{ id: 'rg1', descripcion: 'RIESGO-CANARIO' }];
  p.fuente = '/Users/alguien/privado.xlsx';
  p.entregables[0] = {
    ...p.entregables[0],
    rondas: [{
      n: 1, enviadoEn: '2026-07-20T15:00:00.000Z', enviadoPor: 'r1', resultado: 'con_observaciones', comentarios: 'Revisar la pregunta 4',
      observaciones: [{ id: 'o1', texto: 'Falta la opción "otro"', estado: 'pendiente', notaPrivada: 'NOTA-CANARIO' }],
      motivoInterno: 'MOTIVO-CANARIO',
    }],
  };
  return d;
};

const clavesDe = (valor, claves = new Set()) => {
  if (Array.isArray(valor)) valor.forEach((v) => clavesDe(v, claves));
  else if (valor && typeof valor === 'object') {
    for (const [k, v] of Object.entries(valor)) { claves.add(k); clavesDe(v, claves); }
  }
  return claves;
};

test('ningún campo de gestión aparece en la vista del equipo', () => {
  const vista = vistaEquipo(conGestion());
  const claves = clavesDe(vista);
  for (const campo of GESTION) assert.equal(claves.has(campo), false, `"${campo}" no debe salir en la vista del equipo`);
  const texto = JSON.stringify(vista);
  for (const canario of ['987654', 'RIESGO-CANARIO', 'NOTA-CANARIO', 'MOTIVO-CANARIO', 'privado.xlsx', 'calendar.google.com', '@ejemplo.org', 'Paso secreto']) {
    assert.equal(texto.includes(canario), false, `"${canario}" no debe salir en la vista del equipo`);
  }
});

test('la vista del equipo trae el trabajo de todos con sus rondas y observaciones', () => {
  const d = conGestion();
  const vista = vistaEquipo(d);
  assert.equal(vista.vista, 'equipo');
  assert.equal(vista.proyectos.length, d.proyectos.length);
  assert.equal(vista.macros.length, d.macros.length);
  assert.equal(vista.micros.length, d.micros.length);
  const ronda = vista.proyectos[0].entregables[0].rondas[0];
  assert.equal(ronda.comentarios, 'Revisar la pregunta 4');
  assert.deepEqual(ronda.observaciones, [{ id: 'o1', texto: 'Falta la opción "otro"', estado: 'pendiente' }]);
  assert.deepEqual(vista.ajustes, { espacio: { organizacion: 'Org de prueba', metodologia: 'Pulso', tiposCliente: [{ id: 'interno', nombre: 'Interno' }, { id: 'externo', nombre: 'Externo' }], tiposEntregable: ESPACIO_POR_DEFECTO.tiposEntregable.map((t) => ({ ...t })) }, publico: 'equipo' });
  assert.ok(vista.responsables.every((r) => Object.keys(r).every((k) => ['id', 'nombre', 'iniciales', 'estado'].includes(k))));
});

test('la vista del equipo se abre con la misma migración que los datos completos', () => {
  const migrada = migrarDatos(vistaEquipo(conGestion()));
  assert.ok(Array.isArray(migrada.proyectos) && migrada.proyectos.length > 0);
  assert.deepEqual(migrada.bitacora, []);
  assert.deepEqual(migrada.oportunidades, []);
});

test('la vista del equipo tolera datos vacíos', () => {
  const vista = vistaEquipo(null);
  assert.deepEqual(vista.proyectos, []);
  assert.equal(vista.ajustes.espacio.organizacion, 'Pulso');
});

test('la vista del equipo marca su público y sobrevive a la migración', () => {
  const migrada = migrarDatos(vistaEquipo(conGestion()));
  assert.equal(migrada.ajustes.publico, 'equipo');
});

test('del archivo de cada versión el equipo ve lo que abre el visor, y de cada actividad hecha cuándo y quiénes', () => {
  const d = conGestion();
  const e = d.proyectos[0].entregables[0];
  e.rondas[0] = {
    ...e.rondas[0], cambios: 'Agregué la tabla 3',
    archivo: { id: 'archivo-drive-123456', nombre: 'Informe v2.docx', modificado: '2026-07-20T14:00:00.000Z', enlace: 'https://drive.google.com/file/d/archivo-drive-123456' },
  };
  d.micros[0] = { ...d.micros[0], estado: 'hecha', realizacion: { ejecutor: 'pulso', responsableIds: ['r1'], confirmadoEn: '2026-07-21T10:00:00.000Z' } };
  const vista = vistaEquipo(d);
  const ronda = vista.proyectos[0].entregables[0].rondas[0];
  assert.equal(ronda.cambios, 'Agregué la tabla 3');
  assert.deepEqual(ronda.archivo, { id: 'archivo-drive-123456', nombre: 'Informe v2.docx', modificado: '2026-07-20T14:00:00.000Z', enlace: 'https://drive.google.com/file/d/archivo-drive-123456' });
  assert.deepEqual(vista.micros[0].realizacion, { confirmadoEn: '2026-07-21T10:00:00.000Z', responsableIds: ['r1'] });
});

test('el avance de campo llega al equipo sin las notas de cada parte (tanda 7)', () => {
  const d = conGestion();
  const p = d.proyectos[0];
  p.campo = { meta: 1200, unidad: 'encuestas', secreto: 'CAMPO-CANARIO' };
  p.campoRegistros = [{ id: 'c1', fecha: '2026-07-20', efectivas: 40, nota: 'NOTA-CAMPO-CANARIO', registradoEn: '2026-07-20T20:00:00.000Z' }];
  const vista = vistaEquipo(d);
  const vp = vista.proyectos.find((x) => x.id === p.id);
  assert.deepEqual(vp.campo, { meta: 1200, unidad: 'encuestas' });
  assert.equal(vp.campoRegistros[0].efectivas, 40);
  const texto = JSON.stringify(vista);
  assert.equal(texto.includes('CAMPO-CANARIO'), false);
  assert.equal(texto.includes('NOTA-CAMPO-CANARIO'), false);
});

test('los pasos de cada actividad llegan al equipo solo con texto y si están hechos (tanda 7)', () => {
  const d = conGestion();
  d.micros[0] = { ...d.micros[0], pasos: [{ id: 'p1', texto: 'Armar base', hecho: true, hechoPor: 'r1', hechoEn: '2026-07-20T10:00:00.000Z' }] };
  const vista = vistaEquipo(d);
  assert.deepEqual(vista.micros[0].pasos, [{ id: 'p1', texto: 'Armar base', hecho: true }]);
});

test('la carpeta de Drive del proyecto llega al equipo para adjuntar archivos (tanda 7)', () => {
  const d = conGestion();
  d.proyectos[0].driveUrl = 'https://drive.google.com/drive/folders/CARPETA_123';
  assert.equal(vistaEquipo(d).proyectos[0].driveUrl, 'https://drive.google.com/drive/folders/CARPETA_123');
});

test('cada quien recibe solo sus pedidos de plazo', () => {
  const d = conGestion();
  const pedido = (id, autorId) => ({ id, autorId, estado: 'pendiente', creadaEn: '2026-07-22T15:00:00.000Z', plazo: { tipo: 'entregable', id: d.proyectos[0].entregables[0].id, fecha: '2026-07-28', antes: '2026-07-24' }, operaciones: [] });
  d.propuestas = [pedido('a', 'r1'), pedido('b', 'r2')];
  assert.deepEqual(vistaEquipo(d, { personaId: 'r1' }).pedidosPlazo.map((p) => p.autorId), ['r1']);
  assert.deepEqual(vistaEquipo(d).pedidosPlazo, []);
});

test('el equipo ve los archivos que fijó coordinación y lo que faltó en cada versión', () => {
  const d = conGestion();
  const proyecto = d.proyectos.find((p) => p.entregables?.length);
  Object.assign(proyecto.entregables[0], {
    incluye: ['Base', 'Manual de campo'],
    rondas: [{ n: 1, enviadoEn: '2026-07-01T15:00:00Z', noVa: ['Manual de campo'], adjuntos: [{ id: 'a1', nombre: 'datos.xlsx', tipo: 'xlsx', bytes: 10, pieza: 'Base' }] }],
  });
  const e = vistaEquipo(d).proyectos.find((p) => p.id === proyecto.id).entregables[0];
  assert.deepEqual(e.incluye, ['Base', 'Manual de campo']);
  assert.deepEqual(e.rondas[0].noVa, ['Manual de campo']);
  assert.equal(e.rondas[0].adjuntos[0].pieza, 'Base');
  // Vacía dice que no se pregunta por ninguno: también tiene que llegar.
  proyecto.entregables[0].incluye = [];
  assert.deepEqual(vistaEquipo(d).proyectos.find((p) => p.id === proyecto.id).entregables[0].incluye, []);
});
