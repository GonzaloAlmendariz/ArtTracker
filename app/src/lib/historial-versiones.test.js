import test from 'node:test';
import assert from 'node:assert/strict';
import {
  anotarCambiosDeVersion, cambioDeArchivo, frasesDeCambio, historialDeVersiones, lineasDeCambios, resumenDeVersiones, textoDeCambios,
} from './historial-versiones.js';
import { marcarListoParaRevision, recibirParaRevision } from './mutators.js';
import { aplicar } from './operaciones/index.js';
import { normalizarRondas } from './revision.js';

const archivo = (id, modificado, nombre = 'Informe.docx') => ({ id, nombre, modificado });
const rondas = () => [
  {
    n: 1, enviadoEn: '2026-12-01T15:00:00.000Z', enviadoPor: 'r-1', revisionDesde: '2026-12-02T09:00:00.000Z',
    resultado: 'comentarios', plazoCorreccion: '2026-12-05', cerradaEn: '2026-12-03T10:00:00.000Z',
    archivo: archivo('archivo-uno-123456', '2026-12-01T14:00:00.000Z'),
    observaciones: [
      { id: 'o1', texto: 'Falta la tabla 3', estado: 'resuelta' },
      { id: 'o2', texto: 'Revisar el n', estado: 'pendiente' },
    ],
  },
  {
    n: 2, enviadoEn: '2026-12-06T15:00:00.000Z', enviadoPor: 'r-1', cambios: '- Agregué la tabla 3\n- Cambié el orden',
    archivo: archivo('archivo-uno-123456', '2026-12-06T14:00:00.000Z'),
  },
];
const base = () => ({
  proyectos: [{
    id: 'p-1', nombre: 'Estudio', estado: 'en_curso', etapas: [], insumos: [],
    entregables: [{ id: 'e-1', nombre: 'Informe', fecha: '2026-12-02', estado: 'en_revision', rondas: rondas() }],
  }],
  responsables: [{ id: 'r-1', nombre: 'Ana', estado: 'activo' }],
  ajustes: { miResponsableId: 'r-1' }, macros: [], micros: [], bitacora: [],
});
const entregable = (d) => d.proyectos[0].entregables[0];
const nombreDe = (id) => ({ 'r-1': 'Ana' }[id] ?? null);

test('el texto de cambios se limpia y se lee como lista sin viñetas', () => {
  assert.equal(textoDeCambios('  uno  \r\n\n\n\n - dos '), 'uno\n\n- dos');
  assert.deepEqual(lineasDeCambios('- uno\n2) dos\n\n• tres'), ['uno', 'dos', 'tres']);
  assert.equal(textoDeCambios(null), '');
});

test('el archivo se compara con el de la versión anterior', () => {
  assert.equal(cambioDeArchivo(null, null), null);
  assert.equal(cambioDeArchivo(archivo('archivo-uno-123456', '2026-12-01T00:00:00Z'), null), 'primero');
  assert.equal(cambioDeArchivo(archivo('archivo-dos-123456', '2026-12-01T00:00:00Z'), archivo('archivo-uno-123456', '2026-12-01T00:00:00Z')), 'otro');
  assert.equal(cambioDeArchivo(archivo('archivo-uno-123456', '2026-12-02T00:00:00Z'), archivo('archivo-uno-123456', '2026-12-01T00:00:00Z')), 'actualizado');
  assert.equal(cambioDeArchivo(archivo('archivo-uno-123456', '2026-12-01T00:00:00Z'), archivo('archivo-uno-123456', '2026-12-01T00:00:00Z')), 'mismo');
  // La vista del equipo trae solo nombre y fecha: se compara por nombre.
  assert.equal(cambioDeArchivo({ nombre: 'B.docx' }, { nombre: 'A.docx' }), 'otro');
  assert.equal(cambioDeArchivo({ nombre: 'A.docx', modificado: '2026-12-02T00:00:00Z' }, { nombre: 'A.docx', modificado: '2026-12-01T00:00:00Z' }), 'actualizado');
});

test('el historial va de la versión más reciente a la primera, con lo que cambió en cada una', () => {
  const [v2, v1] = historialDeVersiones(entregable(base()), { nombreDe });
  assert.equal(v2.n, 2);
  assert.equal(v2.vigente, true);
  assert.equal(v2.quien, 'Ana');
  assert.deepEqual(v2.cambios, ['Agregué la tabla 3', 'Cambié el orden']);
  assert.deepEqual(v2.atendidas, { resueltas: 1, total: 2, deRonda: 1 });
  assert.equal(v2.cambioArchivo, 'actualizado');
  assert.deepEqual(v2.resultado, { tono: 'revision', texto: 'Espera revisión' });
  assert.equal(v2.puntualidad, '1 día después de lo pactado');
  assert.equal(v2.tarde, true);
  assert.deepEqual(frasesDeCambio(v2), [
    'Agregué la tabla 3', 'Cambié el orden', 'Responde a las 2 observaciones de la versión 1; 1 verificada', 'El mismo archivo, actualizado el 6 dic',
  ]);
  assert.equal(frasesDeCambio({ ...v2, abierta: false })[2], 'Atiende 1 de 2 observaciones de la versión 1');
  assert.equal(frasesDeCambio({ ...v2, atendidas: { resueltas: 0, total: 1, deRonda: 1 } })[2], 'Responde a la observación de la versión 1, por verificar');
  assert.equal(v1.vigente, false);
  assert.equal(v1.cambioArchivo, 'primero');
  assert.deepEqual(v1.resultado, { tono: 'devuelta', texto: 'Devuelta con 2 observaciones' });
  assert.equal(v1.enRevision, '1 día');
  assert.equal(v1.plazoCorreccion, '2026-12-05');
  assert.equal(v1.puntualidad, 'A tiempo');
  assert.equal(resumenDeVersiones(entregable(base())), '2 versiones, la última del 6 dic');
  assert.equal(resumenDeVersiones({}), 'Sin versiones enviadas');
});

test('anotar qué cambió en una versión, corregirlo y quitarlo', () => {
  const d1 = anotarCambiosDeVersion({ proyectoId: 'p-1', entregableId: 'e-1', n: 1, cambios: ' Primera entrega ' })(base());
  assert.equal(entregable(d1).rondas[0].cambios, 'Primera entrega');
  const d2 = anotarCambiosDeVersion({ proyectoId: 'p-1', entregableId: 'e-1', n: 2, cambios: '' })(d1);
  assert.equal('cambios' in entregable(d2).rondas[1], false);
  const igual = anotarCambiosDeVersion({ proyectoId: 'p-1', entregableId: 'e-1', n: 1, cambios: 'Primera entrega' })(d1);
  assert.equal(igual, d1);
  const sinRonda = anotarCambiosDeVersion({ proyectoId: 'p-1', entregableId: 'e-1', n: 9, cambios: 'x' })(d1);
  assert.equal(sinRonda, d1);
});

test('enviar y recibir una versión guardan qué cambió, y la normalización lo conserva', () => {
  const d = base();
  entregable(d).estado = 'en_curso';
  entregable(d).rondas = [];
  const enviado = marcarListoParaRevision({ proyectoId: 'p-1', entregableId: 'e-1', enviadoPor: 'r-1', fecha: '2026-12-01T10:00:00.000Z', cambios: 'Versión inicial' })(d);
  assert.equal(entregable(enviado).rondas[0].cambios, 'Versión inicial');
  assert.equal(normalizarRondas(entregable(enviado).rondas)[0].cambios, 'Versión inicial');
  const recibido = recibirParaRevision({ proyectoId: 'p-1', entregableId: 'e-1', fecha: '2026-12-01T10:00:00.000Z', cambios: '' })(d);
  assert.equal('cambios' in entregable(recibido).rondas[0], false);
});

test('la operación entregable.anotar_cambios corrige una versión que existe', () => {
  const ctx = { canal: 'api', hoy: '2026-12-07', ahora: '2026-12-07T10:00:00.000Z' };
  const ok = aplicar(base(), { op: 'entregable.anotar_cambios', args: { proyectoId: 'p-1', entregableId: 'e-1', version: 1, cambios: 'Primera' } }, ctx);
  assert.ok(ok.datos, JSON.stringify(ok.errores));
  assert.equal(entregable(ok.datos).rondas[0].cambios, 'Primera');
  const mal = aplicar(base(), { op: 'entregable.anotar_cambios', args: { proyectoId: 'p-1', entregableId: 'e-1', version: 5, cambios: 'x' } }, ctx);
  assert.equal(mal.codigo, 'no_encontrado');
  assert.match(mal.errores[0], /no tiene la versión 5/);
});
