import test from 'node:test';
import assert from 'node:assert/strict';
import {
  archivoDeLectura, archivosParaEnviar, avisosDeArchivos, carpetaDeEntregable, enlaceDrive, estadoDelArchivo,
  normalizarArchivo, normalizarCarpeta,
} from './drive-versiones.js';
import { fijarCarpetaActividad, fijarCarpetaEntregable, marcarListoParaRevision, updSub } from './mutators.js';
import { normalizarRondas } from './revision.js';

const RAIZ = 'raiz000000001';
const lectura = {
  proyectoId: 'p1', raizId: RAIZ, incompleto: false,
  carpetas: [
    { numero: 4, id: 'carp000000004', nombre: '4. Sistematización', archivos: [
      { id: 'arch000000001', nombre: 'Base v2.xlsx', tipo: 'application/vnd.ms-excel', modificado: '2026-10-07T15:00:00.000Z', enlace: 'https://drive.google.com/file/d/arch000000001/view', ruta: [] },
    ] },
    { numero: 5, id: 'carp000000005', nombre: '5. Informes', archivos: [
      { id: 'arch000000002', nombre: 'Informe v1.docx', tipo: 'application/vnd.google-apps.document', modificado: '2026-10-08T10:00:00.000Z', enlace: 'https://docs.google.com/document/d/arch000000002/edit', ruta: ['Borradores'] },
    ] },
  ],
  fueraDelMapa: [{ id: 'arch000000009', nombre: 'suelto.pdf', tipo: 'application/pdf', modificado: '2026-10-01T10:00:00.000Z', ruta: [] }],
};

const datos = () => ({
  proyectos: [{
    id: 'p1', nombre: 'Estudio', codigo: 'EST', estado: 'activo', driveUrl: `https://drive.google.com/drive/folders/${RAIZ}`,
    etapas: [{ id: 'e1', nombre: 'Informe', inicio: '2026-10-05', fin: '2026-10-30' }],
    entregables: [{ id: 'd1', nombre: 'Informe final', fecha: '2026-10-16', estado: 'pendiente', macroId: 'm1' }],
    riesgos: [], controles: [], controlHistorial: [],
  }],
  macros: [{ id: 'm1', proyectoId: 'p1', etapaId: 'e1', nombre: 'Redacción', inicio: '2026-10-05', fin: '2026-10-16', estado: 'pendiente', responsableIds: [] }],
  micros: [], bitacora: [], eventos: [], responsables: [],
});

test('carpetas y enlaces válidos', () => {
  assert.equal(normalizarCarpeta('4'), 4);
  assert.equal(normalizarCarpeta(4.5), null);
  assert.equal(normalizarCarpeta(100), null);
  assert.equal(normalizarCarpeta(''), null);
  assert.equal(enlaceDrive('http://drive.google.com/x'), null);
  assert.equal(enlaceDrive('https://evil.example/x'), null);
  assert.ok(enlaceDrive('https://docs.google.com/document/d/x/edit'));
  assert.equal(normalizarArchivo({ id: 'corto', modificado: '2026-10-07T15:00:00Z' }), null);
  assert.equal(normalizarArchivo({ id: 'arch000000001' }), null);
});

test('el archivo se toma de la lectura con el número de su carpeta', () => {
  assert.deepEqual(archivoDeLectura(lectura, 'arch000000001'), {
    id: 'arch000000001', nombre: 'Base v2.xlsx', carpeta: 4, modificado: '2026-10-07T15:00:00.000Z',
    enlace: 'https://drive.google.com/file/d/arch000000001/view',
  });
  assert.equal(archivoDeLectura(lectura, 'arch000000009').carpeta, undefined);
  assert.equal(archivoDeLectura(lectura, 'no-esta-0000'), null);
  // Para elegir: primero los de su carpeta.
  assert.deepEqual(archivosParaEnviar(lectura, { carpeta: 5 }).map((a) => [a.id, a.deSuCarpeta]), [['arch000000002', true], ['arch000000001', false]]);
});

test('la versión enviada guarda su archivo y avisa si cambió después', () => {
  const archivo = archivoDeLectura(lectura, 'arch000000002');
  const d = marcarListoParaRevision({ proyectoId: 'p1', entregableId: 'd1', enviadoPor: null, fecha: '2026-10-08T12:00:00.000Z', archivo })(datos());
  const ronda = d.proyectos[0].entregables[0].rondas[0];
  assert.deepEqual(ronda.archivo, archivo);
  assert.equal(estadoDelArchivo(ronda, lectura).estado, 'igual');
  assert.deepEqual(avisosDeArchivos(d.proyectos[0], lectura), []);

  const despues = structuredClone(lectura);
  despues.carpetas[1].archivos[0].modificado = '2026-10-09T09:00:00.000Z';
  const [aviso] = avisosDeArchivos(d.proyectos[0], despues);
  assert.equal(aviso.estado, 'cambio');
  assert.equal(aviso.texto, '"Informe v1.docx" cambió después de enviarse');
  assert.equal(aviso.modificadoAhora, '2026-10-09T09:00:00.000Z');

  const sinArchivo = structuredClone(lectura);
  sinArchivo.carpetas[1].archivos = [];
  assert.equal(avisosDeArchivos(d.proyectos[0], sinArchivo)[0].estado, 'falta');
  // Una lectura incompleta que no trae el archivo no dice nada.
  assert.deepEqual(avisosDeArchivos(d.proyectos[0], { ...sinArchivo, incompleto: true }), []);
  // Una lectura de otra carpeta raíz no sirve.
  assert.deepEqual(avisosDeArchivos(d.proyectos[0], { ...despues, raizId: 'otra000000001' }), []);
});

test('un archivo inválido no entra en la ronda y las rondas lo conservan al normalizar', () => {
  const d = marcarListoParaRevision({ proyectoId: 'p1', entregableId: 'd1', fecha: '2026-10-08T12:00:00.000Z', archivo: { id: 'x' } })(datos());
  assert.equal(d.proyectos[0].entregables[0].rondas[0].archivo, undefined);
  const [ronda] = normalizarRondas([{ enviadoEn: '2026-10-08T12:00:00.000Z', archivo: { id: 'arch000000002', modificado: '2026-10-08T10:00:00.000Z', enlace: 'javascript:x' } }]);
  assert.deepEqual(ronda.archivo, { id: 'arch000000002', modificado: '2026-10-08T10:00:00.000Z' });
});

test('carpeta del entregable: la suya o la de su actividad', () => {
  let d = datos();
  assert.equal(carpetaDeEntregable(d, d.proyectos[0].entregables[0]), null);
  d = fijarCarpetaActividad({ kind: 'macro', id: 'm1', carpeta: 5, enlace: 'https://ejemplo.org/hoja' })(d);
  assert.equal(d.macros[0].carpeta, 5);
  assert.equal(d.macros[0].enlace, 'https://ejemplo.org/hoja');
  assert.equal(carpetaDeEntregable(d, d.proyectos[0].entregables[0]), 5);
  assert.equal(fijarCarpetaActividad({ kind: 'macro', id: 'm1', enlace: 'ftp://x' })(d), d);
  d = fijarCarpetaEntregable({ proyectoId: 'p1', entregableId: 'd1', carpeta: 4 })(d);
  assert.equal(d.proyectos[0].entregables[0].carpeta, 4);
  assert.equal(carpetaDeEntregable(d, d.proyectos[0].entregables[0]), 4);
  assert.equal(fijarCarpetaEntregable({ proyectoId: 'p1', entregableId: 'd1', carpeta: 'x' })(d), d);
  // Otra edición del entregable conserva la carpeta; null la quita.
  d = updSub('p1', 'entregables', 'd1', { nombre: 'Informe final v2' })(d);
  assert.equal(d.proyectos[0].entregables[0].carpeta, 4);
  d = fijarCarpetaEntregable({ proyectoId: 'p1', entregableId: 'd1', carpeta: null })(d);
  assert.equal(d.proyectos[0].entregables[0].carpeta, undefined);
});

test('la versión vigente es la última ronda enviada, con su archivo', async () => {
  const { versionVigente } = await import('./drive-versiones.js');
  assert.equal(versionVigente({ rondas: [] }), null);
  const v = versionVigente({ rondas: [
    { n: 1, enviadoEn: '2026-10-07T12:00:00.000Z' },
    { n: 2, enviadoEn: '2026-10-09T12:00:00.000Z', archivo: { id: 'arch000000002', nombre: 'Informe v2', modificado: '2026-10-09T10:00:00.000Z', carpeta: 5 } },
  ] });
  assert.equal(v.n, 2);
  assert.equal(v.archivo.nombre, 'Informe v2');
});

test('registrar que llegó una versión guarda el archivo elegido', async () => {
  const { recibirParaRevision } = await import('./mutators.js');
  const archivo = archivoDeLectura(lectura, 'arch000000002');
  const d = recibirParaRevision({ proyectoId: 'p1', entregableId: 'd1', llegoEl: '2026-10-08', archivo })(datos());
  const ronda = d.proyectos[0].entregables[0].rondas[0];
  assert.deepEqual(ronda.archivo, archivo);
  assert.ok(ronda.revisionDesde);
});
