import test from 'node:test';
import assert from 'node:assert/strict';
import { migrarDatos } from '../domain.js';
import * as mut from '../mutators.js';
import { aplicar } from './index.js';
import { progresoPasos, pasosDesdeTextos, pasosTipoDe } from '../pasos.js';
import { aprobacionFinalPendiente, entregableAprobado, llevaAprobacionFinal, quienAprueba, requisitoDeActividad } from '../aprobacion-final.js';
import { componerMotivo, leerMotivo, motivoValido, partirMotivo } from '../motivo-cambio.js';

// Cartera ficticia: un estudio con instrumento (al cliente), base interna,
// una macro de campo que espera al instrumento y una micro con pasos.
const datos = () => migrarDatos({
  version: 2,
  responsables: [{ id: 'r-1', nombre: 'Persona Uno', rol: 'analista' }, { id: 'r-2', nombre: 'Persona Dos', rol: 'analista' }],
  proyectos: [{
    id: 'p-1', nombre: 'Estudio ficticio', codigo: 'FIC', estado: 'activo', etapas: [], insumos: [],
    entregables: [
      { id: 'd-ins', nombre: 'Instrumento', fecha: '2026-12-20', estado: 'en_revision', clase: 'cliente' },
      { id: 'd-base', nombre: 'Base limpia', fecha: '2026-12-28', estado: 'pendiente' },
    ],
  }],
  macros: [
    { id: 'm-campo', proyectoId: 'p-1', nombre: 'Campo', inicio: '2026-12-21', fin: '2026-12-31', estado: 'pendiente' },
    { id: 'm-dis', proyectoId: 'p-1', nombre: 'Diseño', inicio: '2026-12-01', fin: '2026-12-20', estado: 'en_curso', importSource: { importId: 'imp-1' } },
  ],
  micros: [{ id: 'mi-1', proyectoId: 'p-1', macroId: 'm-dis', nombre: 'Base de barrido', fecha: '2026-12-10', dias: 2, estado: 'pendiente' }],
  bitacora: [], eventos: [],
});
const ctx = { canal: 'api', autorId: 'r-1', hoy: '2026-12-15', ahora: '2026-12-15T15:00:00.000Z' };
const de = (d, id) => d.proyectos[0].entregables.find((e) => e.id === id);
const macro = (d, id) => d.macros.find((m) => m.id === id);
const ida = (d) => migrarDatos(JSON.parse(JSON.stringify(d)));

test('pasos marcables: se agregan, se marcan con quién y cuándo, y sobreviven al guardar', () => {
  let d = datos();
  const r = aplicar(d, { op: 'actividad.agregar_pasos', args: { tipo: 'micro', id: 'mi-1', pasos: ['Abrir la plantilla', 'Cruzar con el marco'] } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r));
  d = ida(r.datos);
  const micro = d.micros[0];
  assert.deepEqual(micro.pasos.map((p) => [p.texto, p.hecho]), [['Abrir la plantilla', false], ['Cruzar con el marco', false]]);
  const marcar = aplicar(d, { op: 'actividad.marcar_paso', args: { tipo: 'micro', id: 'mi-1', pasoId: micro.pasos[0].id } }, ctx);
  assert.equal(marcar.ok, true, JSON.stringify(marcar));
  const marcado = marcar.datos.micros[0].pasos[0];
  assert.equal(marcado.hecho, true);
  assert.equal(marcado.hechoEn, ctx.ahora);
  assert.equal(marcado.hechoPor, 'r-1');
  assert.deepEqual(progresoPasos(marcar.datos.micros[0]), { hechos: 1, total: 2, completos: false });
  assert.equal(aplicar(marcar.datos, { op: 'actividad.marcar_paso', args: { tipo: 'micro', id: 'mi-1', pasoId: micro.pasos[0].id } }, ctx).codigo, 'conflicto');
  const desmarcar = aplicar(marcar.datos, { op: 'actividad.marcar_paso', args: { tipo: 'micro', id: 'mi-1', pasoId: micro.pasos[0].id, hecho: false } }, ctx);
  assert.equal(desmarcar.datos.micros[0].pasos[0].hecho, false);
  assert.equal(desmarcar.datos.micros[0].pasos[0].hechoEn, undefined);
});

test('una lista pegada se parte en pasos sin viñetas', () => {
  assert.deepEqual(pasosDesdeTextos('- uno\n2) dos\n\n[ ] tres').map((p) => p.texto), ['uno', 'dos', 'tres']);
});

test('pasos tipo: se guardan una vez y se aplican a otra tarea', () => {
  let d = mut.guardarPasoTipo({ nombre: 'Armar base de barrido', pasos: ['Descargar', 'Depurar', ''] })(datos());
  const [tipo] = pasosTipoDe(d);
  assert.deepEqual(tipo.pasos, ['Descargar', 'Depurar']);
  d = ida(d);
  assert.equal(pasosTipoDe(d).length, 1, 'el catálogo sobrevive al guardar');
  const r = aplicar(d, { op: 'actividad.agregar_pasos', args: { tipo: 'macro', id: 'm-campo', pasoTipoId: tipo.id } }, ctx);
  assert.deepEqual(macro(r.datos, 'm-campo').pasos.map((p) => p.texto), ['Descargar', 'Depurar']);
  assert.equal(aplicar(d, { op: 'actividad.agregar_pasos', args: { tipo: 'macro', id: 'm-campo', pasoTipoId: 'nada' } }, ctx).codigo, 'no_encontrado');
  d = mut.guardarPasoTipo({ id: tipo.id, nombre: 'Base de barrido', pasos: ['Descargar'] })(d);
  assert.deepEqual(pasosTipoDe(d).map((t) => [t.nombre, t.pasos.length]), [['Base de barrido', 1]]);
  assert.equal(pasosTipoDe(mut.quitarPasoTipo(tipo.id)(d)).length, 0);
});

test('aprobación final: el proyecto elige quién aprueba y a qué alcanza', () => {
  let d = datos();
  assert.equal(llevaAprobacionFinal(d.proyectos[0], de(d, 'd-ins')), false, 'sin configurar, nadie la lleva');
  d = mut.fijarAprobacionFinalProyecto('p-1', { aprobadorNombre: 'Jefatura del área' })(d);
  const p = d.proyectos[0];
  assert.equal(llevaAprobacionFinal(p, de(d, 'd-ins')), true, 'lo que va al cliente la lleva');
  assert.equal(llevaAprobacionFinal(p, de(d, 'd-base')), false, 'lo interno no, salvo que se marque');
  assert.deepEqual(quienAprueba(d, p), { id: null, nombre: 'Jefatura del área', conCuenta: false });
  d = mut.marcarLlevaAprobacionFinal('p-1', 'd-base', true)(d);
  assert.equal(llevaAprobacionFinal(d.proyectos[0], de(d, 'd-base')), true);
  assert.equal(aprobacionFinalPendiente(d.proyectos[0], de(d, 'd-ins')), true);

  const r = aplicar(ida(d), { op: 'entregable.registrar_aprobacion_final', args: { proyectoId: 'p-1', entregableId: 'd-ins', nota: 'Correo del 14 dic' } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r));
  const aprob = de(ida(r.datos), 'd-ins').aprobacionFinal;
  assert.equal(aprob.en, '2026-12-15');
  assert.equal(aprob.porNombre, 'Jefatura del área');
  assert.equal(aprob.anotadaPor, 'r-1');
  assert.equal(entregableAprobado(r.datos.proyectos[0], de(r.datos, 'd-ins')), true);
  assert.equal(aplicar(r.datos, { op: 'entregable.registrar_aprobacion_final', args: { proyectoId: 'p-1', entregableId: 'd-ins' } }, ctx).codigo, 'conflicto');
  const quitar = aplicar(r.datos, { op: 'entregable.quitar_aprobacion_final', args: { proyectoId: 'p-1', entregableId: 'd-ins' } }, ctx);
  assert.equal(quitar.ok, true);
  assert.equal(de(quitar.datos, 'd-ins').aprobacionFinal ?? null, null);
  // Con una persona del equipo como aprobadora.
  const conPersona = mut.fijarAprobacionFinalProyecto('p-1', { aprobadorId: 'r-2', alcance: 'todos' })(datos());
  assert.equal(quienAprueba(conPersona, conPersona.proyectos[0]).nombre, 'Persona Dos');
  assert.equal(llevaAprobacionFinal(conPersona.proyectos[0], de(conPersona, 'd-base')), true);
  assert.equal(mut.fijarAprobacionFinalProyecto('p-1', { aprobadorId: 'nadie' })(datos()).proyectos[0].aprobacionFinal ?? null, null);
});

test('un paso que espera una aprobación avisa y pide confirmar para empezar igual', () => {
  const esperar = aplicar(datos(), { op: 'actividad.esperar_aprobacion', args: { tipo: 'macro', id: 'm-campo', entregableId: 'd-ins' } }, ctx);
  assert.equal(esperar.ok, true, JSON.stringify(esperar));
  const d = ida(esperar.datos);
  const requisito = requisitoDeActividad(d, macro(d, 'm-campo'));
  assert.equal(requisito.aviso, 'Falta aprobar "Instrumento"');
  assert.equal(requisito.pendiente, true);

  const sinConfirmar = aplicar(d, { op: 'actividad.cambiar_estado', args: { tipo: 'macro', id: 'm-campo', estado: 'en_curso' } }, ctx);
  assert.equal(sinConfirmar.codigo, 'conflicto');
  assert.match(sinConfirmar.error ?? sinConfirmar.mensaje ?? JSON.stringify(sinConfirmar), /Falta aprobar \\?"Instrumento/);

  const igual = aplicar(d, { op: 'actividad.cambiar_estado', args: { tipo: 'macro', id: 'm-campo', estado: 'en_curso', confirmarSinAprobacion: true } }, ctx);
  assert.equal(igual.ok, true, JSON.stringify(igual));
  const campo = macro(igual.datos, 'm-campo');
  assert.equal(campo.estado, 'en_curso');
  assert.equal(campo.inicioSinAprobacion.entregableId, 'd-ins');
  assert.equal(campo.inicioSinAprobacion.autorId, 'r-1', 'queda quién confirmó');

  // Aprobado el instrumento, ya no pide nada.
  const aprobado = mut.updSub('p-1', 'entregables', 'd-ins', { estado: 'aprobado' })(d);
  assert.equal(requisitoDeActividad(aprobado, macro(aprobado, 'm-campo')).aviso, null);
  assert.equal(aplicar(aprobado, { op: 'actividad.cambiar_estado', args: { tipo: 'macro', id: 'm-campo', estado: 'en_curso' } }, ctx).ok, true);

  // Dejar de esperar.
  const libre = aplicar(d, { op: 'actividad.esperar_aprobacion', args: { tipo: 'macro', id: 'm-campo' } }, ctx);
  assert.equal(requisitoDeActividad(libre.datos, macro(libre.datos, 'm-campo')), null);
});

test('el motivo de un cambio oficial lleva el enlace al correo donde se acordó', () => {
  const valor = componerMotivo('Acuerdo con el cliente', 'pidió una semana', 'https://mail.google.com/mail/u/0/#inbox/abc');
  assert.deepEqual(leerMotivo(valor), { tipo: 'Acuerdo con el cliente', detalle: 'pidió una semana', enlace: 'https://mail.google.com/mail/u/0/#inbox/abc' });
  assert.equal(motivoValido(valor), true);
  assert.equal(motivoValido(componerMotivo('Acuerdo con el cliente', '', 'correo del lunes')), false, 'un enlace que no es dirección no pasa');
  assert.deepEqual(partirMotivo(valor), { motivo: 'Acuerdo con el cliente: pidió una semana', enlace: 'https://mail.google.com/mail/u/0/#inbox/abc' });

  // Mover una actividad oficial con motivo y enlace: el historial los guarda aparte.
  const r = aplicar(datos(), { op: 'actividad.mover', args: { tipo: 'macro', id: 'm-dis', fin: '2026-12-22', motivo: 'Acuerdo con el cliente', enlace: 'https://mail.example.com/hilo/1' } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r));
  const ultimo = macro(r.datos, 'm-dis').historial.at(-1);
  assert.equal(ultimo.motivo, 'Acuerdo con el cliente');
  assert.equal(ultimo.enlace, 'https://mail.example.com/hilo/1');
  // Desde la interfaz, el enlace viaja en el mismo texto del motivo.
  const desdeUI = mut.updMacro('m-dis', { fin: '2026-12-23' }, { motivo: valor })(datos());
  assert.deepEqual([macro(desdeUI, 'm-dis').historial.at(-1).motivo, macro(desdeUI, 'm-dis').historial.at(-1).enlace],
    ['Acuerdo con el cliente: pidió una semana', 'https://mail.google.com/mail/u/0/#inbox/abc']);
  // Un entregable sin actividad guarda el enlace en su cambio de fecha.
  const suelto = mut.updSub('p-1', 'entregables', 'd-base', { fecha: '2026-12-30' }, { motivo: valor })(datos());
  assert.equal(de(ida(suelto), 'd-base').cambiosFecha.at(-1).enlace, 'https://mail.google.com/mail/u/0/#inbox/abc');
});

test('los controles de siempre tampoco empiezan ni cierran sin la aprobación', () => {
  const d = mut.fijarEsperaAprobacion({ kind: 'macro', id: 'm-campo', entregableId: 'd-ins' })(datos());
  assert.equal(mut.cambiarEstadoActividadAbierta({ kind: 'macro', id: 'm-campo', estado: 'en_curso' })(d), d);
  assert.equal(mut.updMacro('m-campo', { estado: 'en_curso' })(d), d);
  assert.equal(mut.confirmarActividadRealizada({ kind: 'macro', id: 'm-campo', ejecutor: 'cliente', responsableIds: [], confirmadoEn: ctx.ahora })(d), d);
  const igual = mut.empezarSinAprobacion({ kind: 'macro', id: 'm-campo' })(d);
  assert.equal(macro(igual, 'm-campo').estado, 'en_curso');
  // Ya confirmada, se cierra como siempre.
  const hecha = mut.confirmarActividadRealizada({ kind: 'macro', id: 'm-campo', ejecutor: 'cliente', responsableIds: [], confirmadoEn: ctx.ahora })(igual);
  assert.equal(macro(hecha, 'm-campo').estado, 'hecha');
});

test('marcar hecha con un entregable abierto falla sin empezarla a medias', () => {
  let d = mut.fijarEsperaAprobacion({ kind: 'macro', id: 'm-campo', entregableId: 'd-ins' })(datos());
  d = mut.updSub('p-1', 'entregables', 'd-base', { macroId: 'm-campo' })(d);
  const r = aplicar(d, { op: 'actividad.marcar_hecha', args: { tipo: 'macro', id: 'm-campo', ejecutor: 'cliente', confirmarSinAprobacion: true } }, ctx);
  assert.equal(r.codigo, 'conflicto');
  assert.equal(macro(d, 'm-campo').estado, 'pendiente');
  assert.equal(macro(d, 'm-campo').inicioSinAprobacion ?? null, null);
});

test('mover un entregable vinculado con solo el enlace lo conserva', () => {
  const d = mut.updSub('p-1', 'entregables', 'd-ins', { macroId: 'm-campo' })(datos());
  const r = aplicar(d, { op: 'entregable.mover_fecha', args: { proyectoId: 'p-1', entregableId: 'd-ins', fecha: '2027-01-04', enlace: 'https://mail.example.com/hilo/2' } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r));
  const ultimo = macro(r.datos, 'm-campo').historial.at(-1);
  assert.equal(ultimo.enlace, 'https://mail.example.com/hilo/2');
  assert.equal(ultimo.motivo, 'Fecha del entregable "Instrumento"');
});

test('si los pasos no caben, no se agrega ninguno', () => {
  const lleno = Array.from({ length: 39 }, (_, i) => `Paso ${i + 1}`);
  const d = aplicar(datos(), { op: 'actividad.agregar_pasos', args: { tipo: 'macro', id: 'm-campo', pasos: lleno } }, ctx).datos;
  const r = aplicar(d, { op: 'actividad.agregar_pasos', args: { tipo: 'macro', id: 'm-campo', pasos: ['a', 'b', 'c'] } }, ctx);
  assert.equal(r.codigo, 'conflicto');
  assert.equal(mut.agregarPasos({ kind: 'macro', id: 'm-campo', textos: ['a', 'b'] })(d), d);
  assert.equal(macro(aplicar(d, { op: 'actividad.agregar_pasos', args: { tipo: 'macro', id: 'm-campo', pasos: ['a'] } }, ctx).datos, 'm-campo').pasos.length, 40);
});

test('los pasos de una tarea hecha no cambian sin reabrirla', () => {
  let d = aplicar(datos(), { op: 'actividad.agregar_pasos', args: { tipo: 'macro', id: 'm-campo', pasos: ['Uno'] } }, ctx).datos;
  const pasoId = macro(d, 'm-campo').pasos[0].id;
  d = aplicar(d, { op: 'actividad.marcar_hecha', args: { tipo: 'macro', id: 'm-campo', ejecutor: 'cliente' } }, ctx).datos;
  assert.equal(macro(d, 'm-campo').estado, 'hecha');
  assert.equal(aplicar(d, { op: 'actividad.marcar_paso', args: { tipo: 'macro', id: 'm-campo', pasoId } }, ctx).codigo, 'conflicto');
  assert.equal(mut.marcarPaso({ kind: 'macro', id: 'm-campo', pasoId, hecho: true })(d), d);
  assert.equal(mut.quitarPaso({ kind: 'macro', id: 'm-campo', pasoId })(d), d);
});

test('pasos: se reescriben sin perder la marca, se quitan, y la ficha del proyecto los muestra con la nota', async () => {
  const { verProyecto } = await import('./consultas.js');
  let d = aplicar(datos(), { op: 'actividad.agregar_pasos', args: { tipo: 'micro', id: 'mi-1', pasos: ['Uno', 'Dos'] } }, ctx).datos;
  const [uno, dos] = d.micros[0].pasos;
  d = aplicar(d, { op: 'actividad.marcar_paso', args: { tipo: 'micro', id: 'mi-1', pasoId: uno.id } }, ctx).datos;
  const r = aplicar(d, { op: 'actividad.editar_paso', args: { tipo: 'micro', id: 'mi-1', pasoId: uno.id, texto: 'Uno, dicho de otro modo' } }, ctx);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.datos.micros[0].pasos.map((p) => [p.texto, p.hecho]), [['Uno, dicho de otro modo', true], ['Dos', false]]);
  assert.equal(aplicar(r.datos, { op: 'actividad.editar_paso', args: { tipo: 'micro', id: 'mi-1', pasoId: uno.id, texto: 'Uno, dicho de otro modo' } }, ctx).codigo, 'sin_efecto');
  assert.equal(aplicar(r.datos, { op: 'actividad.quitar_paso', args: { tipo: 'micro', id: 'mi-1', pasoId: 'nada' } }, ctx).codigo, 'no_encontrado');
  const q = aplicar(r.datos, { op: 'actividad.quitar_paso', args: { tipo: 'micro', id: 'mi-1', pasoId: dos.id } }, ctx);
  assert.equal(q.ok, true, JSON.stringify(q));
  const conNota = aplicar(q.datos, { op: 'actividad.anotar', args: { tipo: 'macro', id: 'm-dis', nota: 'Se debe tener el diseño listo.' } }, ctx).datos;
  const ficha = verProyecto(conNota, 'p-1', { hoy: ctx.hoy });
  const dis = ficha.macros.find((m) => m.id === 'm-dis');
  assert.equal(dis.nota, 'Se debe tener el diseño listo.');
  assert.deepEqual(dis.micros[0].pasos.map((p) => p.texto), ['Uno, dicho de otro modo']);
  assert.equal(ficha.macros.find((m) => m.id === 'm-campo').nota, undefined);
});
