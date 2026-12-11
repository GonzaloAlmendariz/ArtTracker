import test from 'node:test';
import assert from 'node:assert/strict';
import { fechaDeReferencia, fechaValida, fraseDeProyecto, fraseDeTransicion, ordenarResumen, resumenOperativo, siguientePaso } from './resumen-operativo.js';
import { guardarOrdenResumenOperativo, updMacro } from './mutators.js';

// updMacro sella el historial con el reloj real; las pruebas fijan «hoy», así
// que el cambio se fecha dentro del periodo para no depender del día en curso.
const moverFin = (data) => {
  const movido = updMacro('ma-1', { fin: '2026-10-10' }, { motivo: 'Lluvias' })(data);
  return { ...movido, macros: movido.macros.map((m) => (m.id === 'ma-1' ? { ...m, historial: m.historial.map((h) => ({ ...h, cuando: '2026-09-26T15:00:00.000Z' })) } : m)) };
};

const base = () => ({
  ajustes: { miResponsableId: 'r1' },
  responsables: [{ id: 'r1', nombre: 'Gonzalo', estado: 'activo' }],
  proyectos: [
    {
      id: 'p-1', nombre: 'Encuesta', codigo: 'E1', estado: 'ejecucion', deadline: '2026-10-30', fechaAprobacion: '2026-06-01',
      etapaEstudio: 'campo', etapas: [], riesgos: [], controles: [], controlHistorial: [],
      entregables: [{ id: 'en-1', nombre: 'Informe', fecha: '2026-10-05', estado: 'en_curso', macroId: null, transiciones: [{ de: 'pendiente', a: 'en_curso', fecha: '2026-09-25' }] }],
      historialEtapasEstudio: [{ id: 'm1', desde: 'precampo', hacia: 'campo', fecha: '2026-09-24' }],
    },
    {
      id: 'p-2', nombre: 'Diagnóstico', codigo: 'D1', estado: 'ejecucion', deadline: '2026-12-15', fechaAprobacion: '2026-06-01',
      etapaEstudio: 'inicio', etapas: [], riesgos: [], controles: [], controlHistorial: [], entregables: [],
    },
  ],
  macros: [{ id: 'ma-1', proyectoId: 'p-1', nombre: 'Campo', inicio: '2026-09-20', fin: '2026-10-08', estado: 'en_curso' }],
  micros: [],
  bitacora: [
    { id: 'b-1', tipo: 'reunion', reunionId: 'r-1', proyectoId: 'p-1', fecha: '2026-09-21', texto: '**Estado:** Campo arrancó bien' },
  ],
  eventos: [],
});

test('cuenta desde la última reunión de estatus anterior a hoy; sin reuniones, una semana', () => {
  assert.deepEqual(fechaDeReferencia(base(), '2026-09-28'), { desde: '2026-09-21', origen: 'reunion', reunionId: 'r-1' });
  assert.equal(fechaDeReferencia({ ...base(), bitacora: [] }, '2026-09-28').desde, '2026-09-21');
  assert.equal(fechaDeReferencia({ ...base(), bitacora: [] }, '2026-09-28').origen, 'semana');
});

test('por proyecto: frase, lo que pasó (con motivo), lo que viene y lo conversado', () => {
  const data = moverFin(base());
  const resumen = resumenOperativo(data, { hoy: '2026-09-28' });
  const encuesta = resumen.proyectos.find((p) => p.proyectoId === 'p-1');
  assert.match(encuesta.frase, /En campo, \d+ % de avance/);
  assert.match(encuesta.frase, /Cierra el 30 oct, en 32 días\./);
  const textos = encuesta.paso.items.map((h) => h.texto);
  assert.ok(textos.includes('Pasó a la etapa Campo'));
  assert.ok(textos.some((t) => t === 'Empezó el trabajo en «Informe»'));
  const movida = encuesta.paso.items.find((h) => h.tipo === 'fecha');
  assert.match(movida.texto, /Se movió «Campo»: fin del 8 oct al 10 oct/);
  assert.equal(movida.detalle, 'Motivo: Lluvias');
  assert.equal(encuesta.paso.conversado.texto, 'Campo arrancó bien');
  assert.deepEqual(encuesta.viene.items.map((i) => i.texto), ['Entrega de «Informe»', 'Termina «Campo»']);
  assert.match(resumen.apertura, /^Tienes 2 proyectos a tu cargo/);
});

test('orden: por fecha final, por etapa y el orden propio con los nuevos al final', () => {
  const proyectos = [
    { proyectoId: 'a', deadline: '2026-12-01', etapaEstudio: 'campo', salud: { puntaje: 90 } },
    { proyectoId: 'b', deadline: '2026-10-01', etapaEstudio: 'cierre', salud: { puntaje: 40 } },
    { proyectoId: 'c', deadline: '2026-11-01', etapaEstudio: 'inicio', salud: { puntaje: 70 } },
  ];
  const ids = (lista) => lista.map((p) => p.proyectoId);
  assert.deepEqual(ids(ordenarResumen(proyectos, 'atencion')), ['b', 'c', 'a']);
  assert.deepEqual(ids(ordenarResumen(proyectos, 'fecha')), ['b', 'c', 'a']);
  assert.deepEqual(ids(ordenarResumen(proyectos, 'etapa')), ['c', 'a', 'b']);
  assert.deepEqual(ids(ordenarResumen(proyectos, 'mio', ['a', 'c'])), ['a', 'c', 'b']);
});

test('el orden propio solo guarda proyectos que existen, sin repetir', () => {
  const data = guardarOrdenResumenOperativo(['p-2', 'x', 'p-2', 'p-1'])(base());
  assert.deepEqual(data.ajustes.ordenResumenOperativo, ['p-2', 'p-1']);
});

// Datos editados a mano o de versiones viejas: la vista no se cae ni dice
// «undefined», «NaN» ni fechas falsas.
test('datos rotos: sin excepciones ni textos vacíos o falsos', () => {
  const proy = (extra = {}) => ({ id: 'p', nombre: 'P', estado: 'ejecucion', deadline: '2026-10-30', etapaEstudio: 'campo', entregables: [], ...extra });
  const con = (extra = {}, datos = {}) => ({ proyectos: [proy(extra)], macros: [], micros: [], bitacora: [], ...datos });
  const casos = [
    con({ deadline: '' }), con({ deadline: null }), con({ deadline: '2026-13-40' }), con({ etapaEstudio: 'xyz' }),
    con({ nombre: undefined }),
    con({ entregables: [{ id: 'e', fecha: '2026-10-01', estado: 'pendiente' }] }),
    con({ entregables: [{ id: 'e', nombre: 'E', fecha: 'mal', estado: 'en_curso', transiciones: 'x' }] }),
    con({}, { macros: [{ id: 'm', proyectoId: 'p', inicio: '2026-09-30', fin: '2026-10-02', estado: 'pendiente' }] }),
    con({}, { micros: [{ id: 'u', proyectoId: 'p', nombre: 'U', fecha: '2026-02-31', dias: 'x', estado: 'pendiente' }] }),
    con({}, { macros: [{ id: 'm', proyectoId: 'p', nombre: 'M', inicio: '2026-09-01', fin: '2026-10-02', estado: 'pendiente', historial: [null, { cuando: 'x', cambios: 'y' }, { cambios: [{ campo: 'fin', de: 'a', a: 'b' }] }] }] }),
    con({ historialEtapasEstudio: [null, { hacia: 'campo' }, { hacia: 'zzz', fecha: '2026-09-26' }] }),
    con({}, { bitacora: [null, { tipo: 'reunion' }, { tipo: 'reunion', reunionId: 'r', proyectoId: 'p', fecha: '2026-09-21', texto: null }] }),
    con({}, { ajustes: { ordenResumenOperativo: 'x' } }),
    { proyectos: [proy()] },
    {},
  ];
  for (const data of casos) {
    for (const orden of ['atencion', 'fecha', 'etapa', 'mio']) {
      const resumen = resumenOperativo(data, { hoy: '2026-09-28', orden });
      const visible = [resumen.apertura, resumen.avanceDesde, ...resumen.proyectos.flatMap((p) => [
        p.nombre, p.frase, ...p.paso.items.map((h) => h.texto), ...p.viene.items.map((h) => h.texto), ...p.necesita.items.map((h) => h.texto),
      ])].join(' | ');
      assert.doesNotMatch(visible, /undefined|NaN|null|Invalid/);
    }
  }
  const [invalida] = resumenOperativo(con({ deadline: '2026-13-40' }), { hoy: '2026-09-28' }).proyectos;
  assert.match(invalida.frase, /Sin fecha final registrada/);
  const [sinEtapa] = resumenOperativo(con({ etapaEstudio: 'xyz' }), { hoy: '2026-09-28' }).proyectos;
  assert.match(sinEtapa.frase, /Etapa sin registrar/);
});

test('los finalizados no entran; los pausados van al final, marcados y fuera de la salud', () => {
  const data = { proyectos: [
    { id: 'a', nombre: 'A', estado: 'ejecucion', condicionOperativa: 'pausado', deadline: '2026-10-30', etapaEstudio: 'campo' },
    { id: 'b', nombre: 'B', estado: 'finalizado', deadline: '2026-10-30' },
    { id: 'c', nombre: 'C', estado: 'ejecucion', deadline: '2026-12-30', etapaEstudio: 'inicio' },
  ] };
  const resumen = resumenOperativo(data, { hoy: '2026-09-28' });
  assert.deepEqual(resumen.proyectos.map((p) => p.proyectoId), ['c', 'a']);
  const pausado = resumen.proyectos[1];
  assert.equal(pausado.salud.label, 'En pausa');
  assert.match(pausado.frase, /^Está en pausa\. En campo/);
  assert.doesNotMatch(pausado.frase, /Lo principal/);
  assert.equal(resumen.conteo.pausa, 1);
  assert.match(resumen.apertura, /1 va bien y 1 está en pausa$/);
  assert.equal(resumenOperativo({ proyectos: [data.proyectos[1]] }, { hoy: '2026-09-28' }).apertura, 'No tienes proyectos a tu cargo');
});

test('fecha de referencia: ignora la reunión de hoy, las futuras y las particulares', () => {
  const nota = (reunionId, fecha, extra = {}) => ({ id: `b-${reunionId}`, tipo: 'reunion', reunionId, proyectoId: 'p', fecha, texto: 'x', ...extra });
  const desde = (bitacora) => fechaDeReferencia({ bitacora }, '2026-09-28');
  assert.equal(desde([nota('r1', '2026-09-28'), nota('r0', '2026-09-21')]).desde, '2026-09-21');
  assert.equal(desde([nota('r2', '2026-10-05')]).origen, 'semana');
  assert.equal(desde([nota('r3', '2026-09-25', { titulo: 'Con el cliente' })]).origen, 'semana');
  assert.equal(desde([nota('r4', '2026-09-14'), nota('r5', '2026-09-24'), nota('r6', '2026-09-10')]).desde, '2026-09-24');
  assert.equal(desde([nota('r7', '2026-09-26', { titulo: 'Tema' }), nota('r8', '2026-09-19')]).desde, '2026-09-19');
});

test('fecha elegida: futura se acota a hoy, inválida vuelve a la última reunión', () => {
  const data = { proyectos: [], bitacora: [] };
  assert.equal(resumenOperativo(data, { hoy: '2026-09-28', desde: '2026-10-10' }).referencia.desde, '2026-09-28');
  assert.equal(resumenOperativo(data, { hoy: '2026-09-28', desde: '2026-02-31' }).referencia.origen, 'semana');
  assert.equal(resumenOperativo(data, { hoy: '2026-09-28', desde: '2026-09-01' }).referencia.origen, 'elegida');
});

test('frases: ambos con dos, sin esperado en pausa y detalle sin la salud', () => {
  const p = (id, extra) => ({ id, nombre: id, estado: 'ejecucion', deadline: '2026-12-30', etapaEstudio: 'campo', ...extra });
  assert.equal(resumenOperativo({ proyectos: [p('a'), p('b')] }, { hoy: '2026-09-28' }).apertura, 'Tienes 2 proyectos a tu cargo y ambos van bien');
  assert.equal(resumenOperativo({ proyectos: [p('a'), p('b'), p('c')] }, { hoy: '2026-09-28' }).apertura, 'Tienes 3 proyectos a tu cargo y todos van bien');
  const [solo] = resumenOperativo({ proyectos: [p('a')] }, { hoy: '2026-09-28' }).proyectos;
  assert.equal(solo.frase, `Va bien. ${solo.detalleFrase}`);
  assert.match(solo.detalleFrase, /^En campo, /);
  const salud = { nivelSalud: 'pausa', nivelSaludLabel: 'En pausa', avance: { real: 45, esperado: 60, brecha: 15 } };
  assert.doesNotMatch(fraseDeProyecto({ salud, proyecto: p('x'), hoy: '2026-09-28' }), /se esperaba/);
});

test('mi orden: ids de proyectos borrados se ignoran y los nuevos van al final', () => {
  const lista = [
    { proyectoId: 'a', deadline: '2026-12-01', salud: { puntaje: 90 } },
    { proyectoId: 'b', deadline: '2026-10-01', salud: { puntaje: 40 } },
    { proyectoId: 'nuevo', deadline: '2026-11-01', salud: { puntaje: 70 } },
  ];
  const orden = ordenarResumen(lista, 'mio', ['borrado', 'b', 'otro-borrado', 'a']).map((p) => p.proyectoId);
  assert.deepEqual(orden, ['b', 'a', 'nuevo']);
});

test('fechaValida: bisiestos, meses de 30 días y formatos incompletos', () => {
  const casos = { '2026-02-28': true, '2024-02-29': true, '2026-02-29': false, '2000-02-29': true, '1900-02-29': false, '2026-13-01': false, '2026-04-31': false, '2026-12-31': true, '2026-1-01': false, '': false };
  for (const [valor, esperado] of Object.entries(casos)) assert.equal(fechaValida(valor), esperado, valor);
  assert.equal(fechaValida(null), false);
});

// El Resumen no calcula su propia salud ni su propio avance: repite lo que
// dicen Estado y alertas (evaluarSaludCartera) y el resto de la app
// (progresoProyecto). Si alguno cambia, esta prueba avisa.
test('coherencia: misma salud y mismo avance que el resto de la app', async () => {
  const { evaluarSaludCartera } = await import('./project-health.js');
  const { progresoProyecto } = await import('./domain.js');
  const d = (n) => new Date(Date.UTC(2026, 7, 1) + n * 86400000).toISOString().slice(0, 10);
  const proyectos = [];
  const macros = [];
  for (let p = 0; p < 8; p++) {
    proyectos.push({ id: `p${p}`, nombre: `P${p}`, estado: 'ejecucion', condicionOperativa: p === 7 ? 'pausado' : 'operativo', deadline: d(40 + p * 9), etapaEstudio: 'campo', fechaAprobacion: '2026-06-01', etapas: [], riesgos: p === 3 ? [{ id: 'r', nivel: 'alto', estado: 'abierto' }] : [], controles: [], controlHistorial: [], entregables: [] });
    for (let m = 0; m < 5; m++) macros.push({ id: `p${p}m${m}`, proyectoId: `p${p}`, nombre: `M${m}`, inicio: d(m * 10), fin: d(m * 10 + 12), estado: m < p % 5 ? 'hecha' : m === p % 5 ? 'en_curso' : 'pendiente' });
  }
  const data = { proyectos, macros, micros: [], bitacora: [], eventos: [], responsables: [], ajustes: {} };
  const hoy = '2026-09-10';
  const cartera = new Map(evaluarSaludCartera(data, hoy).proyectos.map((p) => [p.proyectoId, p]));
  const resumen = resumenOperativo(data, { hoy });
  assert.equal(resumen.proyectos.length, 8);
  const avances = new Set();
  for (const p of resumen.proyectos) {
    assert.equal(p.salud.puntaje, cartera.get(p.proyectoId).puntaje, p.proyectoId);
    assert.equal(p.salud.avance.real, progresoProyecto(data, p.proyectoId), p.proyectoId);
    if (!p.enPausa) assert.equal(p.salud.label, cartera.get(p.proyectoId).nivelSaludLabel, p.proyectoId);
    avances.add(p.salud.avance.real);
  }
  assert.ok(avances.size > 3, 'la cartera de prueba debe tener avances distintos');
});

test('fecha final frente al plan aprobado: postergada, adelantada, sin plan', () => {
  const base = (deadline, fechaFinal) => ({ proyectos: [{ id: 'p', nombre: 'P', estado: 'ejecucion', deadline, etapaEstudio: 'campo', cronogramaBaseline: fechaFinal ? { fechaFinal, items: [] } : undefined }] });
  const leer = (data) => resumenOperativo(data, { hoy: '2026-09-28' }).proyectos[0].fechaFinal;
  assert.deepEqual(leer(base('2026-10-30', '2026-10-20')), { actual: '2026-10-30', aprobada: '2026-10-20', dias: 10 });
  assert.equal(leer(base('2026-10-15', '2026-10-20')).dias, -5);
  assert.deepEqual(leer(base('2026-10-30')), { actual: '2026-10-30', aprobada: null, dias: 0 });
  assert.equal(leer(base('2026-13-40', '2026-10-20')).dias, 0);
});

test('cada tipo de alerta de un proyecto tiene dónde resolverse', async () => {
  const { readFileSync } = await import('node:fs');
  const { destinoDeAlerta } = await import('./resumen-operativo.js');
  const fuente = readFileSync(new URL('./attention.js', import.meta.url), 'utf8');
  const tipos = [...new Set([...fuente.matchAll(/tipo: '([a-z-]+)'/g)].map((m) => m[1]))];
  assert.ok(tipos.length >= 10, 'se leyeron los tipos de alerta');
  // Las oportunidades no son de un proyecto: no aparecen en el Resumen.
  const sinDestino = tipos.filter((tipo) => tipo !== 'oportunidad' && !destinoDeAlerta(tipo, 'p-1'));
  assert.deepEqual(sinDestino, []);
  assert.deepEqual(destinoDeAlerta('entregable', 'p-1'), { ruta: '/proyectos/p-1/insumos-entregables', etiqueta: 'Ir a entregables' });
  assert.equal(destinoDeAlerta('inventado', 'p-1'), null);
});

test('cada proyecto trae su ícono y su color de identidad', () => {
  const [p] = resumenOperativo({ proyectos: [{ id: 'a', nombre: 'A', estado: 'ejecucion', deadline: '2026-12-01', icono: 'FlaskConical', color: '#7C3AED' }] }, { hoy: '2026-09-28' }).proyectos;
  assert.equal(p.icono, 'FlaskConical');
  assert.equal(p.color, '#7C3AED');
});

test('«Ir a …» lleva al elemento concreto y pide señalarlo al llegar', () => {
  const data = {
    proyectos: [{ id: 'p', nombre: 'P', estado: 'ejecucion', deadline: '2026-12-01', etapaEstudio: 'campo', fechaAprobacion: '2026-06-01',
      entregables: [{ id: 'en-1', nombre: 'Informe final', fecha: '2026-09-20', estado: 'pendiente' }] }],
    macros: [
      { id: 'ma-1', proyectoId: 'p', nombre: 'Campo', inicio: '2026-09-01', fin: '2026-09-10', estado: 'pendiente' },
      { id: 'ma-2', proyectoId: 'p', nombre: 'Piloto', inicio: '2026-08-20', fin: '2026-08-25', estado: 'pendiente' },
    ],
    micros: [], bitacora: [],
  };
  const [p] = resumenOperativo(data, { hoy: '2026-09-28' }).proyectos;
  const actividad = p.necesita.items.find((i) => i.destino?.destacar?.tipo === 'macro');
  assert.equal(actividad.destino.ruta, '/proyectos/p/plan-trabajo?actividad=macro%3Ama-2');
  assert.deepEqual(actividad.destino.destacar, { tipo: 'macro', id: 'ma-2', nombre: 'Piloto' });
  const entregable = p.necesita.items.find((i) => i.destino?.destacar?.tipo === 'entregable');
  assert.equal(entregable.destino.destacar.id, 'en-1');
  assert.equal(entregable.destino.destacar.nombre, 'Informe final');
});

test('con la sobrecarga como factor principal, el siguiente paso dice a quién y qué semana', () => {
  const data = { responsables: [{ id: 'r-1', nombre: 'Renzo' }] };
  const salud = {
    accionSiguiente: 'Consejo general.',
    principal: { id: 'capacidad' },
    capacidad: { pico: { responsableId: 'r-1', semana: '2026-10-12', exceso: 2.46 } },
  };
  assert.equal(siguientePaso(data, salud), 'Renzo tiene 2,5 días de más la semana del 12 oct: pasa actividades a quien tenga días libres o mueve las que pueden esperar.');
  assert.match(siguientePaso(data, { ...salud, capacidad: { pico: { ...salud.capacidad.pico, exceso: 1 } } }), /tiene 1 día de más/);
  // Con el proyecto, nombra lo que le toca esa semana (solo lo suyo, abierto y de esa semana).
  const conActividades = {
    ...data,
    macros: [
      { id: 'a', proyectoId: 'p-1', nombre: 'Campo', inicio: '2026-10-05', fin: '2026-10-20', responsableId: 'r-1', estado: 'en_curso' },
      { id: 'b', proyectoId: 'p-1', nombre: 'Hecha', inicio: '2026-10-12', fin: '2026-10-13', responsableId: 'r-1', estado: 'hecha' },
      { id: 'c', proyectoId: 'p-1', nombre: 'De otro', inicio: '2026-10-12', fin: '2026-10-13', responsableId: 'r-2', estado: 'pendiente' },
      { id: 'd', proyectoId: 'p-2', nombre: 'Otro proyecto', inicio: '2026-10-12', fin: '2026-10-13', responsableId: 'r-1', estado: 'pendiente' },
      { id: 'e', proyectoId: 'p-1', nombre: 'Después', inicio: '2026-10-19', fin: '2026-10-23', responsableId: 'r-1', estado: 'pendiente' },
    ],
    micros: [{ id: 'm', proyectoId: 'p-1', nombre: 'Piloto', fecha: '2026-10-16', dias: 2, responsableId: 'r-1', estado: 'pendiente' }],
  };
  assert.equal(siguientePaso(conActividades, salud, 'p-1'), 'Renzo tiene 2,5 días de más la semana del 12 oct; aquí le tocan «Campo» y «Piloto»: pasa actividades a quien tenga días libres o mueve las que pueden esperar.');
  assert.equal(siguientePaso({ ...conActividades, micros: [] }, salud, 'p-1'), 'Renzo tiene 2,5 días de más la semana del 12 oct; aquí le toca «Campo»: pásala a quien tenga días libres o muévela si puede esperar.');
  assert.match(siguientePaso(conActividades, salud, 'p-9'), /12 oct: pasa actividades/);
  // Otro factor principal, persona borrada o sin pico: el consejo general.
  assert.equal(siguientePaso(data, { ...salud, principal: { id: 'plazo' } }), 'Consejo general.');
  assert.equal(siguientePaso({ responsables: [] }, salud), 'Consejo general.');
  assert.equal(siguientePaso(data, { ...salud, capacidad: { pico: null } }), 'Consejo general.');
  assert.equal(siguientePaso({}, { accionSiguiente: 'Consejo general.', principal: null }), 'Consejo general.');
});

test('«Qué pasó» dice el motivo de una fecha pactada tal cual y ve la entrega suelta que se movió (U5)', () => {
  const data = moverFin(base());
  data.macros[0].historial = data.macros[0].historial.map((h) => ({ ...h, motivo: 'Acuerdo con el cliente: amplió el campo' }));
  data.proyectos[0].entregables[0].cambiosFecha = [{ de: '2026-10-05', a: '2026-10-12', fecha: '2026-09-26T15:00:00.000Z', motivo: 'Actualización de fechas pactadas' }];
  const encuesta = resumenOperativo(data, { hoy: '2026-09-28' }).proyectos.find((p) => p.proyectoId === 'p-1');
  const fechas = encuesta.paso.items.filter((h) => h.tipo === 'fecha');
  assert.deepEqual(fechas.map((h) => h.detalle).sort(), ['Actualización de fechas pactadas', 'Acuerdo con el cliente: amplió el campo']);
  assert.ok(fechas.some((h) => h.texto === 'Se movió la entrega de «Informe»: del 5 oct al 12 oct'));
});

test('«Qué pasó» dice cada estado del entregable con su frase, y el retroceso como vuelta', () => {
  const q = '«Informe»';
  const casos = [
    [{ de: 'pendiente', a: 'en_curso' }, 'Empezó el trabajo en «Informe»'],
    [{ de: 'en_curso', a: 'en_revision' }, '«Informe» se envió a revisión'],
    [{ de: 'en_revision', a: 'aprobado' }, 'Se aprobó «Informe»'],
    [{ de: 'aprobado', a: 'entregado' }, 'Se entregó «Informe»'],
    [{ de: 'en_curso', a: 'pendiente' }, '«Informe» volvió a pendiente'],
    [{ de: 'en_revision', a: 'en_curso' }, 'Se reabrió «Informe»'],
    [{ de: 'aprobado', a: 'en_revision' }, '«Informe» volvió a revisión'],
    [{ de: 'entregado', a: 'aprobado' }, 'Se deshizo la entrega de «Informe»'],
    [{ a: 'en_curso' }, 'Empezó el trabajo en «Informe»'],
    [{ de: 'x', a: 'raro' }, '«Informe» cambió de estado'],
  ];
  for (const [transicion, frase] of casos) assert.equal(fraseDeTransicion(q, transicion), frase);
  for (const [transicion] of casos) assert.doesNotMatch(fraseDeTransicion(q, transicion), /pasó a/);
});

test('la apertura resume todo lo que pasó en la cartera, no solo lo terminado', () => {
  const data = moverFin(base());
  data.proyectos[0].entregables.push(
    { id: 'en-2', nombre: 'Base', fecha: '2026-10-09', estado: 'entregado', transiciones: [{ de: 'aprobado', a: 'entregado', fecha: '2026-09-26' }] },
    { id: 'en-3', nombre: 'Guía', fecha: '2026-10-09', estado: 'en_revision', transiciones: [{ de: 'en_curso', a: 'en_revision', fecha: '2026-09-26' }] },
  );
  const { avanceDesde } = resumenOperativo(data, { hoy: '2026-09-28' });
  assert.equal(avanceDesde, 'Desde la reunión del 21 set: 1 entrega, 1 entregable enviado a revisión, 1 cambio en entregables, 1 cambio de etapa y 1 fecha movida');
  assert.equal(resumenOperativo({ ...base(), proyectos: base().proyectos.map((p) => ({ ...p, entregables: [], historialEtapasEstudio: [] })) }, { hoy: '2026-09-28' }).avanceDesde, null);
  // Sin reunión de estatus cuenta la última semana y lo dice así.
  assert.match(resumenOperativo({ ...data, bitacora: [] }, { hoy: '2026-09-28' }).avanceDesde, /^Desde el 21 set: /);
});

test('«Qué viene» dice las micros con verbo y su duración si ocupan dos días', () => {
  const data = base();
  data.micros = [
    { id: 'mi-1', proyectoId: 'p-1', macroId: 'ma-1', nombre: 'Piloto', fecha: '2026-09-29', dias: 1, estado: 'pendiente' },
    { id: 'mi-2', proyectoId: 'p-1', macroId: 'ma-1', nombre: 'Cuotas', fecha: '2026-10-01', dias: 2, estado: 'pendiente' },
  ];
  const textos = resumenOperativo(data, { hoy: '2026-09-28' }).proyectos.find((p) => p.proyectoId === 'p-1').viene.items.map((i) => i.texto);
  assert.ok(textos.includes('Se hace «Piloto»'));
  assert.ok(textos.includes('Se hace «Cuotas» (2 días)'));
  // Datos importados pueden traer otra duración: se dice la real, no «2».
  data.micros = [{ id: 'mi-3', proyectoId: 'p-1', macroId: 'ma-1', nombre: 'Larga', fecha: '2026-09-29', dias: 3, estado: 'pendiente' },
    { id: 'mi-4', proyectoId: 'p-1', macroId: 'ma-1', nombre: 'Rota', fecha: '2026-09-30', dias: 'x', estado: 'pendiente' }];
  const otros = resumenOperativo(data, { hoy: '2026-09-28' }).proyectos.find((p) => p.proyectoId === 'p-1').viene.items.map((i) => i.texto);
  assert.ok(otros.includes('Se hace «Larga» (3 días)'));
  assert.ok(otros.includes('Se hace «Rota»'));
});

test('las alertas con el plan de capacidad compartido son las mismas que sin él', async () => {
  const { calcularAtenciones } = await import('./attention.js');
  const { contextoCapacidad } = await import('./project-health.js');
  const { demoDataset } = await import('./demo-dataset.js');
  for (const hoy of ['2026-09-28', '2026-10-01', '2026-10-04']) {
    const demo = demoDataset({ hoy });
    const data = { ...demo, ajustes: { ...demo.ajustes, modulos: { equipo: true } } };
    const propio = calcularAtenciones(data, hoy);
    assert.ok(propio.some((item) => item.tipo === 'carga' || item.tipo === 'capacidad-futura'), 'la demo debe tener alertas de capacidad');
    assert.deepEqual(calcularAtenciones(data, hoy, { planCapacidad: contextoCapacidad(data, hoy) }), propio);
  }
});

test('cambiar el periodo o el orden reutiliza la salud y el plan sin cambiar el resultado', async () => {
  const { demoDataset } = await import('./demo-dataset.js');
  const hoy = '2026-09-28';
  const data = demoDataset({ hoy });
  const limpio = (opciones) => resumenOperativo(structuredClone(data), { hoy, ...opciones });
  for (const opciones of [{}, { desde: '2026-09-07' }, { orden: 'fecha' }, { desde: '2026-08-31', orden: 'etapa' }, {}]) {
    assert.deepEqual(resumenOperativo(data, { hoy, ...opciones }), limpio(opciones), JSON.stringify(opciones));
  }
  // Otro día u otros datos no reutilizan lo guardado.
  assert.deepEqual(resumenOperativo(data, { hoy: '2026-10-01' }), resumenOperativo(structuredClone(data), { hoy: '2026-10-01' }));
});

test('las fechas cercanas se dicen con palabras: ayer, hoy y mañana', async () => {
  const { fechaCercana } = await import('./resumen-operativo.js');
  assert.equal(fechaCercana('2026-09-29', '2026-09-29'), 'Hoy');
  assert.equal(fechaCercana('2026-09-28', '2026-09-29'), 'Ayer');
  assert.equal(fechaCercana('2026-09-30', '2026-09-29'), 'Mañana');
  assert.equal(fechaCercana('2026-10-01', '2026-09-29'), '1 oct');
  assert.equal(fechaCercana('2026-10-01', 'mal'), '1 oct');
  assert.equal(fechaCercana('', '2026-09-29'), '');
});

test('con la reunión de hoy ya registrada, la referencia es la anterior y lo dice', () => {
  const data = base();
  data.bitacora.push({ id: 'b-hoy', tipo: 'reunion', reunionId: 'r-hoy', proyectoId: 'p-1', fecha: '2026-09-28', texto: '**Estado:** Hoy se revisó el campo' });
  const referencia = fechaDeReferencia(data, '2026-09-28');
  assert.deepEqual(referencia, { desde: '2026-09-21', origen: 'reunion', reunionId: 'r-1', reunionHoy: true });
  const encuesta = resumenOperativo(data, { hoy: '2026-09-28' }).proyectos.find((p) => p.proyectoId === 'p-1');
  assert.equal(encuesta.paso.conversado.texto, 'Hoy se revisó el campo');
  assert.equal(fechaDeReferencia(base(), '2026-09-28').reunionHoy, undefined);
});

test('la demo con reunión (?demo=reunion) cuenta desde ella sin cambiar la salud; la de siempre no la trae', async () => {
  const { demoDataset } = await import('./demo-dataset.js');
  const hoy = '2026-09-29';
  const siempre = resumenOperativo(demoDataset({ hoy }), { hoy });
  const conReunion = resumenOperativo(demoDataset({ hoy, conReunion: true }), { hoy });
  assert.equal(siempre.referencia.origen, 'semana');
  assert.equal(conReunion.referencia.origen, 'reunion');
  assert.deepEqual(conReunion.proyectos.filter((p) => p.paso.conversado).map((p) => p.codigo).sort(), ['CLI-2026', 'SAT-2026']);
  assert.deepEqual(conReunion.proyectos.map((p) => [p.codigo, p.salud.puntaje]), siempre.proyectos.map((p) => [p.codigo, p.salud.puntaje]));
});

test('gruposDelResumen: mes de cierre o etapa, en el orden recibido', async () => {
  const { gruposDelResumen } = await import('./resumen-operativo.js');
  const hoy = '2026-09-28';
  const p = (id, deadline, etapaEstudio = 'campo') => ({ proyectoId: id, deadline, etapaEstudio });
  const porFecha = [p('a', '2026-09-01'), p('b', '2026-11-03'), p('c', '2026-11-20'), p('d', '2027-01-15'), p('e', null)];
  assert.deepEqual(
    gruposDelResumen(porFecha, 'fecha', hoy).map((g) => [g.titulo, g.proyectos.map((x) => x.proyectoId).join('')]),
    [['Fecha final vencida', 'a'], ['Cierran en noviembre', 'bc'], ['Cierran en enero de 2027', 'd'], ['Sin fecha final', 'e']],
  );
  const porEtapa = [p('a', null, 'inicio'), p('b', null, 'campo'), p('c', null, 'campo')];
  assert.deepEqual(gruposDelResumen(porEtapa, 'etapa', hoy).map((g) => g.proyectos.length), [1, 2]);
  assert.equal(gruposDelResumen(porFecha, 'atencion', hoy), null);
  assert.equal(gruposDelResumen(porFecha, 'mio', hoy), null);
});
