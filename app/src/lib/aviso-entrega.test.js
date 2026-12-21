import test from 'node:test';
import assert from 'node:assert/strict';
import { avisoDeEntrega } from './que-te-toca.js';

const hoy = '2026-12-21';
const producto = (extra) => ({ id: 'e1', nombre: 'Base', estado: 'en_curso', fecha: hoy, rondas: [], ...extra });

test('el último día para entregar se dice con todas sus letras', () => {
  assert.equal(avisoDeEntrega(producto(), hoy).texto, 'Hoy es el último día para entregarlo.');
  assert.equal(avisoDeEntrega(producto({ fecha: '2026-12-22' }), hoy).texto, 'Mañana es el último día para entregarlo.');
  assert.match(avisoDeEntrega(producto({ fecha: '2026-12-18' }), hoy).texto, /^El plazo para entregarlo venció el 18 dic\.$/);
  assert.equal(avisoDeEntrega(producto({ fecha: '2026-12-28' }), hoy), null);
});

test('sin aviso si ya lo envió, está aprobado o no tiene fecha', () => {
  assert.equal(avisoDeEntrega(producto({ rondas: [{ n: 1, enviadoEn: '2026-12-21T10:00:00Z' }] }), hoy), null);
  assert.equal(avisoDeEntrega(producto({ estado: 'aprobado' }), hoy), null);
  assert.equal(avisoDeEntrega(producto({ fecha: null }), hoy), null);
});

test('una corrección que vence hoy lo dice como corrección', () => {
  const e = producto({ fecha: '2026-12-30', rondas: [{ n: 1, enviadoEn: '2026-12-18T10:00:00Z', resultado: 'comentarios', plazoCorreccion: hoy, cerradaEn: '2026-12-19' }] });
  assert.equal(avisoDeEntrega(e, hoy).texto, 'Hoy es el último día para entregar la corrección.');
});

test('el plan sigue la revisión: borrador hecho al enviar, revisión en curso y luego hecha', async () => {
  const mut = await import('./mutators.js');
  const d = {
    proyectos: [{ id: 'p1', nombre: 'CBI', estado: 'en_curso', entregables: [{ id: 'e1', nombre: 'Base', estado: 'en_curso', fecha: '2026-12-22', microId: 'm3', responsableIds: ['g'] }] }],
    macros: [{ id: 'M', proyectoId: 'p1', nombre: 'Base', inicio: '2026-12-18', fin: '2026-12-22', estado: 'pendiente' }],
    micros: [
      { id: 'm1', proyectoId: 'p1', macroId: 'M', nombre: 'Borrador', fecha: '2026-12-21', dias: 1, estado: 'pendiente', responsableId: 'g' },
      { id: 'm2', proyectoId: 'p1', macroId: 'M', nombre: 'Revisión', fecha: '2026-12-22', dias: 1, estado: 'pendiente', responsableId: 'go' },
      { id: 'm3', proyectoId: 'p1', macroId: 'M', nombre: 'Envío', fecha: '2026-12-22', dias: 1, estado: 'pendiente', responsableId: 'go', orden: 1 },
    ],
    responsables: [{ id: 'g', nombre: 'Gabriel' }, { id: 'go', nombre: 'Gonzalo' }],
  };
  const estados = (x) => x.micros.map((m) => m.estado);
  const enviado = mut.marcarListoParaRevision({ proyectoId: 'p1', entregableId: 'e1', enviadoPor: 'g', fecha: '2026-12-21T19:00:00Z' })(d);
  assert.deepEqual(estados(enviado), ['hecha', 'pendiente', 'pendiente']);
  const revisando = mut.empezarRevision({ proyectoId: 'p1', entregableId: 'e1', fecha: '2026-12-21T20:00:00Z' })(enviado);
  assert.deepEqual(estados(revisando), ['hecha', 'en_curso', 'pendiente']);
  const aprobado = mut.darVistoBueno({ proyectoId: 'p1', entregableId: 'e1', fecha: '2026-12-22T10:00:00Z' })(revisando);
  assert.deepEqual(estados(aprobado), ['hecha', 'hecha', 'pendiente']);
});
