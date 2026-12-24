import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from '../demo-dataset.js';
import { aplicar, previsualizar } from './index.js';
import { esVencida, listarVencidos } from './vencidos.js';
import { resumenHoy } from './consultas.js';
import { entregableCerrado, entregableEntregado, migrarDatos } from '../domain.js';

// Demo armada en julio y leída en septiembre: el plan quedó viejo.
const HOY = '2026-09-15';
const ctx = { canal: 'api', autor: 'prueba', hoy: HOY, ahora: '2026-09-15T14:00:00.000Z' };
const datos = () => demoDataset({ hoy: '2026-07-22' });
const resolver = (items, extra = {}) => ({ op: 'vencidos.resolver', args: { items, ...extra } });

test('vencidos: lista lo vencido sin cerrar, lo más atrasado primero, con sus entregables', () => {
  const v = listarVencidos(datos(), { hoy: HOY });
  assert.ok(v.total >= 10);
  assert.equal(v.total, v.macros + v.micros);
  assert.equal(v.porProyecto.reduce((s, p) => s + p.total, 0), v.total);
  const fines = v.items.map((i) => i.fin);
  assert.deepEqual(fines, [...fines].sort());
  assert.ok(v.items.every((i) => i.diasAtraso > 0 && i.estado !== 'hecha'));
  assert.ok(v.items.some((i) => i.entregablesPendientes.length));
  const uno = v.porProyecto[0].proyectoId;
  assert.ok(listarVencidos(datos(), { hoy: HOY, proyectoId: uno }).items.every((i) => i.proyectoId === uno));
});

test('vencidos.resolver: vista previa por actividad y sin tocar datos', () => {
  const d = datos();
  const libres = listarVencidos(d, { hoy: HOY }).items.filter((i) => !i.entregablesPendientes.length && !i.conMicros).slice(0, 3);
  assert.equal(libres.length, 3);
  const pedido = resolver([
    { tipo: libres[0].tipo, id: libres[0].id, accion: 'hecha' },
    { tipo: libres[1].tipo, id: libres[1].id, accion: 'mover', dias: 60, motivo: 'Acordado por correo' },
    { tipo: libres[2].tipo, id: libres[2].id, accion: 'no_aplica', motivo: 'El cliente lo retiró' },
  ]);
  const vista = previsualizar(d, pedido, ctx);
  assert.equal(vista.ok, true, JSON.stringify(vista));
  assert.equal(vista.resumen, 'Poner al día 3 actividades vencidas');
  assert.equal(vista.detalle.length, 3);
  assert.match(vista.detalle[0], /como hecha$/);
  assert.match(vista.detalle[1], /60 días más tarde .*\(Acordado por correo\)$/);
  assert.match(vista.detalle[2], /"ya no aplica" \(El cliente lo retiró\)$/);
  assert.equal(listarVencidos(d, { hoy: HOY }).total, listarVencidos(datos(), { hoy: HOY }).total);
});

test('vencidos.resolver: hecha, mover y no_aplica dejan el plan al día sin borrar nada', () => {
  const d = datos();
  const antes = listarVencidos(d, { hoy: HOY });
  const libres = antes.items.filter((i) => !i.entregablesPendientes.length && !i.conMicros).slice(0, 3);
  const r = aplicar(d, resolver([
    { tipo: libres[0].tipo, id: libres[0].id, accion: 'hecha' },
    { tipo: libres[1].tipo, id: libres[1].id, accion: 'mover', desde: '2026-09-21' },
    { tipo: libres[2].tipo, id: libres[2].id, accion: 'no_aplica', motivo: 'Ya no se hará' },
  ]), ctx);
  assert.equal(r.ok, true, JSON.stringify(r));
  const despues = listarVencidos(r.datos, { hoy: HOY });
  // Las tres resueltas y las macros que se quedaron sin nada pendiente.
  const cerradasSolas = antes.items.filter((i) => i.tipo === 'macro' && !libres.includes(i)
    && r.datos.macros.find((m) => m.id === i.id).estado === 'hecha').length;
  assert.equal(despues.total, antes.total - 3 - cerradasSolas);
  const col = (i) => (i.tipo === 'micro' ? 'micros' : 'macros');
  const de = (i) => r.datos[col(i)].find((a) => a.id === i.id);
  assert.equal(de(libres[0]).estado, 'hecha');
  assert.equal(de(libres[0]).noAplica, undefined);
  const movida = de(libres[1]);
  assert.equal(movida.inicio ?? movida.fecha, '2026-09-21');
  if (libres[1].tipo === 'macro') {
    const duracion = (x) => (Date.parse(x.fin) - Date.parse(x.inicio));
    assert.equal(duracion(movida), duracion(d.macros.find((m) => m.id === movida.id)));
  }
  const noAplica = de(libres[2]);
  assert.equal(noAplica.estado, 'hecha');
  assert.deepEqual(noAplica.noAplica, { en: HOY, motivo: 'Ya no se hará' });
  assert.equal(r.datos.macros.length, d.macros.length);
  assert.equal(r.datos.micros.length, d.micros.length);

  // Reabrir quita la marca y vuelve a contar como vencida.
  const re = aplicar(r.datos, { op: 'actividad.reabrir', args: { tipo: libres[2].tipo, id: libres[2].id } }, ctx);
  assert.equal(re.ok, true);
  const reabierta = re.datos[col(libres[2])].find((a) => a.id === libres[2].id);
  assert.equal(reabierta.noAplica ?? null, null);
  assert.ok(esVencida(libres[2].tipo, reabierta, HOY));
});

test('vencidos.resolver: con entregables pendientes pide cerrarEntregables y no aplica nada a medias', () => {
  const d = datos();
  const items = listarVencidos(d, { hoy: HOY }).items;
  const conEntregable = items.find((i) => i.entregablesPendientes.length);
  const libre = items.find((i) => !i.entregablesPendientes.length && !i.conMicros);
  const pedido = resolver([
    { tipo: libre.tipo, id: libre.id, accion: 'hecha' },
    { tipo: conEntregable.tipo, id: conEntregable.id, accion: 'hecha' },
  ]);
  const r = aplicar(d, pedido, ctx);
  assert.equal(r.ok, false);
  assert.equal(r.codigo, 'conflicto');
  assert.match(r.error ?? r.mensaje ?? JSON.stringify(r), /entregables sin entregar/);

  // Sin el visto bueno no se da por enviado (dueño, 23 dic); con él, sí.
  const cerrar = { ...pedido, args: { ...pedido.args, cerrarEntregables: true } };
  assert.match(JSON.stringify(aplicar(d, cerrar, ctx)), /Falta el visto bueno/);
  for (const e of d.proyectos.find((x) => x.id === conEntregable.proyectoId).entregables) {
    if (conEntregable.entregablesPendientes.some((x) => x.id === e.id)) e.estado = 'aprobado';
  }
  const ok = aplicar(d, cerrar, ctx);
  assert.equal(ok.ok, true, JSON.stringify(ok));
  const p = ok.datos.proyectos.find((x) => x.id === conEntregable.proyectoId);
  for (const e of conEntregable.entregablesPendientes) assert.equal(p.entregables.find((x) => x.id === e.id).estado, 'entregado');
  assert.equal(ok.datos[conEntregable.tipo === 'micro' ? 'micros' : 'macros'].find((a) => a.id === conEntregable.id).estado, 'hecha');
});

test('vencidos.resolver: "ya no aplica" marca sus entregables sin darlos por entregados', () => {
  const d = datos();
  const conEntregable = listarVencidos(d, { hoy: HOY }).items.find((i) => i.entregablesPendientes.length);
  const pedido = resolver([{ tipo: conEntregable.tipo, id: conEntregable.id, accion: 'no_aplica', motivo: 'Lo retiró el cliente' }]);
  assert.equal(aplicar(d, pedido, ctx).codigo, 'conflicto');
  const r = aplicar(d, { ...pedido, args: { ...pedido.args, cerrarEntregables: true } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r));
  const p = r.datos.proyectos.find((x) => x.id === conEntregable.proyectoId);
  for (const e of conEntregable.entregablesPendientes) {
    const nuevo = p.entregables.find((x) => x.id === e.id);
    assert.equal(nuevo.estado, e.estado, 'conserva su estado');
    assert.deepEqual(nuevo.noAplica, { en: HOY, motivo: 'Lo retiró el cliente' });
    assert.ok(entregableCerrado(nuevo) && !entregableEntregado(nuevo));
  }
  // Ya no aparece entre lo que vence ni entre lo pendiente del proyecto.
  const hoy = resumenHoy(r.datos, { hoy: HOY, dias: 120 });
  assert.ok(!JSON.stringify(hoy).includes(conEntregable.entregablesPendientes[0].id));
  // Reabrir la actividad devuelve también sus entregables.
  const re = aplicar(r.datos, { op: 'actividad.reabrir', args: { tipo: conEntregable.tipo, id: conEntregable.id } }, ctx);
  const devuelto = re.datos.proyectos.find((x) => x.id === conEntregable.proyectoId).entregables.find((x) => x.id === conEntregable.entregablesPendientes[0].id);
  assert.equal(devuelto.noAplica ?? null, null);
});

test('vencidos.resolver: mover una macro arrastra sus micros abiertas; la lista explícita manda', () => {
  const d = datos();
  const macro = listarVencidos(d, { hoy: HOY }).items.find((i) => i.conMicros);
  const abiertas = d.micros.filter((m) => m.macroId === macro.id && m.estado !== 'hecha');
  assert.ok(abiertas.length >= 1);
  const r = aplicar(d, resolver([{ tipo: 'macro', id: macro.id, accion: 'mover', dias: 14 }]), { ...ctx, canal: 'interfaz' });
  assert.equal(r.ok, true, JSON.stringify(r));
  for (const m of abiertas) {
    const nueva = r.datos.micros.find((x) => x.id === m.id);
    assert.equal(nueva.fecha, new Date(Date.parse(`${m.fecha}T00:00:00Z`) + 14 * 86400000).toISOString().slice(0, 10));
  }
});

test('vencidos.resolver: rechaza duplicados, lo ya cerrado y mover sin días', () => {
  const d = datos();
  const i = listarVencidos(d, { hoy: HOY }).items.find((x) => !x.entregablesPendientes.length && !x.conMicros);
  const dup = aplicar(d, resolver([{ tipo: i.tipo, id: i.id, accion: 'hecha' }, { tipo: i.tipo, id: i.id, accion: 'hecha' }]), ctx);
  assert.equal(dup.codigo, 'conflicto');
  const sinDias = aplicar(d, resolver([{ tipo: i.tipo, id: i.id, accion: 'mover' }]), ctx);
  assert.equal(sinDias.codigo, 'conflicto');
  const hecha = aplicar(d, resolver([{ tipo: i.tipo, id: i.id, accion: 'hecha' }]), ctx);
  const otra = aplicar(hecha.datos, resolver([{ tipo: i.tipo, id: i.id, accion: 'no_aplica' }]), ctx);
  assert.equal(otra.codigo, 'conflicto');
  assert.equal(aplicar(d, resolver([{ tipo: i.tipo, id: i.id, accion: 'borrar' }]), ctx).codigo, 'invalida');
});

test('noAplica del entregable sobrevive a guardar y abrir los datos', () => {
  const d = datos();
  const conEntregable = listarVencidos(d, { hoy: HOY }).items.find((i) => i.entregablesPendientes.length);
  const r = aplicar(d, resolver([{ tipo: conEntregable.tipo, id: conEntregable.id, accion: 'no_aplica' }], { cerrarEntregables: true }), ctx);
  const leido = migrarDatos(JSON.parse(JSON.stringify(r.datos)));
  const e = leido.proyectos.find((x) => x.id === conEntregable.proyectoId).entregables.find((x) => x.id === conEntregable.entregablesPendientes[0].id);
  assert.deepEqual(e.noAplica, { en: HOY });
});

test('vencidos.resolver: no toca un proyecto finalizado', async () => {
  const { planResolucion } = await import('./vencidos.js');
  const d = { proyectos: [{ id: 'p', nombre: 'Uno', estado: 'finalizado', entregables: [] }], macros: [{ id: 'm', proyectoId: 'p', nombre: 'Campo', inicio: '2026-01-05', fin: '2026-01-09', estado: 'pendiente' }], micros: [], responsables: [] };
  const { problemas } = planResolucion(d, { items: [{ tipo: 'macro', id: 'm', accion: 'mover', dias: 7 }] }, { hoy: '2026-02-01' });
  assert.match(problemas[0], /está cerrado/);
});
