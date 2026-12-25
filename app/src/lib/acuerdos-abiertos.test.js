import test from 'node:test';
import assert from 'node:assert/strict';
import { acuerdosAbiertos, respuestaDeAcuerdo } from './acuerdos-abiertos.js';
import { compromisosDeEntrada } from './compromisos.js';
import { demoDataset } from './demo-dataset.js';
import { macroParaEncargo, macrosAbiertas } from './encargos-de-nota.js';
import { cambioEnTexto, insumoDeReunion, insumoEnTexto } from './insumo-reunion.js';
import { aplicarLote } from './operaciones/index.js';

const HOY = '2026-12-28';
const base = demoDataset({ hoy: HOY });
const SAT = base.proyectos.find((p) => p.codigo === 'SAT-2026').id;
const [ana, luis] = base.responsables.filter((r) => r.estado !== 'retirado');
const corto = (r) => r.nombre.split(' ')[0];
const nota = (mas) => ({ id: 'n1', tipo: 'reunion', reunionId: 'r1', proyectoId: SAT, fecha: '2026-12-07', autorId: null, texto: 'x', ...mas });
const con = (...notas) => ({ ...base, bitacora: notas });
const encargos = nota({ seguimientoEstado: 'requiere_accion', plan: [{ que: 'pendiente', nombre: 'Escribir al cliente', de: corto(ana) }, { que: 'pendiente', nombre: 'Llamar a la imprenta', de: corto(luis) }] });
const puntos = (d, mas = {}) => acuerdosAbiertos(d, { hoy: HOY, fecha: HOY, ...mas }).get(SAT) ?? [];
const responder = (d, p, como, fecha) => { const r = aplicarLote(d, [respuestaDeAcuerdo(p, como, fecha).pedido], { canal: 'interfaz', hoy: HOY }); assert.ok(r.ok, r.errores?.join()); return r.datos; };

test('un encargo sin fecha sigue en Por conversar, con quién lo tiene y de cuándo es, aunque hubo otra reunión después', () => {
  const d = con(encargos, nota({ id: 'n2', reunionId: 'r2', fecha: '2026-12-21', texto: 'Todo igual' }));
  assert.deepEqual(puntos(d).map((p) => [p.texto, p.quienes, p.detalle]), [
    ['Escribir al cliente', [ana.id], 'Reunión del lun 7 dic'], ['Llamar a la imprenta', [luis.id], 'Reunión del lun 7 dic'],
  ]);
  const fila = insumoDeReunion(d, { hoy: HOY }).proyectos.find((p) => p.id === SAT);
  assert.equal(fila.puntos.filter((p) => p.que === 'acuerdo').length, 2);
});

test('el del reporte también, y lo que se anota en la reunión de hoy todavía no', () => {
  assert.equal(puntos(con({ ...encargos, tipo: 'reporte', reunionId: null, fecha: '2026-12-23' }))[0].detalle, 'Reporte del mié 23 dic');
  assert.deepEqual(puntos(con(encargos), { sin: { id: 'r1' } }), []);
});

test('responder uno no cierra el otro de la misma nota, y respondidos los dos la nota queda resuelta', () => {
  let d = con(encargos);
  d = responder(d, puntos(d)[0], 'terminado');
  assert.deepEqual(puntos(d).map((p) => p.texto), ['Llamar a la imprenta']);
  assert.equal(d.bitacora[0].seguimientoEstado, 'requiere_accion');
  d = responder(d, puntos(d)[0], 'ya_no_va');
  assert.deepEqual(puntos(d), []);
  assert.equal(d.bitacora[0].seguimientoEstado, 'resuelto');
});

test('ponerle fecha a un encargo lo pasa al plan, con su responsable', () => {
  const d = responder(con(encargos), puntos(con(encargos))[0], 'fecha', '2027-01-05');
  const micro = d.micros.at(-1);
  assert.deepEqual([micro.nombre, micro.fecha, micro.responsableIds, micro.origen.entradaId], ['Escribir al cliente', '2027-01-05', [ana.id], 'n1']);
  assert.deepEqual(puntos(d).map((p) => p.texto), ['Llamar a la imprenta']);
});

test('una casilla sin marcar: vencida dice "Atrasado", con fecha por venir no se conversa y descartada no cuenta como hecha', () => {
  const casilla = (texto) => con(nota({ texto }));
  const vencida = casilla(`- [ ] Enviar la base @[${ana.nombre}](persona:${ana.id}) @[14 dic 2026](fecha:2026-12-14)`);
  assert.deepEqual(puntos(vencida).map((p) => [p.texto, p.estado, p.fecha]), [['Enviar la base', 'Atrasado', '2026-12-14']]);
  const movida = responder(vencida, puntos(vencida)[0], 'fecha', '2027-01-11');
  assert.deepEqual(puntos(movida), []);
  assert.equal(compromisosDeEntrada(movida.bitacora[0])[0].fecha, '2027-01-11');
  const aMano = casilla('- [ ] Enviar la base el 14 de diciembre');
  assert.equal(compromisosDeEntrada(responder(aMano, puntos(aMano)[0], 'fecha', '2027-01-11').bitacora[0])[0].fecha, '2027-01-11');
  const fuera = responder(vencida, puntos(vencida)[0], 'ya_no_va');
  assert.deepEqual(puntos(fuera), []);
  assert.equal(compromisosDeEntrada(fuera.bitacora[0])[0].completada, false);
});

test('una dificultad que solo se contó no es un acuerdo por responder', () => {
  assert.deepEqual(puntos(con(nota({ tipo: 'dificultad', reunionId: null, texto: 'Faltan encuestadores' }))), []);
});

test('al copiar, cada acuerdo lleva a su responsable y su fecha', () => {
  const dePersona = (id) => base.responsables.find((r) => r.id === id);
  assert.equal(cambioEnTexto({ que: 'pendiente', nombre: 'Avance del informe', quienes: [ana.id], a: '2027-01-04' }, { persona: dePersona }), `${ana.nombre}: Avance del informe, para el lun 4 ene`);
  assert.match(insumoEnTexto(insumoDeReunion(con(encargos), { hoy: HOY }), { persona: dePersona }), new RegExp(`${ana.nombre}: Escribir al cliente \\(Reunión del lun 7 dic\\)`));
});

test('desde el tercer cambio de fecha se conversa, con el total', () => {
  const macro = base.macros.find((m) => m.proyectoId === SAT && m.estado !== 'hecha' && m.fin > HOY);
  const fechas = ['2027-01-04', '2027-01-07', '2027-01-13', '2027-01-20'];
  const pasos = (n) => fechas.slice(0, n).map((de, i) => ({ id: `h${i}`, cuando: `2026-12-${22 + i}T15:00:00.000Z`, cambios: [{ campo: 'fin', de, a: fechas[i + 1] }] }));
  const de = (n, ultima = '2026-12-21') => insumoDeReunion({ ...con(nota({ fecha: ultima })), macros: base.macros.map((m) => (m.id === macro.id ? { ...m, fin: fechas[n], historial: pasos(n), espera: undefined } : m)) }, { hoy: HOY })
    .proyectos.find((p) => p.id === SAT).puntos.filter((p) => p.que === 'cambios').map((p) => [p.texto, p.detalle]);
  assert.deepEqual(de(2), []);
  assert.deepEqual(de(3), [[macro.nombre, 'Cambió de fecha 3 veces, 12 días en total']]);
  assert.deepEqual(de(3, '2026-12-26'), [], 'lo que no volvió a moverse desde la reunión anterior ya se conversó');
});

test('un encargo va en la macro que lo nombra y no en la que está en marcha', () => {
  const macros = macrosAbiertas(base, SAT);
  const donde = (texto, dia) => macroParaEncargo(texto, macros, { dia })?.n;
  assert.equal(donde('Avance del informe', '2027-01-04'), 'Redacción del informe de campo');
  assert.equal(donde('Reporte de supervisión', '2027-01-05'), 'Supervisión de campo');
});
