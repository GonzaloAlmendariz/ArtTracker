import test from 'node:test';
import assert from 'node:assert/strict';
import { conAtrasadoAparte, decisionesPorDia, filtroOfrecido, filtrosDeNotas, notasPorDia, pendienteDeNotas } from './notas-del-area.js';
import { decisionParecida, registroDeDecisiones, ultimasDecisionesDeProyecto } from './decisiones.js';
import { compromisosDeEntrada } from './compromisos.js';
import { aplicarLote } from './operaciones/index.js';

const HOY = '2026-12-22';
const ctx = { canal: 'interfaz', hoy: HOY };
const data = {
  ajustes: {}, eventos: [], feriados: [],
  proyectos: [{ id: 'p1', nombre: 'Encuesta', codigo: 'ENC', insumos: [{ id: 'i1', nombre: 'Base de datos', estado: 'pendiente' }] }, { id: 'p2', nombre: 'Censo' }],
  responsables: [{ id: 'r1', nombre: 'Bruno' }, { id: 'r2', nombre: 'Carla' }],
  macros: [{ id: 'm1', proyectoId: 'p1', nombre: 'Trabajo de campo', inicio: '2026-12-01', fin: '2027-01-10', responsableIds: ['r1'], espera: { de: 'Lucía', que: 'el permiso', desde: '2026-12-10', hasta: '2026-12-15' } }],
  micros: [],
  bitacora: [
    { id: 'n1', proyectoId: 'p1', tipo: 'avance', texto: 'Se atrasa cinco días por lluvias.', autorId: 'r2', fecha: '2026-11-20', plan: [{ que: 'fecha', kind: 'macro', id: 'm1', nombre: 'Campo', de: '2026-12-29', a: '2027-01-05' }] },
    { id: 'n2', proyectoId: 'p1', tipo: 'decision', texto: 'Decisión: la muestra queda en 800 casos.', autorId: 'r2', fecha: '2026-11-25' },
    { id: 'n3', proyectoId: 'p1', tipo: 'decision', texto: 'Buena sesión.\nDecisión: ampliar la muestra a 1200 casos.', autorId: 'r1', fecha: '2026-12-08' },
    { id: 'n4', proyectoId: 'p2', tipo: 'avance', texto: '- [ ] Llamar a la municipalidad\n- [ ] Enviar la base el viernes', autorId: 'r1', fecha: '2026-12-07' },
  ],
};
const ids = (dias) => dias.flatMap((d) => d.hojas.flatMap((h) => h.notas.map((n) => n.id)));

test('una nota se encuentra por la actividad que cambió, con su nombre de hoy', () => {
  const filtros = filtrosDeNotas(data, { hoy: HOY });
  const campo = filtroOfrecido('trabajo de', filtros);
  assert.equal(campo.texto, 'Trabajo de campo');
  assert.deepEqual(ids(notasPorDia(data, { filtros: [campo] })), ['n1']);
  // Lo que se ofrece se suma a lo encontrado y no quita nada.
  assert.deepEqual(ids(notasPorDia(data, { buscar: 'campo', oferta: filtroOfrecido('campo', filtros) })), ['n1']);
});

test('persona y mes se combinan, y solo se ofrece lo que alguna nota tiene', () => {
  const filtros = filtrosDeNotas(data, { hoy: HOY });
  const carla = filtroOfrecido('muestra car', filtros);
  assert.deepEqual([carla.texto, carla.deja], ['Carla', 'muestra']);
  const noviembre = filtroOfrecido('nov', filtros, [carla]);
  assert.deepEqual(ids(notasPorDia(data, { filtros: [carla, noviembre] })), ['n2', 'n1']);
  assert.equal(filtroOfrecido('ca', filtros), null);
  assert.equal(filtroOfrecido('enero', filtros), null);
  assert.deepEqual(decisionesPorDia(data, { filtros: [carla] }).map((d) => d.fecha), ['2026-11-25']);
});

test('una decisión reemplaza a la anterior que se le parece, y se puede separar', () => {
  const vieja = decisionParecida(data, 'Ampliar la muestra a 1200 casos', { proyectoId: 'p1', fecha: '2026-12-08', entradaId: 'n3' });
  assert.equal(vieja.entradaId, 'n2');
  assert.equal(decisionParecida(data, 'Contratar dos encuestadores más', { proyectoId: 'p1' }), null);
  const nueva = registroDeDecisiones(data).find((x) => x.entradaId === 'n3');
  const { ok, datos, errores } = aplicarLote(data, [{ op: 'decision.reemplazar', args: { entradaId: 'n3', decision: nueva.texto, anteriorId: vieja.id } }], ctx);
  assert.ok(ok, errores?.join());
  const [a, b] = registroDeDecisiones(datos);
  assert.equal(a.antes.texto, vieja.texto);
  assert.equal(b.despues.fecha, '2026-12-08');
  // La ficha del proyecto solo muestra la vigente.
  assert.deepEqual(ultimasDecisionesDeProyecto(datos, 'p1').map((x) => x.entradaId), ['n3']);
  // Al corregir la nota siguen unidas, aunque la línea cambie de lugar.
  const corregida = aplicarLote(datos, [{ op: 'nota.corregir', args: { entradaId: 'n3', texto: 'Decisión: ampliar la muestra a 1250 casos.' } }], ctx).datos;
  assert.equal(registroDeDecisiones(corregida)[0].antes.entradaId, 'n2');
  const separada = aplicarLote(corregida, [{ op: 'decision.separar', args: { entradaId: 'n3', decision: registroDeDecisiones(corregida)[0].antes.decision } }], ctx);
  assert.ok(separada.ok);
  assert.ok(registroDeDecisiones(separada.datos).every((x) => !x.antes && !x.despues));
});

test('lo atrasado va aparte y cada pendiente acepta una fecha', () => {
  const p = conAtrasadoAparte(pendienteDeNotas(data, { hoy: HOY }));
  assert.deepEqual(p.atrasado.map((x) => [x.era, x.fecha]), [['hacer', '2026-12-11'], ['espera', '2026-12-15']]);
  assert.equal(p.hacer[0].fecha, null);
  const lote = (pedidos) => { const r = aplicarLote(data, pedidos, ctx); assert.ok(r.ok, r.errores?.join()); return r.datos; };
  const con = lote([{ op: 'compromiso.cambiar_fecha', args: { entradaId: 'n4', indice: 0, fecha: '2026-12-28' } }, { op: 'compromiso.cambiar_fecha', args: { entradaId: 'n4', indice: 1, fecha: '2026-12-29' } }]);
  assert.deepEqual(compromisosDeEntrada(con.bitacora[3]).map((c) => c.fecha), ['2026-12-28', '2026-12-29']);
  assert.doesNotMatch(con.bitacora[3].texto, /viernes/);
  const { espera } = lote([{ op: 'espera.reprogramar', args: { tipo: 'macro', id: 'm1', hasta: '2026-12-28' } }]).macros[0];
  assert.deepEqual([espera.desde, espera.hasta], ['2026-12-10', '2026-12-28']);
});
