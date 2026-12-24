// Cadenas con fecha fija al final (C2 de docs/producto/plan-esperas-plazos-y-rondas.md,
// decisión del dueño 2026-10-02: avisar con el margen que queda y ofrecer
// «Mover a continuación» para lo interno; lo oficial pide motivo).
//
// Fechas probables, sin tocar el plan: si una actividad está vencida termina
// hoy como pronto; si espera a alguien de fuera, cuando llegue la respuesta
// (su plazo, o hoy si no tiene). Desde ahí se empujan sus sucesoras en días
// hábiles, como en la dependencia del cronograma (fin a inicio). Si la
// predecesora vence a primera hora o al mediodía, la sucesora puede empezar
// ese mismo día.
import { feriadosSet, hoyISO, rangoMicro } from './domain.js';
import { claveActividadCronograma } from './schedule-critical.js';
import { esperaActiva } from './esperas.js';
import { esOficial } from './cronograma-oficial.js';
import { proyectoFinalizado } from './project-lifecycle.js';
import { habilesEntre, primerHabil, sumarHabiles } from './rondas.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const MISMO_DIA = new Set(['primera_hora', 'mediodia']);

function nodos(data, proyectoId, feriados) {
  const proyecto = lista(data?.proyectos).find((item) => item.id === proyectoId) ?? null;
  const salida = new Map();
  for (const [kind, coleccion] of [['macro', data?.macros], ['micro', data?.micros]]) {
    for (const actividad of lista(coleccion)) {
      if (actividad.proyectoId !== proyectoId) continue;
      const rango = kind === 'micro' ? rangoMicro(actividad) : { inicio: actividad.inicio, fin: actividad.fin };
      if (!rango.inicio || !rango.fin) continue;
      const clave = claveActividadCronograma(kind, actividad.id);
      const entregaAlCliente = lista(proyecto?.entregables).some((e) => e.clase === 'cliente'
        && (kind === 'micro' ? e.microId === actividad.id : e.macroId === actividad.id));
      salida.set(clave, {
        clave, kind, id: actividad.id, nombre: actividad.nombre, actividad,
        inicio: rango.inicio, fin: rango.fin,
        duracion: Math.max(0, habilesEntre(primerHabil(rango.inicio, feriados), primerHabil(rango.fin, feriados), feriados)),
        predecesoraClave: actividad.predecesoraClave ?? null,
        hecha: actividad.estado === 'hecha',
        // Lo que no se mueve solo: lo pactado, un evento o una entrega al cliente.
        fija: esOficial(actividad, { proyecto, kind }) || actividad.evento === true || entregaAlCliente,
        oficial: esOficial(actividad, { proyecto, kind }),
      });
    }
  }
  return salida;
}

// Fecha probable de cada actividad del proyecto: { inicio, fin, motivo }.
// `motivo` dice por qué se corre: 'vencida', 'espera' o la clave de la
// predecesora que la empuja.
export function fechasProbables(data, proyectoId, hoy = hoyISO()) {
  const feriados = feriadosSet(data);
  const red = nodos(data, proyectoId, feriados);
  const memo = new Map();
  const visitando = new Set();
  const calcular = (clave) => {
    if (memo.has(clave)) return memo.get(clave);
    const nodo = red.get(clave);
    if (!nodo || visitando.has(clave)) return null;
    visitando.add(clave);
    let inicio = nodo.inicio;
    let motivo = null;
    const pred = nodo.predecesoraClave ? red.get(nodo.predecesoraClave) : null;
    if (pred && !nodo.hecha) {
      const p = calcular(pred.clave);
      if (p && !pred.hecha) {
        const puede = MISMO_DIA.has(pred.actividad.momento) ? primerHabil(p.fin, feriados) : sumarHabiles(p.fin, 1, feriados);
        if (puede > inicio) { inicio = puede; motivo = pred.clave; }
      }
    }
    let fin = inicio === nodo.inicio ? nodo.fin : sumarHabiles(inicio, nodo.duracion, feriados);
    if (!nodo.hecha) {
      if (esperaActiva(nodo.actividad)) {
        const llega = nodo.actividad.espera.hasta && nodo.actividad.espera.hasta > hoy ? nodo.actividad.espera.hasta : hoy;
        if (llega > fin) { fin = primerHabil(llega, feriados); motivo ??= 'espera'; }
      } else if (fin < hoy) {
        fin = primerHabil(hoy, feriados);
        motivo ??= 'vencida';
      }
    }
    const resultado = { inicio, fin, motivo, nodo };
    visitando.delete(clave);
    memo.set(clave, resultado);
    return resultado;
  };
  for (const clave of red.keys()) calcular(clave);
  return memo;
}

// La causa, siguiendo la cadena hacia atrás: la primera actividad vencida o
// en espera cuya fecha probable ya no es la planificada. Aunque todavía no
// empuje a nadie, deja a la fecha fija con el margen justo.
function causaDe(probables, clave) {
  let actual = probables.get(clave);
  const vistos = new Set();
  while (actual && !vistos.has(actual.nodo.clave)) {
    vistos.add(actual.nodo.clave);
    if (actual.motivo === 'vencida' || actual.motivo === 'espera') return actual;
    actual = actual.nodo.predecesoraClave ? probables.get(actual.nodo.predecesoraClave) : null;
  }
  return null;
}

// Riesgos de cascada de un proyecto: cada fecha fija (oficial, evento o
// entrega al cliente) que una cadena atrasada alcanza o deja sin margen.
// `margen`: días hábiles que quedan (0 = sin margen, negativo = se pasa).
export function riesgosDeCascada(data, proyectoId, hoy = hoyISO()) {
  const feriados = feriadosSet(data);
  const probables = fechasProbables(data, proyectoId, hoy);
  const riesgos = [];
  for (const [clave, p] of probables) {
    const { nodo } = p;
    if (nodo.hecha || !nodo.fija || !nodo.predecesoraClave) continue;
    const causa = causaDe(probables, nodo.predecesoraClave);
    if (!causa) continue;
    const pred = probables.get(nodo.predecesoraClave);
    const puede = MISMO_DIA.has(pred.nodo.actividad.momento) ? primerHabil(pred.fin, feriados) : sumarHabiles(pred.fin, 1, feriados);
    const margen = habilesEntre(puede, nodo.inicio, feriados);
    if (margen > 0) continue;
    riesgos.push({
      clave, kind: nodo.kind, id: nodo.id, nombre: nodo.nombre, inicio: nodo.inicio, margen,
      causa: { clave: causa.nodo.clave, kind: causa.nodo.kind, id: causa.nodo.id, nombre: causa.nodo.nombre, motivo: causa.motivo, fin: causa.fin, espera: causa.nodo.actividad.espera ?? null },
      // Lo interno de la cadena que se puede mover a continuación.
      porMover: cadenaPorMover(probables, nodo.predecesoraClave),
    });
  }
  return riesgos.sort((a, b) => a.margen - b.margen || a.inicio.localeCompare(b.inicio));
}

// Las actividades de la cadena (hasta la causa) cuya fecha probable ya no es
// la planificada.
function cadenaPorMover(probables, clave) {
  const salida = [];
  let actual = probables.get(clave);
  const vistos = new Set();
  while (actual && !vistos.has(actual.nodo.clave)) {
    vistos.add(actual.nodo.clave);
    if (!actual.nodo.hecha && actual.inicio !== actual.nodo.inicio) {
      salida.unshift({ clave: actual.nodo.clave, kind: actual.nodo.kind, id: actual.nodo.id, nombre: actual.nodo.nombre, inicio: actual.inicio, fin: actual.fin, oficial: actual.nodo.oficial });
    }
    actual = actual.nodo.predecesoraClave ? probables.get(actual.nodo.predecesoraClave) : null;
  }
  return salida;
}

export function riesgosDeCascadaCartera(data, hoy = hoyISO()) {
  return lista(data?.proyectos)
    .filter((proyecto) => !proyectoFinalizado(proyecto))
    .flatMap((proyecto) => riesgosDeCascada(data, proyecto.id, hoy).map((riesgo) => ({ ...riesgo, proyectoId: proyecto.id })));
}
