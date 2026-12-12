import test from 'node:test';
import assert from 'node:assert/strict';
import { compromisosDeCartera } from './compromisos.js';
import { aplicarLote } from './operaciones/index.js';
import { operacionesMarcadas } from './operaciones/anotador.js';
import { anotarAlGuardar } from './operaciones/nota-al-guardar.js';
import { automaticasEnBitacora, devolverAutomaticas, separarAutomaticas } from './operaciones/historial-sistema.js';
import { conNotasGuardadas, idsDeNotasGuardadas } from './nota-guardada.js';

// Cartera ficticia mínima.
const datos = () => ({
  version: 2,
  responsables: [{ id: 'r-ana', nombre: 'Ana Torres', rol: 'analista' }],
  proyectos: [{ id: 'p-a', nombre: 'Encuesta de movilidad urbana', codigo: 'MOV-26', estado: 'activo', etapas: [], insumos: [], entregables: [] }],
  macros: [{ id: 'm-a2', proyectoId: 'p-a', nombre: 'Trabajo de campo', inicio: '2026-03-02', fin: '2026-04-03', estado: 'en_curso' }],
  micros: [],
  bitacora: [
    { id: 'b-imp', proyectoId: 'p-a', tipo: 'decision', fecha: '2026-03-01', texto: 'Se actualizó el cronograma desde «v2.xlsx» (Hoja1): 12 actividades.', importSource: { importId: 'imp-1' } },
    { id: 'b-yo', proyectoId: 'p-a', tipo: 'decision', fecha: '2026-03-01', texto: 'Se decidió ampliar la muestra.' },
  ],
  historialSistema: [{ id: 'h-viejo', proyectoId: 'p-a', tipo: 'decision', fecha: '2026-02-01', texto: 'Funciones del proyecto asignadas.' }],
  eventos: [],
});
const ctx = { hoy: '2026-03-04', ahora: '2026-03-04T15:00:00.000Z', canal: 'interfaz' };

test('Escribir nota: la sugerencia aplicada después conserva el origen en la nota guardada', () => {
  const d = datos();
  const r = anotarAlGuardar(d, { texto: '- [ ] Ana envía la base limpia el viernes', fecha: '2026-03-04', proyectoId: 'p-a' }, ctx);
  const notas = r.propuestas.filter((p) => p.op === 'nota.registrar');
  const micro = r.propuestas.find((p) => p.op === 'micro.crear');
  assert.ok(micro, JSON.stringify(r.propuestas));
  // Paso 1: solo la nota.
  const guardado = aplicarLote(d, operacionesMarcadas(r.propuestas, notas.map((n) => n.id)), ctx);
  assert.equal(guardado.ok, true);
  const guardadas = idsDeNotasGuardadas(notas, guardado.resultados);
  const notaId = [...guardadas.values()][0];
  // Paso 2: la sugerencia, con el id real de la nota.
  const pedidos = operacionesMarcadas(conNotasGuardadas(r.propuestas, guardadas), [micro.id]);
  const lote = aplicarLote(guardado.datos, pedidos, ctx);
  assert.equal(lote.ok, true, JSON.stringify(lote));
  const creada = lote.datos.micros.find((m) => m.nombre === micro.args.nombre);
  assert.equal(creada.origen?.entradaId, notaId);
  const abiertos = compromisosDeCartera(lote.datos, { soloAbiertos: true }).filter((c) => c.entradaId === notaId);
  assert.equal(abiertos.length, 0, 'la casilla ya está en el plan');
});

test('deshacer «sacar entradas automáticas» después de otro cambio devuelve solo las movidas', () => {
  const d = datos();
  const movidas = automaticasEnBitacora(d).ids;
  const separado = separarAutomaticas({ ahora: ctx.ahora })(d);
  // Otro cambio después: una nota nueva.
  const despues = { ...separado, bitacora: [...separado.bitacora, { id: 'b-nueva', proyectoId: 'p-a', tipo: 'nota', fecha: '2026-03-04', texto: 'Nota nueva' }] };
  const deshecho = devolverAutomaticas({ ids: movidas })(despues);
  assert.deepEqual(deshecho.bitacora.map((e) => e.id).sort(), ['b-imp', 'b-nueva', 'b-yo']);
  assert.deepEqual(deshecho.historialSistema.map((e) => e.id), ['h-viejo'], 'lo que ya estaba en el historial se queda');
  assert.equal(deshecho.bitacora.find((e) => e.id === 'b-imp').separadaEn, undefined);
});
