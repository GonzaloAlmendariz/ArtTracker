import test from 'node:test';
import assert from 'node:assert/strict';
import { compromisosDeCartera } from '../compromisos.js';
import { aplicar, aplicarLote, previsualizar } from './index.js';
import { operacionesMarcadas } from './anotador.js';
import { anotarAlGuardar, leerLinea, partirPorProyecto } from './nota-al-guardar.js';
import { automaticasEnBitacora } from './historial-sistema.js';

// Cartera ficticia: dos proyectos (uno con alias), un equipo con un nombre de
// pila repetido y un plan con macros abiertas.
const datos = () => ({
  version: 2,
  responsables: [
    { id: 'r-ana', nombre: 'Ana Torres', rol: 'analista' },
    { id: 'r-luis', nombre: 'Luis Prado', rol: 'campo' },
    { id: 'r-luis2', nombre: 'Luis Vera', rol: 'campo' },
    { id: 'r-mara', nombre: 'Mara', rol: 'analista' },
  ],
  proyectos: [
    { id: 'p-a', nombre: 'Encuesta de movilidad urbana', codigo: 'MOV-26', alias: 'Movilidad', estado: 'activo', etapas: [], insumos: [], entregables: [{ id: 'd-cuest', nombre: 'Cuestionario final', fecha: '2026-03-06', estado: 'en_revision', macroId: 'm-a1' }] },
    { id: 'p-b', nombre: 'Estudio de lectores jóvenes', codigo: 'LEC-26', estado: 'activo', etapas: [], insumos: [], entregables: [] },
  ],
  macros: [
    { id: 'm-a1', proyectoId: 'p-a', nombre: 'Diseño del cuestionario', inicio: '2026-03-02', fin: '2026-03-06', estado: 'en_curso' },
    { id: 'm-a2', proyectoId: 'p-a', nombre: 'Trabajo de campo', inicio: '2026-03-09', fin: '2026-04-03', estado: 'pendiente' },
    { id: 'm-b1', proyectoId: 'p-b', nombre: 'Grupos focales', inicio: '2026-03-02', fin: '2026-03-27', estado: 'pendiente' },
  ],
  micros: [],
  bitacora: [
    { id: 'b-imp', proyectoId: 'p-a', tipo: 'decision', fecha: '2026-03-01', texto: 'Se actualizó el cronograma desde "v2.xlsx" (Hoja1): 12 actividades.', importSource: { importId: 'imp-1' } },
    { id: 'b-fun', proyectoId: 'p-a', tipo: 'decision', fecha: '2026-03-01', texto: 'Funciones del proyecto asignadas.\n\n- Ana coordina', origenGobernanza: { tipo: 'formalizacion-asistida' } },
    { id: 'b-yo', proyectoId: 'p-a', tipo: 'decision', fecha: '2026-03-01', texto: 'Se decidió ampliar la muestra.' },
  ],
  eventos: [],
});
const ctx = { hoy: '2026-03-04', ahora: '2026-03-04T15:00:00.000Z' }; // miércoles

const NOTA = `Apuntes del miércoles, todo junto.

## MOV-26
- [ ] Ana envía la base limpia el viernes
- Decisión: la muestra queda en 1200 casos
- Acordado: el trabajo de campo termina el 10/4
el cliente dio conformidad al cuestionario final
- [ ] Luis revisa la ruta la próxima semana
Mara revisará los filtros el 12/3

**Estudio de lectores jóvenes**
- [ ] Revisar transcripciones
- [x] Se envió la guía
Movilidad: [ ] Mara prepara el informe de campo el 20/3`;

test('parte la nota por proyecto sin tocar el texto', () => {
  const { notas } = partirPorProyecto(datos(), NOTA);
  const a = notas.find((n) => n.proyectoId === 'p-a');
  const b = notas.find((n) => n.proyectoId === 'p-b');
  const nada = notas.find((n) => !n.proyectoId);
  assert.equal(nada.texto, 'Apuntes del miércoles, todo junto.');
  // Cada línea de la nota guardada es una línea del original, tal cual.
  for (const n of notas) for (const linea of n.texto.split('\n').filter(Boolean)) assert.ok(NOTA.split('\n').includes(linea), linea);
  assert.ok(a.texto.startsWith('## MOV-26\n- [ ] Ana envía la base limpia el viernes'));
  assert.ok(a.texto.endsWith('Movilidad: [ ] Mara prepara el informe de campo el 20/3'), 'el alias vuelve al proyecto A');
  assert.ok(b.texto.startsWith('**Estudio de lectores jóvenes**'));
});

test('lee casillas, decisiones y acuerdos sin exigir sintaxis', () => {
  assert.deepEqual(leerLinea('- [ ] Ana envía la base'), { clase: 'tarea', texto: 'Ana envía la base', marcada: true });
  assert.equal(leerLinea('[ ] sin viñeta también').clase, 'tarea');
  assert.equal(leerLinea('- [x] ya hecho'), null);
  assert.equal(leerLinea('**Decisión:** ampliar la muestra').clase, 'decision');
  assert.equal(leerLinea('Acordado: entregar el lunes').clase, 'acuerdo');
  assert.equal(leerLinea('quedamos en mandar el acta').clase, 'acuerdo');
  assert.equal(leerLinea('Hablé con el cliente').clase, 'frase');
});

test('al guardar: notas tal cual y pocas propuestas, las seguras marcadas', () => {
  const r = anotarAlGuardar(datos(), { texto: NOTA, fecha: '2026-03-04' }, ctx);
  const notas = r.propuestas.filter((p) => p.op === 'nota.registrar');
  assert.equal(notas.length, 2);
  assert.ok(notas.every((n) => n.marcada));
  assert.deepEqual(r.sinProyecto, ['Apuntes del miércoles, todo junto.']);

  const micros = r.propuestas.filter((p) => p.op === 'micro.crear');
  const de = (nombre) => micros.find((m) => m.args.nombre === nombre);
  // Casilla con persona y fecha relativa: alta y marcada.
  const base = de('Envía la base limpia');
  // m-a1 tiene su propio entregable: la micro va a la siguiente macro abierta.
  assert.deepEqual([base.args.fecha, base.args.responsableIds, base.args.macroId, base.marcada], ['2026-03-06', ['r-ana'], 'm-a2', true]);
  // Frase con persona, compromiso y fecha: se propone sin marcar.
  const filtros = de('Revisar los filtros');
  assert.ok(filtros, JSON.stringify(micros.map((m) => m.args.nombre)));
  assert.deepEqual([filtros.args.fecha, filtros.args.responsableIds, filtros.args.macroId, filtros.marcada], ['2026-03-12', ['r-mara'], 'm-a2', false]);
  // «Luis» es ambiguo (dos Luis): la tarea sale sin persona.
  const ruta = de('Luis revisa la ruta');
  assert.equal(ruta.args.fecha, '2026-03-09');
  assert.equal(ruta.args.responsableIds, undefined);
  // Casilla tras «Movilidad:» va al proyecto A.
  assert.equal(de('Prepara el informe de campo').args.fecha, '2026-03-20');
  // Casilla sin fecha: no se inventa una; queda como compromiso de la nota.
  assert.ok(!de('Revisar transcripciones'));
  assert.ok(r.senales.some((s) => s.tipo === 'tarea_sin_fecha' && s.texto === 'Revisar transcripciones'));

  // Acuerdo que cambia una fecha del plan → mover, con motivo.
  const mover = r.propuestas.find((p) => p.op === 'actividad.mover');
  assert.deepEqual([mover.args.id, mover.args.fin, mover.marcada], ['m-a2', '2026-04-10', true]);
  // Conformidad del cliente → entregable entregado, sin marcar.
  const conformidad = r.propuestas.find((p) => p.op === 'entregable.cambiar_estado');
  assert.deepEqual([conformidad.args.entregableId, conformidad.marcada], ['d-cuest', false]);
  // …y la conformidad va con esa propuesta, también sin marcar.
  const registrar = r.propuestas.find((p) => p.op === 'entregable.registrar_conformidad');
  assert.deepEqual([registrar.args.fecha, registrar.depende, registrar.marcada], ['2026-03-04', conformidad.id, false]);
  // Decisión y acuerdo se leen, sin operaciones de más.
  assert.deepEqual(r.lecturas.map((l) => l.clase), ['decision', 'acuerdo']);
  assert.equal(r.propuestas.length, 2 + 4 + 1 + 2);
});

test('aplicar lo marcado: la tarea queda unida a su casilla y deja de ser acuerdo abierto', () => {
  const d = datos();
  const r = anotarAlGuardar(d, { texto: NOTA, fecha: '2026-03-04' }, ctx);
  const lote = aplicarLote(d, operacionesMarcadas(r.propuestas), { ...ctx, canal: 'interfaz' });
  assert.equal(lote.ok, true, JSON.stringify(lote));
  const notaA = lote.datos.bitacora.find((e) => e.proyectoId === 'p-a' && e.texto.startsWith('## MOV-26'));
  assert.ok(notaA.texto.includes('Mara revisará los filtros el 12/3'), 'el texto no se reescribe');
  const micro = lote.datos.micros.find((m) => m.nombre === 'Envía la base limpia');
  assert.equal(micro.origen.entradaId, notaA.id);
  assert.equal(micro.origen.linea, 1);
  const abiertos = compromisosDeCartera(lote.datos, { soloAbiertos: true }).filter((c) => c.entradaId === notaA.id);
  assert.ok(!abiertos.some((c) => c.linea === 1), 'la casilla ya está en el plan');
});

test('lo automático de la bitácora pasa a un historial aparte y vuelve', () => {
  const d = datos();
  assert.deepEqual(automaticasEnBitacora(d).porOrigen, { cronograma: 1, funciones: 1 });
  const pedido = { op: 'bitacora.separar_automaticas', args: { proyectoId: 'p-a' } };
  const vista = previsualizar(d, pedido, { ...ctx, canal: 'interfaz' });
  assert.equal(vista.ok, true, JSON.stringify(vista));
  assert.equal(vista.resumen, 'Pasar 2 entradas automáticas a un historial aparte');
  assert.deepEqual(vista.detalle, ['1 de importación del cronograma', '1 de funciones del equipo']);
  const r = aplicar(d, pedido, { ...ctx, canal: 'interfaz' });
  assert.deepEqual(r.datos.bitacora.map((e) => e.id), ['b-yo']);
  assert.deepEqual(r.datos.historialSistema.map((e) => e.id), ['b-imp', 'b-fun']);
  assert.equal(r.datos.historialSistema[0].separadaEn, ctx.ahora);
  assert.equal(aplicar(r.datos, pedido, { ...ctx, canal: 'interfaz' }).codigo, 'conflicto');
  const vuelta = aplicar(r.datos, { op: 'bitacora.separar_automaticas', args: { devolver: true } }, { ...ctx, canal: 'interfaz' });
  assert.deepEqual(vuelta.datos.bitacora.map((e) => e.id).sort(), ['b-fun', 'b-imp', 'b-yo']);
  assert.equal(vuelta.datos.historialSistema.length, 0);
  assert.equal(vuelta.datos.bitacora.find((e) => e.id === 'b-imp').separadaEn, undefined);
  // Un agente no puede.
  assert.equal(previsualizar(d, pedido, { ...ctx, canal: 'mcp' }).codigo, 'no_permitida');
});

test('las piezas del editor (@ persona, $ fecha) se leen por lo que dicen', () => {
  const texto = '## MOV-26\n- [ ] @[Ana Torres](persona:r-ana) envía la base @[viernes](fecha:2026-03-06)';
  const r = anotarAlGuardar(datos(), { texto, fecha: '2026-03-04' }, ctx);
  const micro = r.propuestas.find((p) => p.op === 'micro.crear');
  assert.ok(micro, JSON.stringify(r.senales));
  assert.deepEqual([micro.args.nombre, micro.args.fecha, micro.args.responsableIds], ['Envía la base', '2026-03-06', ['r-ana']]);
  assert.equal(micro.linea, '- [ ] Ana Torres envía la base 6/3/2026');
  // La nota guardada conserva sus piezas.
  const nota = r.propuestas.find((p) => p.op === 'nota.registrar');
  assert.match(nota.args.texto, /@\[Ana Torres\]\(persona:r-ana\)/);
});
