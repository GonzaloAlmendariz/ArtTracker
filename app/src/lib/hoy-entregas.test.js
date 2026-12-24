import test from 'node:test';
import assert from 'node:assert/strict';
import { urgenciasDeHoy } from './hoy.js';
import {
  conLoQueSigue, fechasAnteriores, fechasPropuestas, gruposDePersona, nombreDePaso, pedidosDeLlegada, pedidosDeLoQueSigue, personasConPendientes,
  textoDeTerminar, unaPorEntrega,
} from './hoy-entregas.js';
import { aplicarLote } from './operaciones/index.js';

const HOY = '2027-01-11';
const ctx = { canal: 'interfaz', hoy: HOY, ahora: `${HOY}T15:00:00.000Z` };
const micro = (id, macroId, nombre, fecha, quien, extra = {}) => ({
  id, macroId, nombre, fecha, proyectoId: 'p1', dias: 1, estado: 'pendiente', responsableIds: [quien], responsableId: quien, ...extra,
});
const datos = (cambio = (d) => d) => cambio({
  proyectos: [{
    id: 'p1', nombre: 'Estudio', codigo: 'E-1', estado: 'ejecucion', deadline: '2027-03-31', etapas: [], insumos: [], controles: [], riesgos: [],
    entregables: [
      { id: 'e1', nombre: 'Primer entregable', fecha: '2027-01-08', estado: 'pendiente', microId: 'a3', responsableIds: ['ana'] },
      { id: 'e2', nombre: 'Segundo entregable', fecha: '2027-01-15', estado: 'pendiente', microId: 'b2', responsableIds: ['ana'] },
    ],
  }],
  macros: [
    { id: 'm1', proyectoId: 'p1', nombre: 'Primer entregable', inicio: '2027-01-04', fin: '2027-01-08', estado: 'en_curso', responsableIds: ['ana'] },
    { id: 'm2', proyectoId: 'p1', nombre: 'Informe', inicio: '2027-01-14', fin: '2027-01-15', estado: 'pendiente', responsableIds: ['ana'], predecesoraClave: 'macro:m1' },
  ],
  micros: [
    micro('a1', 'm1', 'Borrador', '2027-01-05', 'ana'),
    micro('a2', 'm1', 'Revisión', '2027-01-06', 'yo', { predecesoraClave: 'micro:a1' }),
    micro('a3', 'm1', 'Envío', '2027-01-08', 'yo', { predecesoraClave: 'micro:a2' }),
    micro('b1', 'm2', 'Borrador', '2027-01-14', 'ana'),
    micro('b2', 'm2', 'Entrega', '2027-01-15', 'yo', { predecesoraClave: 'micro:b1' }),
  ],
  responsables: [{ id: 'ana', nombre: 'Ana' }, { id: 'yo', nombre: 'Yo' }],
  eventos: [], bitacora: [], ajustes: { miResponsableId: 'yo' }, feriados: [],
});
const filas = (d) => unaPorEntrega(d, urgenciasDeHoy(d, HOY).grupos, HOY);
const conMicro = (id, extra) => (d) => ({ ...d, micros: d.micros.map((m) => (m.id === id ? { ...m, ...extra } : m)) });

test('el borrador, la revisión y el envío salen en una sola fila, en el paso que toca', () => {
  const { atrasado, semana } = filas(datos());
  assert.deepEqual(atrasado.map((i) => i.titulo), ['Primer entregable']);
  assert.deepEqual(semana.map((i) => i.titulo), ['Segundo entregable']);
  const [fila] = atrasado;
  assert.deepEqual(fila.pasos.map((p) => [p.nombre, p.tipo.id, p.estado]), [
    ['Borrador', 'borrador', 'ahora'], ['Revisión', 'revision', 'luego'], ['Envío', 'envio', 'luego'],
  ]);
  assert.equal(fila.textoBoton, 'Borrador listo');
  assert.deepEqual(fila.responsableIds, ['ana']);
  assert.equal(fila.lote.id, 'a1');
  assert.equal(fila.sigue, true);
});

test('la revisión da el visto bueno, y el envío se marca al final', () => {
  const [enRevision] = filas(datos(conMicro('a1', { estado: 'hecha' }))).atrasado;
  assert.equal(enRevision.textoBoton, 'Dar visto bueno');
  assert.equal(enRevision.vistoBueno, true);
  const res = aplicarLote(datos(conMicro('a1', { estado: 'hecha' })), [{ op: 'entregable.cambiar_estado', args: { proyectoId: 'p1', entregableId: 'e1', estado: 'aprobado' } }], ctx);
  assert.equal(res.ok, true);
  const [porEnviar] = filas(res.datos).atrasado;
  assert.equal(porEnviar.textoBoton, 'Envío hecho');
  assert.equal(porEnviar.sigue, false);
  assert.deepEqual(porEnviar.lote, { tipo: 'entregable', proyectoId: 'p1', entregableId: 'e1' });
});

test('una entrega atrasada dice qué otra detiene', () => {
  assert.equal(filas(datos()).atrasado[0].detiene, 'Segundo entregable');
  assert.equal(filas(datos()).semana[0].detiene, null);
});

test('un producto devuelto al equipo no ofrece «Entregado»', () => {
  const rondas = [{ n: 1, enviadoPor: 'ana', enviadoEn: '2027-01-06T15:00:00.000Z', resultado: 'comentarios', comentarios: 'x', cerradaEn: '2027-01-07T15:00:00.000Z' }];
  const d = datos((x) => ({
    ...x, micros: [], macros: [],
    proyectos: x.proyectos.map((p) => ({ ...p, entregables: [{ ...p.entregables[0], microId: null, estado: 'en_curso', rondas }] })),
  }));
  const [fila] = filas(d).atrasado;
  assert.equal(fila.sinBoton, true);
});

test('mover un paso corre los que quedarían antes, salta fines de semana y alarga la actividad', () => {
  const d = datos();
  const [fila] = filas(d).atrasado;
  const sigue = conLoQueSigue(d, fila, '2027-01-15');
  assert.deepEqual(sigue.map((s) => s.a), ['2027-01-18', '2027-01-19']);
  const pedidos = pedidosDeLoQueSigue(fila, sigue);
  assert.deepEqual(pedidos.map((p) => p.args.id), ['a2', 'a3', 'm1']);
  const res = aplicarLote(d, [{ op: 'actividad.mover', args: { tipo: 'micro', id: 'a1', fecha: '2027-01-15' } }, ...pedidos], ctx);
  assert.equal(res.ok, true, JSON.stringify(res.errores));
  assert.equal(res.datos.macros[0].fin, '2027-01-19');
});

test('una fecha acordada con el cliente no se corre: se avisa', () => {
  const d = datos((x) => ({ ...x, proyectos: x.proyectos.map((p) => ({ ...p, entregables: p.entregables.map((e) => ({ ...e, clase: 'cliente' })) })) }));
  const sigue = conLoQueSigue(d, filas(d).atrasado[0], '2027-01-15');
  assert.deepEqual(sigue.map((s) => [s.a, s.choca]), [['2027-01-18', false], ['2027-01-08', true]]);
});

test('las fechas propuestas son días hábiles y dicen quién está libre', () => {
  const d = datos((x) => ({ ...x, micros: [...x.micros, micro('z', 'm2', 'Tabulación', '2027-01-12', 'ana')] }));
  const [fila] = filas(d).atrasado;
  assert.deepEqual(fechasPropuestas(d, fila, HOY).map((p) => [p.fecha, p.motivo]), [
    ['2027-01-13', 'libre'], ['2027-01-12', 'siguiente'], ['2027-01-18', 'semana'],
  ]);
  const viernes = fechasPropuestas({ ...d, responsables: [] }, fila, '2026-12-24');
  assert.deepEqual(viernes.map((p) => p.fecha), ['2026-12-28', '2026-12-31']);
});

test('las fechas anteriores salen desde la tercera vez que se mueve', () => {
  const mov = (cuando, de, a) => ({ cuando: `${cuando}T15:00:00.000Z`, autorId: 'yo', motivo: 'x', cambios: [{ campo: 'fecha', de, a }] });
  const una = [mov('2026-12-20', '2026-12-22', '2027-01-04')];
  const con = (historial) => { const d = datos(conMicro('a1', { historial })); return fechasAnteriores(d, filas(d).atrasado[0]); };
  assert.deepEqual(con(una), []);
  assert.deepEqual(con([...una, mov('2027-01-02', '2027-01-04', '2027-01-05')]), ['2026-12-22', '2027-01-04']);
});

test('el filtro por persona usa a quien tiene el paso de ahora', () => {
  const d = datos();
  const grupos = filas(d);
  assert.deepEqual(personasConPendientes(d, grupos).map((p) => p.id), ['ana']);
  assert.equal(gruposDePersona(grupos, 'yo').atrasado.length, 0);
  assert.equal(gruposDePersona(grupos, 'ana').atrasado.length, 1);
});

test('una espera se resuelve con su operación', () => {
  assert.deepEqual(pedidosDeLlegada({ espera: { kind: 'micro', actividadId: 'a1' } }, HOY), [{ op: 'espera.cerrar', args: { tipo: 'micro', id: 'a1', fecha: HOY } }]);
  assert.equal(pedidosDeLlegada({ proyectoId: 'p1', espera: { kind: 'insumo', insumoId: 'i1' } }, HOY)[0].op, 'insumo.recibir');
});

test('cada paso lleva la palabra que usó la persona', () => {
  assert.equal(nombreDePaso('Borrador de la base'), 'Borrador');
  assert.equal(nombreDePaso('Revisión 2 de la base'), 'Revisión 2');
  assert.equal(nombreDePaso('Subsanación'), 'Subsanación');
  assert.equal(textoDeTerminar('Subsanación 2'), 'Subsanación lista');
  assert.equal(textoDeTerminar('Piloto en Lima'), null);
});

// El producto puede colgar de su borrador y no del envío (hallazgo de la
// revisión del PR 460): el borrador sigue siendo el primer paso.
test('con el producto enlazado a su borrador, el primer botón es "Borrador listo" y no da el visto bueno', () => {
  const d = datos((x) => ({ ...x, proyectos: x.proyectos.map((p) => ({ ...p, entregables: p.entregables.map((e) => (e.id === 'e1' ? { ...e, microId: 'a1' } : e)) })) }));
  const primera = (y) => Object.values(filas(y)).flat().find((i) => i.titulo === 'Primer entregable');
  const fila = primera(d);
  assert.equal(fila.textoBoton, 'Borrador listo');
  assert.ok(!fila.vistoBueno && !fila.sinBoton);
  assert.deepEqual([fila.lote.tipo, fila.lote.id], ['micro', 'a1']);
  // Tras el borrador toca la revisión, y recién ahí el visto bueno.
  const conBorrador = primera(conMicro('a1', { estado: 'hecha' })(d));
  assert.equal(conBorrador.lote.id, 'a2');
  assert.equal(conBorrador.vistoBueno, true);
  const enviado = aplicarLote(d, [{ op: 'entregable.cambiar_estado', args: { proyectoId: 'p1', entregableId: 'e1', estado: 'entregado' } }], ctx);
  assert.equal(enviado.ok, false);
});

test('"Llegó" de una nota marca su casilla con una operación, y repetirlo no la desmarca', () => {
  const d = datos((x) => ({ ...x, bitacora: [{ id: 'n1', proyectoId: 'p1', fecha: '2027-01-08', texto: 'Acuerdos\n- [x] Listo\n- [ ] Enviar la base', tipo: 'avance' }] }));
  const pedidos = pedidosDeLlegada({ espera: { kind: 'compromiso', entradaId: 'n1', compromisoId: 'n1:1' } }, HOY);
  const una = aplicarLote(d, pedidos, ctx);
  assert.equal(una.ok, true, JSON.stringify(una.errores));
  assert.match(una.datos.bitacora[0].texto, /- \[x\] Enviar la base/);
  const dos = aplicarLote(una.datos, pedidos, ctx);
  assert.match((dos.datos ?? una.datos).bitacora[0].texto, /- \[x\] Enviar la base/);
  assert.match([].concat(dos.errores ?? []).join(), /^$|cambi/);
  assert.equal(aplicarLote(d, [{ op: 'compromiso.cumplir', args: { entradaId: 'n1', indice: 7 } }], ctx).ok, false);
});
