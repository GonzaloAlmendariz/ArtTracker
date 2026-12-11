import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from '../demo-dataset.js';
import { anotar, anotarConProveedor, limpiarCorreo, operacionesMarcadas } from './anotador.js';
import { aplicarLote } from './index.js';

const HOY = '2026-07-22';
const ctx = { hoy: HOY, ahora: '2026-07-22T15:00:00.000Z' };
const datos = () => demoDataset({ hoy: HOY });

const CORREO = `De: Contraparte <contraparte@example.com>
Asunto: RE: Encuesta de satisfacción ciudadana - cronograma
Hola Gonzalo,
- Se acordó con el cliente que el trabajo de campo termina el 21 de agosto.
- Renzo envía la base limpia el viernes.
- Quedamos en esperar la aprobación del cliente hasta el 30 de julio.
Saludos,
Ana
> El 20 jul escribió: texto citado que no debe leerse`;

test('limpiarCorreo: asunto, sin cabeceras, saludo, firma ni citas', () => {
  const { asunto, cuerpo } = limpiarCorreo(CORREO);
  assert.equal(asunto, 'Encuesta de satisfacción ciudadana - cronograma');
  assert.ok(!/De:|Hola|Saludos|citado/.test(cuerpo));
  assert.equal(cuerpo.split('\n').length, 3);
});

test('correo → nota, fecha renegociada, micro con entregable e insumo', () => {
  const d = datos();
  const r = anotar(d, { texto: CORREO, tipo: 'correo' }, ctx);
  const ops = r.propuestas.map((p) => p.op);
  assert.equal(ops[0], 'reunion.registrar');
  assert.match(r.propuestas[0].args.titulo, /^Correo: Encuesta/);
  const mover = r.propuestas.find((p) => p.op === 'actividad.mover');
  assert.equal(mover.args.fin, '2026-08-21');
  assert.match(mover.args.motivo, /^Acordado en Correo/);
  const insumo = r.propuestas.find((p) => p.op === 'insumo.registrar');
  assert.deepEqual(insumo.args, { proyectoId: mover.proyectoId, nombre: 'Aprobación', de: 'Cliente', esperadoPara: '2026-07-30' });
  assert.equal(insumo.marcada, false, 'confianza media: no viene marcada');
  const micro = r.propuestas.find((p) => p.op === 'micro.crear');
  assert.ok(micro.args.origen.entradaId.$creado === 0);
  assert.ok(r.propuestas.some((p) => p.op === 'entregable.crear' && p.depende === micro.id));
  // Nada de la cita ni de la firma.
  assert.ok(!JSON.stringify(r).includes('citado'));
});

test('aplicar lo marcado en un solo lote deja el acuerdo ligado a su nota', () => {
  const d = datos();
  const r = anotar(d, { texto: CORREO, tipo: 'correo' }, ctx);
  const lote = aplicarLote(d, operacionesMarcadas(r.propuestas), { ...ctx, canal: 'anotador' });
  assert.equal(lote.ok, true, JSON.stringify(lote.errores));
  const nota = lote.datos.bitacora.at(-1);
  const micro = lote.datos.micros.find((m) => m.nombre === 'Envía la base limpia');
  assert.equal(micro.origen.entradaId, nota.id);
  assert.ok(!lote.datos.proyectos.some((p) => (p.insumos ?? []).some((i) => i.nombre === 'Aprobación')), 'el insumo no estaba marcado');
});

test('desmarcar una propuesta quita lo que depende de ella y renumera', () => {
  const d = datos();
  const r = anotar(d, { texto: CORREO, tipo: 'correo' }, ctx);
  const micro = r.propuestas.find((p) => p.op === 'micro.crear');
  const sinMicro = operacionesMarcadas(r.propuestas, r.propuestas.filter((p) => p.id !== micro.id).map((p) => p.id));
  assert.ok(!sinMicro.some((o) => o.op === 'entregable.crear' && o.args.microId));
  assert.equal(aplicarLote(d, sinMicro, ctx).ok, true);
});

test('conformidad del cliente: decisión en la nota y entregable como entregado', () => {
  const d = datos();
  const p = d.proyectos.find((x) => (x.entregables ?? []).some((e) => e.estado !== 'entregado' && e.nombre.split(' ').length >= 2));
  const e = p.entregables.find((x) => x.estado !== 'entregado' && x.nombre.split(' ').length >= 2);
  const r = anotar(d, { texto: `${p.nombre}:\n- El cliente dio conformidad al ${e.nombre.toLowerCase()}.`, tipo: 'reporte' }, ctx);
  const nota = r.propuestas.find((x) => x.op === 'nota.registrar');
  assert.match(nota.args.texto, /^\*\*Decisión:\*\*/);
  const estado = r.propuestas.find((x) => x.op === 'entregable.cambiar_estado');
  assert.deepEqual(estado.args, { proyectoId: p.id, entregableId: e.id, estado: 'entregado' });
  assert.equal(r.senales[0].tipo, 'conformidad');
});

test('texto vacío no propone nada', () => {
  assert.deepEqual(anotar(datos(), { texto: '   ' }, ctx).propuestas, []);
});

test('proveedor de IA opcional: se valida y nunca se aplica solo', async () => {
  const d = datos();
  const proyectoId = d.proyectos[0].id;
  const proveedor = async ({ catalogo, contexto }) => {
    assert.ok(catalogo.some((o) => o.nombre === 'evento.crear'));
    assert.ok(contexto.proyectos.length > 0);
    return { operaciones: [
      { op: 'evento.crear', args: { titulo: 'Estatus con el cliente', fecha: '2026-07-27', proyectoId } },
      { op: 'actividad.eliminar', args: { tipo: 'macro', id: d.macros[0].id } },
      { op: 'nota.registrar', args: { proyectoId: 'nada', texto: 'x' } },
    ] };
  };
  const r = await anotarConProveedor(d, { texto: 'Reunión de estatus el lunes', tipo: 'reunion' }, { proveedor, ctx });
  const ia = r.propuestas.filter((p) => p.deIA);
  assert.deepEqual(ia.map((p) => p.op), ['evento.crear']);
  assert.equal(ia[0].marcada, false);
  assert.ok(r.descartadas.some((x) => x.deIA));
  const caida = await anotarConProveedor(d, { texto: 'x y z w' }, { proveedor: async () => { throw new Error('sin red'); }, ctx });
  assert.equal(caida.proveedor.ok, false);
});

test('sin la nota, lo acordado se aplica igual, sin origen', () => {
  const d = datos();
  const r = anotar(d, { texto: 'Encuesta de satisfacción ciudadana:\n- Renzo envía la base limpia el viernes.', tipo: 'reporte' }, ctx);
  const sinNota = operacionesMarcadas(r.propuestas, r.propuestas.filter((p) => p.op !== 'nota.registrar').map((p) => p.id));
  assert.ok(sinNota.some((o) => o.op === 'micro.crear' && !o.args.origen));
  const lote = aplicarLote(d, sinNota, ctx);
  assert.equal(lote.ok, true, JSON.stringify(lote.errores));
});
