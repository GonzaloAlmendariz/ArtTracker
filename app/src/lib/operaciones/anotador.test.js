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
Hola Andrés,
- Se acordó con el cliente que el trabajo de campo termina el 21 de agosto.
- Bruno envía la base limpia el viernes.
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
  const r = anotar(d, { texto: 'Encuesta de satisfacción ciudadana:\n- Bruno envía la base limpia el viernes.', tipo: 'reporte' }, ctx);
  const sinNota = operacionesMarcadas(r.propuestas, r.propuestas.filter((p) => p.op !== 'nota.registrar').map((p) => p.id));
  assert.ok(sinNota.some((o) => o.op === 'micro.crear' && !o.args.origen));
  const lote = aplicarLote(d, sinNota, ctx);
  assert.equal(lote.ok, true, JSON.stringify(lote.errores));
});

test('avance de campo por cuotas: señales con segmento, meta y porcentaje', async () => {
  const { avanceDeCampo } = await import('./anotador.js');
  assert.deepEqual(avanceDeCampo('Lima Sur: 320 de 400 encuestas'), { segmento: 'Lima Sur', hechas: 320, meta: 400, porcentaje: 80 });
  assert.deepEqual(avanceDeCampo('En Arequipa llevamos 1.200/1.500 casos'), { segmento: 'Arequipa', hechas: 1200, meta: 1500, porcentaje: 80 });
  assert.deepEqual(avanceDeCampo('NSE C vamos 85% de la cuota'), { segmento: 'NSE C', porcentaje: 85 });
  assert.deepEqual(avanceDeCampo('Cuota de mujeres cubierta'), { segmento: 'mujeres', porcentaje: 100, cubierta: true });
  assert.equal(avanceDeCampo('Se envió el informe final al cliente'), null);
  const d = datos();
  const p = d.proyectos[0];
  const r = anotar(d, { texto: `${p.nombre}:\n- Lima Sur: 320 de 400 encuestas.\n- Lima Norte: 410 de 400 encuestas.`, tipo: 'reporte' }, ctx);
  const avances = r.senales.filter((s) => s.tipo === 'avance_campo');
  assert.deepEqual(avances.map((s) => [s.segmento, s.porcentaje]), [['Lima Sur', 80], ['Lima Norte', 103]]);
  assert.ok(avances.every((s) => s.proyectoId === p.id));
});

test('rondas: arranca → en curso; termina → hecha (sin marcar)', () => {
  const d0 = datos();
  const p = d0.proyectos[0];
  const fase = p.etapas.at(-1);
  const creada = aplicarLote(d0, [{ op: 'macro.crear', args: { proyectoId: p.id, nombre: 'Ronda 2 de seguimiento', inicio: fase.inicio, fin: fase.fin } }], ctx);
  assert.equal(creada.ok, true, JSON.stringify(creada.errores));
  const d = creada.datos;
  const arranca = anotar(d, { texto: `${p.nombre}:\n- Arrancó la ronda 2 con el equipo completo.`, tipo: 'reporte' }, ctx);
  const enCurso = arranca.propuestas.find((x) => x.op === 'actividad.cambiar_estado');
  assert.equal(enCurso.args.estado, 'en_curso');
  const termina = anotar(d, { texto: `${p.nombre}:\n- Terminó la ronda 2 sin rechazos.`, tipo: 'reporte' }, ctx);
  const hecha = termina.propuestas.find((x) => x.op === 'actividad.marcar_hecha');
  assert.equal(hecha.confianza, 'media');
  assert.equal(hecha.marcada, false);
  const sinMacro = anotar(d, { texto: `${p.nombre}:\n- Terminó la ronda 5 en todas las zonas.`, tipo: 'reporte' }, ctx);
  assert.ok(sinMacro.senales.some((s) => s.tipo === 'ronda' && s.numero === 5 && s.cierre));
});

test('cierre de campo y rondas solo con verbos en pasado, no con fechas futuras', () => {
  const d = datos();
  const p = d.proyectos[0];
  const ops = (texto) => anotar(d, { texto: `${p.nombre}:\n- ${texto}`, tipo: 'reporte' }, ctx).propuestas.map((x) => x.op);
  // Una fecha de término futura es una renegociación, no un cierre.
  const futura = anotar(d, { texto: `${p.nombre}:\n- Se acordó que el trabajo de campo termina el 21 de agosto.`, tipo: 'reporte' }, ctx);
  assert.ok(!futura.propuestas.some((x) => x.op === 'actividad.marcar_hecha'));
  assert.ok(futura.propuestas.some((x) => x.op === 'actividad.mover'));
  for (const texto of ['El campo terminará el viernes.', 'El campo cierra la próxima semana.', 'Termina el campo el 30 de julio.']) {
    assert.ok(!ops(texto).includes('actividad.marcar_hecha'), texto);
  }
  for (const texto of ['Ya terminamos el campo en todas las zonas.', 'Se cerró el campo ayer.', 'El trabajo de campo terminó sin rechazos.', 'Hemos concluido el campo.']) {
    assert.ok(ops(texto).includes('actividad.marcar_hecha'), texto);
  }
});

test('rondas: "termina la ronda 2 el viernes" no la cierra', () => {
  const d0 = datos();
  const p = d0.proyectos[0];
  const fase = p.etapas.at(-1);
  const d = aplicarLote(d0, [{ op: 'macro.crear', args: { proyectoId: p.id, nombre: 'Ronda 2 de seguimiento', inicio: fase.inicio, fin: fase.fin } }], ctx).datos;
  const ops = (texto) => anotar(d, { texto: `${p.nombre}:\n- ${texto}`, tipo: 'reporte' }, ctx).propuestas.map((x) => x.op);
  assert.ok(!ops('La ronda 2 termina el viernes.').includes('actividad.marcar_hecha'));
  assert.ok(!ops('Arranca la ronda 2 el lunes.').includes('actividad.cambiar_estado'));
  assert.ok(ops('La ronda 2 ya se cerró.').includes('actividad.marcar_hecha'));
  assert.ok(ops('Empezamos la ronda 2.').includes('actividad.cambiar_estado'));
});

test('correo: "el lunes" se lee desde la fecha de envío de la cabecera', () => {
  const texto = 'De: Ana\nEnviado el: miércoles, 16 de diciembre de 2026 10:15\nAsunto: Avance\n\nEnviamos el informe el lunes.';
  assert.equal(limpiarCorreo(texto, '2026-12-18').enviado, '2026-12-16');
  const r = anotar({ proyectos: [] }, { texto, tipo: 'correo' }, { hoy: '2026-12-18', ahora: '2026-12-18T12:00:00.000Z' });
  assert.equal(r.fecha, '2026-12-16');
  assert.equal(r.desdeEnvio, true);
  // Sin cabecera de fecha, se lee desde hoy.
  const sin = anotar({ proyectos: [] }, { texto: 'Enviamos el informe el lunes.', tipo: 'correo' }, { hoy: '2026-12-18', ahora: '2026-12-18T12:00:00.000Z' });
  assert.equal(sin.fecha, '2026-12-18');
});

test('correo: un año escrito en la cabecera se respeta (un correo viejo no pasa por reciente)', () => {
  const viejo = 'De: Ana\nFecha: 17 de diciembre 2025\nAsunto: Avance\n\nEnviamos el informe el lunes.';
  assert.equal(limpiarCorreo(viejo, '2026-12-18').enviado, '2025-12-17');
  const r = anotar({ proyectos: [] }, { texto: viejo, tipo: 'correo' }, { hoy: '2026-12-18', ahora: '2026-12-18T12:00:00.000Z' });
  assert.equal(r.fecha, '2026-12-18');
  assert.equal(r.desdeEnvio, undefined);
});

test('un correo que empieza con "Gracias" o "Saludos" no queda vacío, y el correo citado no pone su fecha', () => {
  assert.equal(limpiarCorreo('Gracias.\nConfirmamos la fecha.\n\nSaludos\nAna').cuerpo, 'Confirmamos la fecha.');
  const conFecha = limpiarCorreo('Enviado el: 3 de enero de 2027\nPara: B\n\nReunión de cierre\nFecha: 15 de enero', '2027-01-10');
  assert.deepEqual(conFecha, { asunto: null, cuerpo: 'Reunión de cierre\nFecha: 15 de enero', enviado: '2027-01-03' });
  const respuesta = limpiarCorreo('Sí, aprobado.\n\nDe: Ana\nEnviado: lunes, 3 de enero de 2027\nPara: B\nAsunto: Informe\n\nPor favor revisar.', '2027-01-10');
  assert.deepEqual(respuesta, { asunto: 'Informe', cuerpo: 'Sí, aprobado.' });
});
