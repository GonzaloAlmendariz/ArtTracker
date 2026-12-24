import test from 'node:test';
import assert from 'node:assert/strict';
import { extensionDe, nombreDeAdjunto, normalizarAdjuntos, tamanoLegible, MAX_ADJUNTOS } from './adjuntos.js';
import { normalizarRondas } from './revision.js';
import { enviarVersion } from './revision-equipo.js';
import { historialDeVersiones } from './historial-versiones.js';
import { vistaEquipo } from './operaciones/consultas.js';

const adj = (id, extra = {}) => ({ id, nombre: `${id}.xlsx`, tipo: 'application/vnd.ms-excel', bytes: 1000, subidoEn: '2026-12-21T17:00:00.000Z', ...extra });

test('el nombre queda sin rutas ni caracteres de control', () => {
  assert.equal(nombreDeAdjunto('C:\\datos\\base_limpia.xlsx'), 'base_limpia.xlsx');
  assert.equal(nombreDeAdjunto('../x/\u0000a.qmd'), 'a.qmd');
  assert.equal(nombreDeAdjunto(''), '');
});

test('tamaño y extensión legibles', () => {
  assert.equal(tamanoLegible(186000), '182 KB');
  assert.equal(tamanoLegible(5 * 1024 * 1024 + 300000), '5,3 MB');
  assert.equal(extensionDe('CBI_Limpieza.pulso'), 'PULSO');
  assert.equal(extensionDe('sin-extension'), '');
});

test('normalizar descarta ids ajenos, repetidos y pasa el tope', () => {
  const muchos = Array.from({ length: MAX_ADJUNTOS + 3 }, (_, i) => adj(`ad-${String(i).padStart(10, '0')}`));
  assert.equal(normalizarAdjuntos(muchos).length, MAX_ADJUNTOS);
  assert.deepEqual(normalizarAdjuntos([adj('ad-aaaaaaaaaa'), adj('ad-aaaaaaaaaa'), { id: 'drive-123', nombre: 'x' }]).map((a) => a.id), ['ad-aaaaaaaaaa']);
});

const datos = () => ({
  macros: [], micros: [],
  proyectos: [{ id: 'p1', nombre: 'P', estado: 'en_curso', entregables: [{ id: 'e1', nombre: 'Base', fecha: '2027-01-20', estado: 'en_curso', responsableIds: ['r1'] }] }],
  responsables: [{ id: 'r1', nombre: 'Ana', estado: 'activo' }],
});

test('enviar una versión guarda los archivos y la nota, y llegan al historial y a la vista del equipo', () => {
  const d = enviarVersion({
    proyectoId: 'p1', entregableId: 'e1', personaId: 'r1', fecha: '2026-12-21T17:23:00.000Z',
    adjuntos: [adj('ad-bbbbbbbbbb'), adj('ad-cccccccccc')], cambios: 'Base limpia y script',
  })(datos());
  const ronda = d.proyectos[0].entregables[0].rondas[0];
  assert.equal(ronda.adjuntos.length, 2);
  assert.equal(ronda.cambios, 'Base limpia y script');
  assert.equal(normalizarRondas([ronda])[0].adjuntos.length, 2);
  const [v] = historialDeVersiones(d.proyectos[0].entregables[0]);
  assert.deepEqual(v.adjuntos.map((a) => a.id), ['ad-bbbbbbbbbb', 'ad-cccccccccc']);
  const vista = vistaEquipo(d);
  assert.deepEqual(Object.keys(vista.proyectos[0].entregables[0].rondas[0].adjuntos[0]).sort(), ['bytes', 'id', 'nombre', 'subidoEn', 'tipo']);
});

test('el aviso del chat al mandar una versión lleva sus archivos para bajarlos', async () => {
  const { avisosDelCambio } = await import('./chat-avisos.js');
  const { partesDeMensaje, textoLegible } = await import('./chat-piezas.js');
  const antes = datos();
  const despues = enviarVersion({
    proyectoId: 'p1', entregableId: 'e1', personaId: 'r1', fecha: '2026-12-21T17:23:00.000Z',
    adjuntos: [adj('ad-bbbbbbbbbb'), adj('ad-cccccccccc')], cambios: 'Base limpia\nScript de limpieza',
  })(antes);
  const avisos = avisosDelCambio(antes, despues, { autor: { nombre: 'Ana' } });
  // Sale en el canal del proyecto y en el general (dueño, 21 dic).
  assert.deepEqual(avisos.map((a) => a.canal), ['p:p1', 'general']);
  const [aviso, general] = avisos;
  assert.equal(partesDeMensaje(general.texto).filter((p) => p.clase === 'archivo').length, 2);
  assert.ok(partesDeMensaje(general.texto).some((p) => p.clase === 'proyecto' && p.valor === 'p1'));
  const archivos = partesDeMensaje(aviso.texto).filter((p) => p.clase === 'archivo');
  assert.deepEqual(archivos.map((p) => [p.valor, p.texto]), [['ad-bbbbbbbbbb', 'ad-bbbbbbbbbb.xlsx'], ['ad-cccccccccc', 'ad-cccccccccc.xlsx']]);
  assert.match(textoLegible(aviso.texto), /^Ana mandó Base para revisar con 2 archivos: ad-bbbbbbbbbb\.xlsx ad-cccccccccc\.xlsx\nBase limpia, Script de limpieza$/);
});

test('un nombre muy largo se acorta sin perder la extensión ni partir un emoji', () => {
  const corto = nombreDeAdjunto(`${'Base de datos '.repeat(20)}.xlsx`);
  assert.ok(corto.length <= 160 && corto.endsWith('.xlsx'));
  const conEmoji = nombreDeAdjunto(`${'a'.repeat(154)}🙂🙂.xlsx`);
  assert.equal(conEmoji, `${'a'.repeat(154)}.xlsx`);
  encodeURIComponent(conEmoji);
});
