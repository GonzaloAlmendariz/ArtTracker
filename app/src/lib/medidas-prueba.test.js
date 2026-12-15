import test from 'node:test';
import assert from 'node:assert/strict';
import { fraseDeMedida, medidasDePrueba, semanasDelRango } from './medidas-prueba.js';
import { listaParaAbrir, servidorDePreparacion } from './lista-para-abrir.js';

// Instante de mediodía en Lima (UTC-5) para un día.
const en = (dia) => `${dia}T17:00:00.000Z`;
const datos = () => ({
  proyectos: [{ id: 'p1', nombre: 'Estudio', estado: 'en_curso', entregables: [
    { id: 'e1', nombre: 'Instrumento', fecha: '2027-01-30', estado: 'en_revision', responsableIds: ['a'], rondas: [
      { n: 1, enviadoEn: en('2027-01-12'), enviadoPor: 'a', resultado: 'comentarios', cerradaEn: en('2027-01-14'), plazoCorreccion: '2027-01-15',
        observaciones: [
          { id: 'o1', texto: 'x', estado: 'pendiente', atendidaEn: en('2027-01-15') },
          { id: 'o2', texto: 'y', estado: 'pendiente', atendidaEn: en('2027-01-18') },
          { id: 'o3', texto: 'z', estado: 'resuelta' },
        ] },
      { n: 2, enviadoEn: en('2027-01-19'), enviadoPor: null, resultado: 'visto_bueno', cerradaEn: en('2027-01-20') },
    ] },
  ] }],
  macros: [], micros: [],
  responsables: [{ id: 'a', nombre: 'Persona A', correo: 'a@ejemplo.org', rol: 'analista' }, { id: 'b', nombre: 'Persona B' }],
  ajustes: { espacio: { personasPrueba: ['a'] } },
});

test('semanas del rango: solo se juzgan las que terminaron dentro', () => {
  const s = semanasDelRango('2027-01-11', '2027-01-24', '2027-01-25');
  assert.deepEqual(s.map((x) => [x.desde, x.completa]), [['2027-01-11', true], ['2027-01-18', true]]);
  assert.equal(semanasDelRango('2027-01-13', '2027-01-24', '2027-01-25')[0].completa, false);
});

test('medidas de la persona en prueba', () => {
  const actividad = ['2027-01-11', '2027-01-12', '2027-01-12', '2027-01-14', '2027-01-19']
    .map((d) => ({ en: en(d), accion: 'visita', quien: { personaId: 'a' } }))
    .concat({ en: en('2027-01-13'), accion: 'visita', quien: { personaId: 'b' } });
  const m = medidasDePrueba({ data: datos(), actividad, desde: '2027-01-11', hasta: '2027-01-24', hoy: '2027-01-25' });
  assert.equal(m.personas.length, 1, 'solo quien está marcado en prueba');
  const [a] = m.personas;
  assert.deepEqual(a.visitas.porSemana.map((s) => s.dias), [3, 1]);
  assert.equal(a.visitas.cumple, false);
  assert.equal(fraseDeMedida(a.visitas, 'visitas'), '1 de 2 semanas con 3 días o más');
  assert.deepEqual([a.versiones.porApp, a.versiones.aMano, a.versiones.cumple], [1, 1, false]);
  assert.deepEqual([a.observaciones.aTiempo, a.observaciones.fuera], [2, 1]);
  assert.equal(fraseDeMedida(a.observaciones, 'observaciones'), '2 de 3 atendidas a tiempo');
  assert.deepEqual(m.revisiones, { cerradas: 2, medianaDias: 1.5 });
});

test('sin semana completa ni versiones, las medidas quedan por ver', () => {
  const d = datos();
  d.proyectos[0].entregables[0].rondas = [];
  const m = medidasDePrueba({ data: d, actividad: [], desde: '2027-01-13', hasta: '2027-01-14', hoy: '2027-01-14' });
  assert.equal(m.personas[0].visitas.cumple, null);
  assert.equal(m.personas[0].versiones.cumple, null);
  assert.equal(fraseDeMedida(m.personas[0].versiones, 'versiones'), 'Todavía no envía versiones');
});

test('lista para abrir: la web abierta bloquea y dice cómo cerrarla', () => {
  const yo = { ok: true, accesoAbierto: true, google: true, googleEquipo: false };
  const r = listaParaAbrir(datos(), servidorDePreparacion(yo));
  const por = Object.fromEntries(r.puntos.map((p) => [p.id, p]));
  assert.equal(por.acceso.estado, 'falta');
  assert.match(por.acceso.ayuda, /ACCESO_ABIERTO/);
  assert.equal(por.google.estado, 'listo');
  assert.equal(por['google-equipo'].estado, 'falta');
  assert.equal(por.prueba.estado, 'listo');
  assert.equal(por.correos.estado, 'listo');
  assert.equal(r.faltaBloqueante, true);
  const todo = listaParaAbrir(datos(), servidorDePreparacion({ ok: true, accesoAbierto: false, google: true, googleEquipo: true }));
  assert.equal(todo.listo, true);
});

test('lista para abrir: sin servidor queda por confirmar; sin correo, falta', () => {
  const d = datos();
  d.ajustes.espacio.personasPrueba = ['a', 'b'];
  const r = listaParaAbrir(d, null);
  const por = Object.fromEntries(r.puntos.map((p) => [p.id, p]));
  assert.equal(por.acceso.estado, 'por_confirmar');
  assert.equal(por.correos.estado, 'falta');
  assert.match(por.correos.ayuda, /Persona B/);
});
