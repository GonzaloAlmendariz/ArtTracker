import test from 'node:test';
import assert from 'node:assert/strict';
import { claveDeNombre, estadoEnDrive, versionAprobada } from './version-en-drive.js';

const adj = (id, nombre) => ({ id: `ad-${id.padEnd(20, '0')}`, nombre, tipo: '', bytes: 10, subidoEn: '2026-12-21T10:00:00.000Z' });
const aprobado = (adjuntos, extra = {}) => ({
  id: 'e1', estado: 'aprobado',
  rondas: [
    { n: 1, enviadoEn: '2026-12-20T10:00:00.000Z', resultado: 'comentarios', cerradaEn: '2026-12-20' },
    { n: 2, enviadoEn: '2026-12-21T10:00:00.000Z', resultado: 'visto_bueno', cerradaEn: '2026-12-21', adjuntos },
  ],
  ...extra,
});
const lectura = (archivos) => ({ carpetas: [{ numero: 3, archivos }], fueraDelMapa: [] });

test('solo productos aprobados o entregados tienen versión aprobada', () => {
  assert.equal(versionAprobada({ estado: 'en_revision', rondas: [] }), null);
  assert.equal(versionAprobada(aprobado([adj('a', 'base.xlsx')])).n, 2);
});

test('compara por nombre sin mayúsculas ni tildes', () => {
  assert.equal(claveDeNombre(' Base  Límpia.XLSX'), 'base limpia.xlsx');
  const e = aprobado([adj('a', 'base_limpia.xlsx'), adj('b', 'Limpieza.qmd')]);
  const r = estadoEnDrive(e, lectura([{ id: 'd1', nombre: 'BASE_LIMPIA.xlsx', modificado: '2026-12-01T00:00:00Z', enlace: 'https://drive.google.com/x' }]));
  assert.equal(r.faltan, 1);
  assert.equal(r.archivos[0].enDrive.enlace, 'https://drive.google.com/x');
  assert.equal(r.archivos[1].enDrive, null);
  assert.equal(r.completo, false);
});

test('un archivo renombrado cuenta si tiene la misma extensión y es posterior al visto bueno', () => {
  const e = aprobado([adj('a', 'base_limpia.xlsx')]);
  const antes = estadoEnDrive(e, lectura([{ id: 'd1', nombre: 'CBI final.xlsx', modificado: '2026-12-19T00:00:00Z' }]));
  assert.equal(antes.faltan, 1);
  const despues = estadoEnDrive(e, lectura([{ id: 'd1', nombre: 'CBI final.xlsx', modificado: '2026-12-21T15:00:00Z' }]));
  assert.equal(despues.completo, true);
  assert.equal(despues.archivos[0].renombrado, true);
});

test('sin archivos en la versión aprobada no hay nada que comprobar; sin lectura, se dice', () => {
  assert.equal(estadoEnDrive(aprobado([]), lectura([])), null);
  const r = estadoEnDrive(aprobado([adj('a', 'x.xlsx')]), null);
  assert.equal(r.sinLectura, true);
  assert.equal(r.completo, false);
});
