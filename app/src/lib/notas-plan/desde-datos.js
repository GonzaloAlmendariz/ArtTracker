// El plan de un proyecto de ArtTracker en la forma plana que usan el lector y
// la vista de escribir: actividades con fechas en días, lo que se espera de
// alguien de fuera y los pendientes.
import { mapaDeNombres } from './nombres-aprendidos.js';
import { feriadosSet, rangoMicro, responsablesDeActividad } from '../domain.js';
import { claveActividadCronograma } from '../schedule-critical.js';
import { actividadAbierta, esperaActiva } from '../esperas.js';
import { esOficial } from '../cronograma-oficial.js';
import { seguimientoDelCliente } from '../con-el-cliente.js';
import { cicloDe } from '../revision.js';
import { proyectoOperativo } from '../project-lifecycle.js';
import { nombreCorto, responsablesActivos } from '../team-management.js';
import { formas } from './verbos.js';
import { nor } from './palabras.js';
import { NO_ES_NOMBRE } from './personas.js';
import { aIso, deIso, dow } from './dias.js';
import { movidaPorNotas } from './ya-se-dijo.js';
import { nombreHablado, sinAclaracion } from './actividades.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const DIAS_DE_LO_HECHO = 45;

// Días en que se trabaja: sin fines de semana, sin los feriados del equipo y
// sin los nacionales, aunque nadie los haya cargado en Ajustes.
export function calendarioDe(data) {
  const feriados = feriadosSet(data);
  return (n) => dow(n) % 6 !== 0 && !feriados.has(aIso(n));
}

// Las personas del equipo como se escriben: "Rosa", "Rosa Vega" y, si hay dos
// con el mismo nombre, "Rosa V." El nombre solo queda para quien trabaja en el
// proyecto; si trabajan las dos, hay que decir el apellido.
export function personasDe(data, proyectoId) {
  const activas = responsablesActivos(data);
  const primero = (r) => nor(String(r.nombre ?? '').trim()).split(/\s+/)[0] ?? '';
  const enProyecto = new Set([...lista(data?.macros), ...lista(data?.micros)]
    .filter((a) => a.proyectoId === proyectoId)
    .flatMap(responsablesDeActividad));
  return activas.filter((r) => primero(r)).map((r) => {
    const n = nombreCorto(r, activas);
    const iguales = activas.filter((x) => primero(x) === primero(r));
    const soloElla = iguales.length === 1
      || (enProyecto.has(r.id) && iguales.filter((x) => enProyecto.has(x.id)).length === 1);
    const partes = nor(r.nombre).trim().split(/\s+/);
    const como = [partes.join(' '), partes.slice(0, 2).join(' '), nor(n), nor(n).replace(/\.$/, ''), ...(soloElla ? [partes[0]] : [])];
    return { id: r.id, n, nombre: String(r.nombre), como: [...new Set(como)].sort((a, b) => b.length - a.length) };
  });
}

// Cómo se nombra un proyecto en un renglón propio: código, nombre, alias, y el
// cliente o la primera palabra si ningún otro proyecto los comparte.
export function aliasDe(proyecto, todos) {
  const cortos = (p) => [p.cliente, String(p.codigo ?? '').split(/[-_\s]/)[0], String(p.nombre ?? '').split(/\s+/)[0]]
    .map((x) => nor(String(x ?? '').trim())).filter((x) => x.length > 2);
  const deOtros = new Set(todos.filter((p) => p.id !== proyecto.id).flatMap(cortos));
  return [...new Set([
    ...[proyecto.codigo, proyecto.nombre, proyecto.alias, proyecto.nombreCorto, ...lista(proyecto.aliases)].map((x) => nor(String(x ?? '').trim())),
    ...cortos(proyecto).filter((x) => !deOtros.has(x)),
  ])].filter((x) => x.length > 1);
}

// "Envío a Rosa", "Comentarios de la CONTRALORÍA": gente de fuera que el plan
// ya nombra.
const deFueraEnNombre = (nombre) => [...String(nombre ?? '').matchAll(/\s(?:a|al|de|del|para)\s+(?:la\s+|el\s+)?(\p{Lu}[\p{L}]{2,})(?![\p{L}])/gu)].map((m) => m[1]).filter((w) => !NO_ES_NOMBRE.has(nor(w)));

// Los entregables como se nombran en una nota (R35, 25 dic). `revisa`: espera el
// visto bueno de quien coordina; `conforme`, el del cliente.
const entregablesDelPlan = (proyecto) => lista(proyecto.entregables).filter((e) => e.nombre && !e.noAplica && !e.conformidad?.en).map((e) => ({
  id: `ent:${e.id}`, ref: e.id, n: e.nombre, v: e.fecha && !e.porDefinir ? deIso(e.fecha) : null,
  t: e.microId ? claveActividadCronograma('micro', e.microId) : e.macroId ? claveActividadCronograma('macro', e.macroId) : null,
  entregado: ['entregado', 'aprobado'].includes(e.estado),
  revisa: ['listo', 'revision'].includes(cicloDe(e).fase),
  conforme: seguimientoDelCliente(e)?.clave === 'cliente',
}));

export function planDeProyecto(data, proyectoId, { hoy }) {
  const proyecto = lista(data?.proyectos).find((p) => p.id === proyectoId);
  if (!proyecto) return null;
  const personas = personasDe(data, proyectoId);
  const nombreDe = new Map(personas.map((p) => [p.id, p.n]));
  const quienes = (actividad) => responsablesDeActividad(actividad).map((id) => nombreDe.get(id)).filter(Boolean);
  const macros = lista(data.macros).filter((m) => m.proyectoId === proyectoId && m.inicio && m.fin);
  const micros = lista(data.micros).filter((m) => m.proyectoId === proyectoId && m.fecha);
  // Lo que se entrega al cliente: se puede correr, pero no se adelanta solo.
  const fijas = new Set(lista(proyecto.entregables).filter((x) => x.clase === 'cliente').map((x) => x.macroId));
  const prefijos = new Map();
  for (const m of macros) {
    const antes = nor(m.nombre).split(/\s*:\s+/);
    if (antes.length > 1) prefijos.set(antes[0], (prefijos.get(antes[0]) ?? 0) + 1);
  }
  const repetidos = new Set([...prefijos].filter(([, veces]) => veces > 1).map(([p]) => p));

  const comun = (kind, a, inicio, fin) => {
    const r = quienes(a);
    return {
      // `n` es el nombre, y el único que se muestra o se escribe; `c`, cómo se le
      // dice al hablar, solo sirve para reconocerla.
      id: claveActividadCronograma(kind, a.id), kind, ref: a.id, n: a.nombre, c: nombreHablado(a.nombre, repetidos),
      a: deIso(inicio), b: deIso(fin), r: r[0] ?? null, rs: r,
      tras: a.predecesoraClave ?? null,
      hecho: a.estado === 'hecha' ? deIso(fin) : null,
      empezo: a.estado === 'en_curso',
      movidas: movidaPorNotas(kind, a, hoy),
      abierta: actividadAbierta(a) ? a.espera.que : null,
      espera: esperaActiva(a) && !actividadAbierta(a) ? { de: a.espera.de ?? '', q: a.espera.que ?? '', v: a.espera.hasta ? deIso(a.espera.hasta) : null } : null,
    };
  };
  const t = macros
    .map((m) => ({
      ...comun('macro', m, m.inicio, m.fin), madre: null,
      unDia: m.inicio === m.fin, hito: m.inicio === m.fin, conHora: Boolean(m.horaInicio),
      entrega: fijas.has(m.id),
      fija: fijas.has(m.id) || esOficial(m, { proyecto, kind: 'macro' }),
    }))
    .sort((x, y) => x.a - y.a || x.b - y.b);
  const p = [];
  for (const m of micros) {
    const { inicio, fin } = rangoMicro(m);
    const madre = m.macroId ? claveActividadCronograma('macro', m.macroId) : null;
    const primera = nor(m.nombre).match(/^[a-zñ]+/)?.[0] ?? '';
    // "Revisar los duplicados" es un pendiente; "Borrador", un paso del plan.
    if (formas(primera).some((f) => f.t === 'i')) {
      const r = quienes(m);
      p.push({
        id: claveActividadCronograma('micro', m.id), ref: m.id, tipo: 'micro', madre, n: m.nombre, r: r[0] ?? null, rs: r,
        a: deIso(inicio), v: deIso(fin), fin: m.estado === 'hecha' ? deIso(fin) : null,
      });
    } else t.push({ ...comun('micro', m, inicio, fin), madre, unDia: inicio === fin, hito: false, conHora: false });
  }
  const e = lista(proyecto.insumos)
    .filter((i) => i.estado !== 'recibido')
    .map((i) => ({ id: `insumo:${i.id}`, ref: i.id, tipo: 'insumo', de: sinAclaracion(i.de), n: i.nombre, v: i.esperadoPara ? deIso(i.esperadoPara) : null, a: null }));
  for (const [kind, items] of [['macro', macros], ['micro', micros]]) {
    for (const x of items) {
      if (!esperaActiva(x) || actividadAbierta(x)) continue;
      e.push({
        id: `espera:${claveActividadCronograma(kind, x.id)}`, ref: x.id, kind, tipo: 'espera', de: sinAclaracion(x.espera.de), deQuien: x.espera.de ?? '', n: x.espera.que || x.nombre,
        v: x.espera.hasta ? deIso(x.espera.hasta) : null, a: x.espera.desde ? deIso(x.espera.desde) : null,
      });
    }
  }
  const nuestros = new Set(personas.flatMap((x) => x.como.flatMap((n) => n.split(' '))));
  const fuera = [...new Set([
    proyecto.cliente, ...e.map((x) => x.de), ...[...macros, ...micros].flatMap((x) => deFueraEnNombre(x.nombre)),
  ].map((x) => String(x ?? '').trim()).filter((x) => x.length > 1 && !nuestros.has(nor(x))))];

  return {
    nombres: mapaDeNombres(data, proyectoId),
    id: proyecto.id, n: proyecto.nombre, c: proyecto.codigo || proyecto.nombre, final: proyecto.deadline ? deIso(proyecto.deadline) : null, fuera, personas, cliente: String(proyecto.cliente ?? '').trim(),
    alias: aliasDe(proyecto, lista(data.proyectos).filter(proyectoOperativo)),
    t: t.filter((x) => !x.hecho || x.b > hoy - DIAS_DE_LO_HECHO),
    e,
    ent: entregablesDelPlan(proyecto),
    citas: lista(data.eventos).filter((x) => x.fecha && x.proyectoId === proyectoId && x.estado !== 'cancelado').map((x) => ({ v: deIso(x.fecha), hora: x.horaInicio || null })),
    p: p.filter((x) => !x.fin || x.fin > hoy - 7),
  };
}
