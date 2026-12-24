import test from 'node:test';
import assert from 'node:assert/strict';
import { avisosDelCambio, etiquetaDeNota, MAX_AVISOS_POR_PROYECTO, rutaDeNota } from './chat-avisos.js';
import { partesDeMensaje, textoLegible } from './chat-piezas.js';

const base = () => ({
  proyectos: [{ id: 'p1', nombre: 'Estudio', etapaEstudio: 'campo', entregables: [{ id: 'e1', nombre: 'Base de datos', fecha: '2026-12-10' }] }],
  responsables: [{ id: 'r1', nombre: 'Ulises' }],
  bitacora: [],
});

test('una nota nueva de la bitácora se avisa con su autor y un enlace a la nota', () => {
  const antes = base();
  const despues = { ...base(), bitacora: [{ id: 'b1', proyectoId: 'p1', tipo: 'observacion', texto: '**Observación:** Los encuestadores 3 y 7 no aplicaron el filtro', autorId: 'r1' }] };
  const [aviso] = avisosDelCambio(antes, despues, { autor: { nombre: 'Coordinación' } });
  assert.equal(aviso.canal, 'p:p1');
  assert.equal(textoLegible(aviso.texto), 'Ulises agregó una observación a la bitácora: "Los encuestadores 3 y 7 no aplicaron el filtro"');
  const pieza = partesDeMensaje(aviso.texto).find((p) => p.tipo === 'pieza');
  assert.equal(pieza.clase, 'nota');
  assert.equal(rutaDeNota(pieza.valor), '/gestion-area/bitacora?modo=diario&proyecto=p1&entrada=b1');
});

test('lo escrito en la reunión o en el reporte no sale en el canal: solo las fechas y los encargos que cambian', () => {
  for (const tipo of ['reunion', 'reporte']) {
    const nota = { id: 'b1', proyectoId: 'p1', tipo, texto: 'El cliente está molesto con el retraso del campo.', autorId: 'r1' };
    const con = (plan) => avisosDelCambio(base(), { ...base(), bitacora: [{ ...nota, plan }] }, { autor: { nombre: 'Ana' } });
    assert.deepEqual(con([]), []);
    assert.deepEqual(con([{ que: 'riesgo', nombre: 'Campo', frase: 'molesto' }, { que: 'decision', texto: 'Cambiar de proveedor' }]), []);
    const plan = [
      { que: 'fecha', kind: 'macro', id: 'm1', nombre: 'Trabajo de campo', de: '2027-01-20', a: '2027-01-25', frase: 'El cliente está molesto' },
      { que: 'fecha', kind: 'macro', id: 'm2', nombre: 'Informe', de: '2027-02-01', a: '2027-02-04', arrastre: true },
      { que: 'pendiente', id: 'x', nombre: 'Revisar las tablas', de: 'Rosa', a: '2026-12-28' },
    ];
    assert.deepEqual(con(plan), [{ canal: 'p:p1', texto: 'Ulises actualizó el plan:\nTrabajo de campo: pasó del 20 al 25 de enero\nRevisar las tablas: a cargo de Rosa, hasta el 28 dic' }]);
    // Corregir el texto después no repite el aviso.
    const guardada = { ...base(), bitacora: [{ ...nota, plan }] };
    assert.deepEqual(avisosDelCambio(guardada, { ...base(), bitacora: [{ ...nota, plan, texto: 'Otro texto' }] }), []);
  }
});

test('etapa, producto nuevo y plazo movido se avisan; sin cambios, nada', () => {
  assert.deepEqual(avisosDelCambio(base(), base()), []);
  const despues = base();
  despues.proyectos[0].etapaEstudio = 'procesamiento';
  despues.proyectos[0].entregables = [{ id: 'e1', nombre: 'Base de datos', fecha: '2026-12-17' }, { id: 'e2', nombre: 'Informe' }];
  const textos = avisosDelCambio(base(), despues, { autor: { nombre: 'Ana' } }).map((a) => textoLegible(a.texto));
  assert.deepEqual(textos, [
    'Ana pasó el proyecto a la etapa "Procesamiento"',
    'Cambió el plazo de Base de datos: pasó del 10 al 17 de diciembre',
    'Ana agregó el producto Informe',
  ]);
});

test('un guardado grande deja una sola línea por proyecto, y nada fuera de los proyectos', () => {
  const despues = base();
  despues.bitacora = Array.from({ length: MAX_AVISOS_POR_PROYECTO + 2 }, (_, i) => ({ id: `b${i}`, proyectoId: 'p1', texto: `n${i}` }));
  despues.bitacora.push({ id: 'suelta', proyectoId: 'otro', texto: 'x' }, { id: 'sin', texto: 'sin proyecto' });
  const avisos = avisosDelCambio(base(), despues, { autor: { nombre: 'Ana' } });
  assert.deepEqual(avisos, [{ canal: 'p:p1', texto: `Ana hizo ${MAX_AVISOS_POR_PROYECTO + 2} cambios en el proyecto` }]);
});

test('la etiqueta de una nota es corta y sin marcas', () => {
  assert.equal(etiquetaDeNota('**Decisión:** Se _amplía_ la muestra'), 'Se amplía la muestra');
  assert.ok(etiquetaDeNota('x'.repeat(200)).length <= 70);
  assert.equal(etiquetaDeNota(''), 'nota');
  assert.equal(rutaDeNota('solo'), null);
});

test('un producto que «ya no aplica» no se avisa como entregado', () => {
  const antes = { proyectos: [{ id: 'p1', nombre: 'Alfa', entregables: [{ id: 'e1', nombre: 'Informe', estado: 'pendiente', fecha: '2026-12-20' }] }] };
  const despues = structuredClone(antes);
  despues.proyectos[0].entregables[0].noAplica = { en: '2026-12-16' };
  const textos = avisosDelCambio(antes, despues, { autor: { nombre: 'Ana' } }).map((a) => a.texto);
  assert.ok(!textos.some((t) => t.includes('entregado')), textos.join(' | '));
  assert.ok(textos.some((t) => t.includes('ya no aplica')), textos.join(' | '));
});

test('empezar a revisar, devolver y dar visto bueno se avisan en el proyecto y en el general', () => {
  const conRonda = (ronda, estado = 'en_revision') => {
    const d = base();
    d.proyectos[0].entregables[0] = { ...d.proyectos[0].entregables[0], estado, rondas: [{ n: 1, enviadoEn: '2026-12-21T10:00:00Z', ...ronda }] };
    return d;
  };
  const listo = conRonda({});
  const revisando = conRonda({ revisionDesde: '2026-12-21T11:00:00Z' });
  const empezo = avisosDelCambio(listo, revisando, { autor: { nombre: 'Gonzalo' } });
  assert.deepEqual(empezo.map((a) => [a.canal, textoLegible(a.texto)]), [
    ['p:p1', 'Gonzalo está revisando Base de datos'],
    ['general', 'Gonzalo está revisando Base de datos de Estudio'],
  ]);
  const aprobado = conRonda({ revisionDesde: '2026-12-21T11:00:00Z', resultado: 'visto_bueno', cerradaEn: '2026-12-21' }, 'aprobado');
  assert.deepEqual(avisosDelCambio(revisando, aprobado).map((a) => a.canal), ['p:p1', 'general']);
});

test('ponerle fecha a lo que estaba por definir no se cuenta como un cambio de plazo', () => {
  const con = (e) => ({ ...base(), proyectos: [{ ...base().proyectos[0], entregables: [{ ...base().proyectos[0].entregables[0], ...e }] }] });
  const [aviso] = avisosDelCambio(con({ porDefinir: true }), con({ fecha: '2026-12-20' }));
  assert.match(textoLegible(aviso.texto), /ya tiene fecha: 20 dic$/);
  assert.deepEqual(avisosDelCambio(con({ porDefinir: true }), con({ porDefinir: true, fecha: '2026-12-20' })), []);
});
