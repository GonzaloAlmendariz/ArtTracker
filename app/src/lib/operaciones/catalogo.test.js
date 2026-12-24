import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDataset } from '../demo-dataset.js';
import { aplicar, aplicarLote, CATALOGO, listarOperaciones, previsualizar, previsualizarLote } from './index.js';
import { validarEsquema } from './esquema.js';
import { diaEnZona } from './reloj.js';

const HOY = '2026-07-22';
const ctx = { canal: 'api', autor: 'clave-prueba', hoy: HOY, ahora: '2026-07-22T15:00:00.000Z' };
const datos = () => demoDataset({ hoy: HOY });
const macroHoja = (d) => d.macros.find((m) => !m.evento && !d.micros.some((mi) => mi.macroId === m.id) && m.estado !== 'hecha');

test('cada operación tiene esquema válido, título y descripción', () => {
  for (const def of Object.values(CATALOGO)) {
    assert.equal(def.esquema.type, 'object', def.nombre);
    assert.equal(def.esquema.additionalProperties, false, def.nombre);
    assert.ok(def.titulo && def.descripcion, def.nombre);
    assert.match(def.nombre, /^[a-z]+\.[a-z_]+$/);
  }
});

test('el catálogo público excluye lo destructivo', () => {
  const publicas = listarOperaciones().map((o) => o.nombre);
  assert.ok(publicas.includes('nota.registrar'));
  assert.ok(publicas.length >= 20);
  for (const nombre of publicas) assert.ok(!/eliminar|borrar|del/.test(nombre), nombre);
  assert.ok(listarOperaciones({ soloPublicas: false }).some((o) => o.nombre === 'actividad.eliminar'));
});

test('un agente no puede pedir una operación destructiva; la interfaz sí', () => {
  const d = datos();
  const m = macroHoja(d);
  const r = previsualizar(d, { op: 'actividad.eliminar', args: { tipo: 'macro', id: m.id } }, ctx);
  assert.equal(r.ok, false);
  assert.equal(r.codigo, 'no_permitida');
  const ui = aplicar(d, { op: 'actividad.eliminar', args: { tipo: 'macro', id: m.id } }, { ...ctx, canal: 'interfaz' });
  assert.equal(ui.ok, true);
  assert.ok(!ui.datos.macros.some((x) => x.id === m.id));
});

test('actividad.anotar: un agente escribe y quita las instrucciones', () => {
  const d = datos();
  const m = macroHoja(d);
  const r = aplicar(d, { op: 'actividad.anotar', args: { tipo: 'macro', id: m.id, nota: 'Formato: Excel.\nSe entrega en la carpeta del proyecto.' } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  assert.match(r.datos.macros.find((x) => x.id === m.id).nota, /Excel/);
  assert.equal(previsualizar(r.datos, { op: 'actividad.anotar', args: { tipo: 'macro', id: m.id, nota: 'Formato: Excel.\nSe entrega en la carpeta del proyecto.' } }, ctx).codigo, 'sin_efecto');
  const sin = aplicar(r.datos, { op: 'actividad.anotar', args: { tipo: 'macro', id: m.id, nota: '' } }, ctx);
  assert.equal(sin.ok, true, JSON.stringify(sin.errores));
  assert.ok(!sin.datos.macros.find((x) => x.id === m.id).nota);
});

test('actividad.asignar: un agente cambia quién hace una micro', () => {
  const d = datos();
  const mi = d.micros.find((x) => x.estado !== 'hecha');
  const otra = d.responsables.find((r) => r.estado !== 'retirado' && !(mi.responsableIds ?? []).includes(r.id));
  const r = aplicar(d, { op: 'actividad.asignar', args: { tipo: 'micro', id: mi.id, responsableIds: [otra.id] } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  const nueva = r.datos.micros.find((x) => x.id === mi.id);
  assert.deepEqual(nueva.responsableIds, [otra.id]);
  assert.equal(nueva.fecha, mi.fecha);
  assert.equal(previsualizar(r.datos, { op: 'actividad.asignar', args: { tipo: 'micro', id: mi.id, responsableIds: [otra.id] } }, ctx).codigo, 'sin_efecto');
  assert.equal(previsualizar(d, { op: 'actividad.asignar', args: { tipo: 'micro', id: mi.id, responsableIds: ['nadie'] } }, ctx).codigo, 'no_encontrado');
});

test('proyecto.ajustar: un agente cambia la fecha de cierre y la etapa, nada más', () => {
  const d = datos();
  const p = d.proyectos.find((x) => x.estado !== 'finalizado' && x.deadline);
  const r = aplicar(d, { op: 'proyecto.ajustar', args: { proyectoId: p.id, deadline: '2027-02-12', etapaEstudio: 'procesamiento' } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  const nuevo = r.datos.proyectos.find((x) => x.id === p.id);
  assert.equal(nuevo.deadline, '2027-02-12');
  assert.equal(nuevo.etapaEstudio, 'procesamiento');
  assert.equal(nuevo.nombre, p.nombre);
  assert.equal(previsualizar(r.datos, { op: 'proyecto.ajustar', args: { proyectoId: p.id, deadline: '2027-02-12' } }, ctx).codigo, 'sin_efecto');
  assert.equal(previsualizar(d, { op: 'proyecto.ajustar', args: { proyectoId: p.id } }, ctx).codigo, 'invalida');
});

test('evento.anotar: un agente reescribe el detalle de un evento', () => {
  const d = datos();
  const creado = aplicar(d, { op: 'evento.crear', args: { titulo: 'Revisión', fecha: HOY, descripcion: 'Antes' } }, ctx);
  assert.equal(creado.ok, true, JSON.stringify(creado.errores));
  const r = aplicar(creado.datos, { op: 'evento.anotar', args: { id: creado.id, descripcion: 'Después' } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  assert.equal(r.datos.eventos.find((e) => e.id === creado.id).descripcion, 'Después');
  assert.equal(previsualizar(r.datos, { op: 'evento.anotar', args: { id: creado.id, descripcion: 'Después' } }, ctx).codigo, 'sin_efecto');
});

test('actividad.renombrar: un agente cambia el nombre de una micro', () => {
  const d = datos();
  const mi = d.micros.find((x) => x.estado !== 'hecha');
  const r = aplicar(d, { op: 'actividad.renombrar', args: { tipo: 'micro', id: mi.id, nombre: '  Entrega final de las tablas ' } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  const nueva = r.datos.micros.find((x) => x.id === mi.id);
  assert.equal(nueva.nombre, 'Entrega final de las tablas');
  assert.equal(nueva.fecha, mi.fecha);
  assert.equal(previsualizar(r.datos, { op: 'actividad.renombrar', args: { tipo: 'micro', id: mi.id, nombre: 'Entrega final de las tablas' } }, ctx).codigo, 'sin_efecto');
});

test('macro.retirar: un agente quita una macro vacía confirmando su nombre', () => {
  const d = datos();
  const p = d.proyectos.find((x) => d.macros.some((m) => m.proyectoId === x.id) && x.estado !== 'finalizado') ?? d.proyectos[0];
  const creada = aplicar(d, { op: 'macro.crear', args: { proyectoId: p.id, nombre: 'Sobra', inicio: HOY, fin: HOY } }, ctx);
  assert.equal(creada.ok, true, JSON.stringify(creada.errores));
  const id = creada.id;
  const mal = previsualizar(creada.datos, { op: 'macro.retirar', args: { id, nombre: 'Otra' } }, ctx);
  assert.equal(mal.codigo, 'conflicto');
  const r = aplicar(creada.datos, { op: 'macro.retirar', args: { id, nombre: 'Sobra' } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  assert.ok(!r.datos.macros.some((m) => m.id === id));
  assert.equal(r.datos.macros.length, d.macros.length);
  assert.match(r.detalle[0], /Tenía: del /);
});

test('macro.retirar no quita macros con micros, entregables o avance', () => {
  const d = datos();
  const conMicros = d.macros.find((m) => d.micros.some((mi) => mi.macroId === m.id));
  assert.equal(previsualizar(d, { op: 'macro.retirar', args: { id: conMicros.id, nombre: conMicros.nombre } }, ctx).codigo, 'conflicto');
  const hecha = { ...macroHoja(d), estado: 'hecha' };
  const d2 = { ...d, macros: d.macros.map((m) => (m.id === hecha.id ? hecha : m)) };
  assert.equal(previsualizar(d2, { op: 'macro.retirar', args: { id: hecha.id, nombre: hecha.nombre } }, ctx).codigo, 'conflicto');
  const conPaso = { ...macroHoja(d), estado: 'pendiente', pasos: [{ id: 'pa-1', texto: 'Hecho', hecho: true }] };
  const d3 = { ...d, macros: d.macros.map((m) => (m.id === conPaso.id ? conPaso : m)) };
  assert.equal(previsualizar(d3, { op: 'macro.retirar', args: { id: conPaso.id, nombre: conPaso.nombre } }, ctx).codigo, 'conflicto');
  const conEntregable = d.macros.find((m) => d.proyectos.some((p) => (p.entregables ?? []).some((e) => e.macroId === m.id)) && !d.micros.some((mi) => mi.macroId === m.id));
  if (conEntregable) assert.equal(previsualizar(d, { op: 'macro.retirar', args: { id: conEntregable.id, nombre: conEntregable.nombre } }, ctx).codigo, 'conflicto');
});

test('macro.retirar con conMicros se lleva micros y entregables si nada empezó', () => {
  const d = datos();
  const p = d.proyectos.find((x) => d.macros.some((m) => m.proyectoId === x.id) && x.estado !== 'finalizado') ?? d.proyectos[0];
  let r = aplicar(d, { op: 'macro.crear', args: { proyectoId: p.id, nombre: 'Mudanza', inicio: HOY, fin: '2026-07-24' } }, ctx);
  const macroId = r.id;
  r = aplicar(r.datos, { op: 'micro.crear', args: { macroId, nombre: 'Borrador', fecha: HOY, dias: 1 } }, ctx);
  const microId = r.id;
  r = aplicar(r.datos, { op: 'entregable.crear', args: { proyectoId: p.id, nombre: 'Informe', microId } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  const base = r.datos;
  assert.equal(previsualizar(base, { op: 'macro.retirar', args: { id: macroId, nombre: 'Mudanza' } }, ctx).codigo, 'conflicto');
  const fuera = aplicar(base, { op: 'macro.retirar', args: { id: macroId, nombre: 'Mudanza', conMicros: true } }, ctx);
  assert.equal(fuera.ok, true, JSON.stringify(fuera.errores));
  assert.ok(!fuera.datos.macros.some((m) => m.id === macroId));
  assert.ok(!fuera.datos.micros.some((m) => m.id === microId));
  assert.ok(!fuera.datos.proyectos.find((x) => x.id === p.id).entregables.some((e) => e.microId === microId || e.nombre === 'Informe'));
  const conPaso = { ...base, micros: base.micros.map((m) => (m.id === microId ? { ...m, pasos: [{ id: 'pa', texto: 'x', hecho: true }] } : m)) };
  assert.equal(previsualizar(conPaso, { op: 'macro.retirar', args: { id: macroId, nombre: 'Mudanza', conMicros: true } }, ctx).codigo, 'conflicto');
});

test('valida la entrada con mensajes claros', () => {
  const r = previsualizar(datos(), { op: 'macro.crear', args: { proyectoId: 'x', nombre: '', inicio: '2026-02-30', extra: 1 } }, ctx);
  assert.equal(r.codigo, 'invalida');
  assert.ok(r.errores.some((e) => e.startsWith('fin: es obligatorio')));
  assert.ok(r.errores.some((e) => e.startsWith('inicio: fecha no válida')));
  assert.ok(r.errores.some((e) => e.startsWith('nombre: no puede estar vacío')));
  assert.ok(r.errores.some((e) => e.startsWith('extra: campo no permitido')));
  assert.equal(previsualizar(datos(), { op: 'no.existe' }, ctx).codigo, 'desconocida');
  assert.equal(previsualizar(datos(), { op: 'nota.registrar', args: { proyectoId: 'nada', texto: 'x' } }, ctx).codigo, 'no_encontrado');
});

test('nota.registrar: vista previa sin cambiar datos y aplicar con registro', () => {
  const d = datos();
  const p = d.proyectos[0];
  const pedido = { op: 'nota.registrar', args: { proyectoId: p.id, texto: 'El cliente confirmó la muestra', tipo: 'decision' }, motivo: 'correo del 21 jul' };
  const vista = previsualizar(d, pedido, ctx);
  assert.equal(vista.ok, true);
  assert.deepEqual(vista.lineas, ['Crea nota "El cliente confirmó la muestra"']);
  assert.equal(vista.datos, undefined);
  const r = aplicar(d, pedido, ctx);
  assert.equal(r.ok, true);
  const nota = r.datos.bitacora.find((n) => n.id === r.id);
  assert.equal(nota.fecha, HOY);
  assert.equal(nota.tipo, 'decision');
  assert.ok(d.ajustes.miResponsableId, 'la demo tiene "Mi perfil"');
  assert.equal(nota.autorId, null, 'por la API, "Mi perfil" no firma: sin autorId la nota queda sin autor');
  assert.deepEqual(r.registro, {
    op: 'nota.registrar', args: pedido.args, motivo: 'correo del 21 jul', autor: 'clave-prueba', canal: 'api', en: ctx.ahora,
    resumen: r.resumen, objetivo: { tipo: 'bitacora', id: r.id },
  });
  assert.equal(d.bitacora.length + 1, r.datos.bitacora.length, 'no muta la entrada');
});

test('actividad.mover: fecha renegociada mueve el entregable y deja el motivo', () => {
  const d = datos();
  const m = d.macros.find((x) => d.proyectos.some((p) => (p.entregables ?? []).some((e) => e.macroId === x.id)) && !d.micros.some((mi) => mi.macroId === x.id));
  const r = aplicar(d, { op: 'actividad.mover', args: { tipo: 'macro', id: m.id, fin: '2026-08-28', motivo: 'Acordado por correo' } }, ctx);
  assert.equal(r.ok, true);
  assert.ok(r.cambios.macros.modificados[0].campos.some((c) => c.campo === 'fin' && c.despues === '2026-08-28'));
  assert.ok(r.cambios.entregables.modificados.length >= 1);
  const movida = r.datos.macros.find((x) => x.id === m.id);
  assert.equal(movida.historial.at(-1).motivo, 'Acordado por correo');
});

test('una operación que las reglas rechazan responde sin_efecto', () => {
  const d = datos();
  const conMicros = d.macros.find((m) => d.micros.some((mi) => mi.macroId === m.id));
  const r = previsualizar(d, { op: 'entregable.crear', args: { proyectoId: conMicros.proyectoId, nombre: 'X', macroId: conMicros.id } }, ctx);
  assert.equal(r.codigo, 'sin_efecto');
});

test('esperas: registrar y cerrar', () => {
  const d = datos();
  const m = macroHoja(d);
  const r1 = aplicar(d, { op: 'espera.registrar', args: { tipo: 'macro', id: m.id, de: 'Cliente', que: 'Aprobación del cuestionario', hasta: '2026-07-25' } }, ctx);
  assert.equal(r1.ok, true);
  assert.deepEqual(r1.datos.macros.find((x) => x.id === m.id).espera, { de: 'Cliente', que: 'Aprobación del cuestionario', desde: HOY, hasta: '2026-07-25' });
  const r2 = aplicar(r1.datos, { op: 'espera.cerrar', args: { tipo: 'macro', id: m.id } }, ctx);
  assert.equal(r2.datos.macros.find((x) => x.id === m.id).espera.llegoEn, HOY);
  assert.equal(aplicar(r2.datos, { op: 'espera.cerrar', args: { tipo: 'macro', id: m.id } }, ctx).codigo, 'conflicto');
});

test('crear macro y micro devuelve el id creado', () => {
  const d = datos();
  const p = d.proyectos[0];
  const fase = p.etapas[0];
  const r = aplicar(d, { op: 'macro.crear', args: { proyectoId: p.id, nombre: 'Reunión con el cliente', inicio: fase.inicio, fin: fase.inicio } }, ctx);
  assert.equal(r.ok, true);
  assert.equal(r.creados[0].coleccion, 'macros');
  const macro = r.datos.macros.find((m) => m.id === r.id);
  assert.equal(macro.etapaId, fase.id);
  const r2 = aplicar(r.datos, { op: 'micro.crear', args: { macroId: r.id, nombre: 'Preparar agenda', fecha: fase.inicio } }, ctx);
  assert.equal(r2.ok, true);
  assert.equal(r2.datos.micros.find((m) => m.id === r2.id).dias, 1);
});

test('ciclo de revisión de un entregable', () => {
  const d = datos();
  const p = d.proyectos.find((x) => (x.entregables ?? []).some((e) => e.estado === 'pendiente'));
  const e = p.entregables.find((x) => x.estado === 'pendiente');
  const lote = aplicarLote(d, [
    { op: 'entregable.recibir', args: { proyectoId: p.id, entregableId: e.id } },
    { op: 'entregable.devolver', args: { proyectoId: p.id, entregableId: e.id, observaciones: ['Falta la ficha técnica', 'Revisar pesos'] } },
    { op: 'entregable.recibir', args: { proyectoId: p.id, entregableId: e.id } },
    { op: 'entregable.visto_bueno', args: { proyectoId: p.id, entregableId: e.id } },
  ], ctx);
  assert.equal(lote.ok, true, JSON.stringify(lote.errores));
  const final = lote.datos.proyectos.find((x) => x.id === p.id).entregables.find((x) => x.id === e.id);
  assert.equal(final.estado, 'aprobado');
  assert.equal(final.rondas.length, 2);
  assert.equal(lote.registros.length, 4);
});

test('un lote es todo o nada y dice cuál falló', () => {
  const d = datos();
  const r = aplicarLote(d, [
    { op: 'nota.registrar', args: { proyectoId: d.proyectos[0].id, texto: 'uno' } },
    { op: 'nota.registrar', args: { proyectoId: 'nada', texto: 'dos' } },
  ], ctx);
  assert.equal(r.ok, false);
  assert.equal(r.indice, 1);
  const vista = previsualizarLote(d, [
    { op: 'nota.registrar', args: { proyectoId: d.proyectos[0].id, texto: 'uno' } },
    { op: 'evento.crear', args: { titulo: 'Estatus', fecha: '2026-07-27', horaInicio: '09:15', horaFin: '10:00' } },
  ], ctx);
  assert.equal(vista.ok, true);
  assert.equal(vista.lineas.length, 2);
});

test('ninguna operación pública toca colecciones privadas sobre la demo', () => {
  const d = datos();
  const p = d.proyectos[0];
  const m = macroHoja(d);
  const ev = d.eventos.find((e) => e.origenComite?.tipo !== 'cartera');
  const pedidos = [
    { op: 'reunion.registrar', args: { titulo: 'Con el cliente', notas: [{ proyectoId: p.id, texto: '- Se acordó la muestra' }] } },
    { op: 'insumo.registrar', args: { proyectoId: p.id, nombre: 'Base de datos', de: 'Cliente', esperadoPara: '2026-07-30' } },
    { op: 'actividad.cambiar_estado', args: { tipo: 'macro', id: m.id, estado: 'en_curso' } },
    { op: 'actividad.marcar_hecha', args: { tipo: 'macro', id: m.id, ejecutor: 'cliente' } },
    { op: 'evento.crear', args: { titulo: 'Estatus', fecha: '2026-07-27' } },
    ...(ev ? [{ op: 'evento.reprogramar', args: { id: ev.id, fecha: '2026-07-29' } }] : []),
  ];
  for (const pedido of pedidos) {
    const r = previsualizar(d, pedido, ctx);
    assert.equal(r.ok, true, `${pedido.op}: ${JSON.stringify(r.errores)}`);
    for (const coleccion of Object.keys(r.cambios)) {
      assert.ok(['macros', 'micros', 'bitacora', 'eventos', 'entregables', 'insumos'].includes(coleccion), `${pedido.op} toca ${coleccion}`);
    }
  }
});

test('validador: tipos, enum y anidados', () => {
  const esquema = { type: 'object', additionalProperties: false, required: ['a'], properties: { a: { type: 'array', minItems: 1, items: { type: 'object', required: ['x'], properties: { x: { type: 'integer', enum: [1, 2] } } } } } };
  assert.deepEqual(validarEsquema(esquema, { a: [{ x: 1 }] }), []);
  assert.deepEqual(validarEsquema(esquema, { a: [{ x: 3 }] }), ['a[0].x: debe ser uno de 1, 2']);
  assert.deepEqual(validarEsquema(esquema, { a: [{}] }), ['a[0].x: es obligatorio']);
  assert.deepEqual(validarEsquema(esquema, 'x'), ['entrada: se esperaba object']);
});

test('reloj: el día de Lima, no el del servidor', () => {
  assert.equal(diaEnZona(new Date('2026-07-23T03:30:00Z')), '2026-07-22');
  assert.equal(diaEnZona(new Date('2026-07-23T05:30:00Z')), '2026-07-23');
});

test('cartera mínima sin "Mi perfil": la nota se registra sin autor', async () => {
  const { migrarDatos } = await import('../domain.js');
  const d = migrarDatos({ version: 8, responsables: [], proyectos: [{ id: 'p1', nombre: 'Prueba' }], macros: [], micros: [], bitacora: [] });
  const r = aplicar(d, { op: 'nota.registrar', args: { proyectoId: 'p1', texto: 'hola' } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  assert.equal(r.datos.bitacora.at(-1).autorId, null);
});

test('un proyecto cerrado responde conflicto con mensaje claro', () => {
  const d = datos();
  const cerrado = { ...d, proyectos: d.proyectos.map((p, i) => (i === 0 ? { ...p, estado: 'finalizado' } : p)) };
  const r = previsualizar(cerrado, { op: 'nota.registrar', args: { proyectoId: d.proyectos[0].id, texto: 'x' } }, ctx);
  assert.equal(r.codigo, 'conflicto');
  assert.match(r.errores[0], /está cerrado/);
});

test('autoría: "Mi perfil" firma solo en la app local; en el servidor firma la persona del contexto', () => {
  const d = datos();
  const p = d.proyectos[0];
  const perfil = d.ajustes.miResponsableId;
  const otra = d.responsables.find((r) => r.estado !== 'retirado' && r.id !== perfil).id;
  const pedido = { op: 'nota.registrar', args: { proyectoId: p.id, texto: 'Quién firma' } };
  const autorDe = (c) => {
    const r = aplicar(d, pedido, { ...ctx, ...c });
    assert.equal(r.ok, true, JSON.stringify(r));
    return r.datos.bitacora.find((n) => n.id === r.id).autorId;
  };
  assert.equal(autorDe({ canal: 'interfaz' }), perfil, 'la app local usa "Mi perfil"');
  assert.equal(autorDe({ canal: 'anotador' }), perfil, '"Pegar y anotar" en la app también');
  assert.equal(autorDe({ canal: 'interfaz', autorId: otra }), otra, 'la persona del contexto gana a "Mi perfil"');
  for (const canal of ['sesion', 'api', 'mcp', 'otro']) {
    assert.equal(autorDe({ canal }), null, `${canal}: sin autorId no hay autor`);
    assert.equal(autorDe({ canal, autorId: otra }), otra, `${canal}: firma la persona de la sesión`);
  }
  const retirada = { ...d, responsables: d.responsables.map((r) => (r.id === otra ? { ...r, estado: 'retirado' } : r)) };
  const r = aplicar(retirada, pedido, { ...ctx, canal: 'sesion', autorId: otra });
  assert.equal(r.datos.bitacora.find((n) => n.id === r.id).autorId, null, 'una persona retirada no firma');
  // Desde la sesión web, el argumento autorId no puede firmar a nombre de otra persona.
  const tercera = d.responsables.find((x) => x.estado !== 'retirado' && x.id !== perfil && x.id !== otra)?.id ?? perfil;
  const suplantar = { op: 'nota.registrar', args: { proyectoId: p.id, texto: 'Quién firma', autorId: tercera } };
  const s = aplicar(d, suplantar, { ...ctx, canal: 'sesion', autorId: otra });
  assert.equal(s.datos.bitacora.find((n) => n.id === s.id).autorId, otra, 'sesión: firma la sesión, no el argumento');
  const a = aplicar(d, suplantar, { ...ctx, canal: 'api' });
  assert.equal(a.datos.bitacora.find((n) => n.id === a.id).autorId, tercera, 'api: el argumento sigue valiendo');
});

test('reunion.registrar por la sesión web firma con la persona, nunca con "Mi perfil"', () => {
  const d = datos();
  const perfil = d.ajustes.miResponsableId;
  const otra = d.responsables.find((r) => r.estado !== 'retirado' && r.id !== perfil).id;
  const pedido = { op: 'reunion.registrar', args: { notas: [{ proyectoId: d.proyectos[0].id, texto: 'Acuerdo de la reunión' }] } };
  const sinPersona = aplicar(d, pedido, { ...ctx, canal: 'sesion' });
  assert.equal(sinPersona.datos.bitacora.find((n) => n.id === sinPersona.id).autorId, null);
  const conPersona = aplicar(d, pedido, { ...ctx, canal: 'sesion', autorId: otra });
  assert.equal(conPersona.datos.bitacora.find((n) => n.id === conPersona.id).autorId, otra);
  assert.equal(conPersona.registro.autorId, otra);
});

test('entregable.renombrar: un agente cambia el nombre sin tocar la fecha', () => {
  const d = datos();
  const p = d.proyectos.find((x) => (x.entregables ?? []).length);
  const e = p.entregables[0];
  const r = aplicar(d, { op: 'entregable.renombrar', args: { proyectoId: p.id, entregableId: e.id, nombre: ' Tablas de frecuencias y cruces ' } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  const nuevo = r.datos.proyectos.find((x) => x.id === p.id).entregables.find((x) => x.id === e.id);
  assert.equal(nuevo.nombre, 'Tablas de frecuencias y cruces');
  assert.equal(nuevo.fecha, e.fecha);
  assert.equal(previsualizar(r.datos, { op: 'entregable.renombrar', args: { proyectoId: p.id, entregableId: e.id, nombre: 'Tablas de frecuencias y cruces' } }, ctx).codigo, 'sin_efecto');
});

test('fases: crear, corregir, pasar una macro y quitar la fase vacía', () => {
  const d = datos();
  const p = d.proyectos.find((x) => (x.etapas ?? []).length && d.macros.some((m) => m.proyectoId === x.id && m.etapaId));
  const creada = aplicar(d, { op: 'fase.definir', args: { proyectoId: p.id, nombre: 'Antes de todo', inicio: '2020-01-01', fin: '2020-01-05' } }, ctx);
  assert.equal(creada.ok, true);
  const fases = creada.datos.proyectos.find((x) => x.id === p.id).etapas;
  // Queda primera porque es la que empieza antes.
  assert.equal(fases[0].nombre, 'Antes de todo');
  const nueva = fases[0];
  const corregida = aplicar(creada.datos, { op: 'fase.definir', args: { proyectoId: p.id, faseId: nueva.id, nombre: 'Preparación', inicio: '2020-01-01', fin: '2020-01-09' } }, ctx);
  assert.equal(corregida.datos.proyectos.find((x) => x.id === p.id).etapas.find((e) => e.id === nueva.id).nombre, 'Preparación');
  const macro = corregida.datos.macros.find((m) => m.proyectoId === p.id && m.etapaId);
  const movida = aplicar(corregida.datos, { op: 'macro.cambiar_fase', args: { id: macro.id, etapaId: nueva.id } }, ctx);
  assert.equal(movida.datos.macros.find((m) => m.id === macro.id).etapaId, nueva.id);
  // Con una macro adentro no se quita; de vuelta en su fase, sí.
  assert.equal(previsualizar(movida.datos, { op: 'fase.quitar', args: { proyectoId: p.id, faseId: nueva.id, nombre: 'Preparación' } }, ctx).codigo, 'conflicto');
  const devuelta = aplicar(movida.datos, { op: 'macro.cambiar_fase', args: { id: macro.id, etapaId: macro.etapaId } }, ctx);
  assert.equal(previsualizar(devuelta.datos, { op: 'fase.quitar', args: { proyectoId: p.id, faseId: nueva.id, nombre: 'Otra' } }, ctx).codigo, 'conflicto');
  const quitada = aplicar(devuelta.datos, { op: 'fase.quitar', args: { proyectoId: p.id, faseId: nueva.id, nombre: 'Preparación' } }, ctx);
  assert.ok(!quitada.datos.proyectos.find((x) => x.id === p.id).etapas.some((e) => e.id === nueva.id));
});

test('actividad.depender: fin a inicio, sin ciclos y se puede quitar', () => {
  const d = datos();
  const p = d.proyectos.find((x) => d.macros.filter((m) => m.proyectoId === x.id).length >= 2);
  const [antes, despues] = d.macros.filter((m) => m.proyectoId === p.id).sort((a, b) => a.fin.localeCompare(b.fin));
  const base = { ...d, macros: d.macros.map((m) => (m.id === despues.id ? { ...m, inicio: antes.fin, fin: m.fin < antes.fin ? antes.fin : m.fin, predecesoraClave: null } : m.id === antes.id ? { ...m, predecesoraClave: null } : m)) };
  const r = aplicar(base, { op: 'actividad.depender', args: { tipo: 'macro', id: despues.id, predecesoraTipo: 'macro', predecesoraId: antes.id } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  assert.equal(r.datos.macros.find((m) => m.id === despues.id).predecesoraClave, `macro:${antes.id}`);
  // Al revés: la predecesora terminaría después de que empiece la sucesora.
  assert.equal(previsualizar(r.datos, { op: 'actividad.depender', args: { tipo: 'macro', id: antes.id, predecesoraTipo: 'macro', predecesoraId: despues.id } }, ctx).codigo, 'conflicto');
  assert.equal(previsualizar(r.datos, { op: 'actividad.depender', args: { tipo: 'macro', id: despues.id, predecesoraTipo: 'macro', predecesoraId: despues.id } }, ctx).codigo, 'invalida');
  assert.equal(previsualizar(r.datos, { op: 'actividad.depender', args: { tipo: 'macro', id: despues.id, predecesoraTipo: 'macro', predecesoraId: antes.id } }, ctx).codigo, 'sin_efecto');
  const sin = aplicar(r.datos, { op: 'actividad.depender', args: { tipo: 'macro', id: despues.id } }, ctx);
  assert.equal(sin.datos.macros.find((m) => m.id === despues.id).predecesoraClave, null);
});

test('periodo.marcar se puede usar desde la API de agentes', () => {
  const r = aplicar(datos(), { op: 'periodo.marcar', args: { nombre: 'Baja carga', inicio: '2026-12-21', fin: '2027-01-10' } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r.errores));
  assert.ok(r.datos.periodos.some((p) => p.nombre === 'Baja carga' && p.inicio === '2026-12-21' && p.fin === '2027-01-10'));
});

test('quien ya no está en el equipo no impide marcar hecha su actividad', () => {
  const d = datos();
  const m = macroHoja(d);
  const [queda, sale] = d.responsables;
  const con = {
    ...d,
    responsables: d.responsables.map((r) => (r.id === sale.id ? { ...r, estado: 'retirado' } : r)),
    macros: d.macros.map((x) => (x.id === m.id ? { ...x, responsableIds: [queda.id, sale.id], entregables: [] } : x)),
    proyectos: d.proyectos.map((p) => ({ ...p, entregables: (p.entregables ?? []).filter((e) => e.macroId !== m.id) })),
  };
  const r = aplicar(con, { op: 'actividad.marcar_hecha', args: { tipo: 'macro', id: m.id } }, { ...ctx, canal: 'interfaz' });
  assert.equal(r.ok, true, r.errores?.join());
  assert.deepEqual(r.datos.macros.find((x) => x.id === m.id).realizacion.responsableIds, [queda.id]);
});
