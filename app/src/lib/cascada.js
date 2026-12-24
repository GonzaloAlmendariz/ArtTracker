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
import { addDays, esDiaHabil, feriadosSet, hoyISO, rangoMicro } from './domain.js';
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
        const desde = (fin) => (MISMO_DIA.has(pred.actividad.momento) ? primerHabil(fin, feriados) : sumarHabiles(fin, 1, feriados));
        // Si el plan ya las tenía a la vez, se corre los mismos días que se
        // atrasó la anterior, igual que al moverla; el choque se avisa aparte.
        const aLaVez = nodo.inicio < desde(pred.fin);
        const puede = !aLaVez ? desde(p.fin)
          : p.fin > pred.fin ? sumarHabiles(nodo.inicio, habilesEntre(pred.fin, p.fin, feriados), feriados) : inicio;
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

// Lo que hay que pedir para que quede en esas fechas. Los días de una micro se
// cuentan de lunes a viernes (rangoMicro): si en medio cambia un feriado, para
// terminar ese día también cambia cuántos toma.
function paraQuedar({ kind }, inicio, fin) {
  if (kind !== 'micro') return { inicio, fin };
  let dias = 1;
  while (dias < 4 && rangoMicro({ fecha: inicio, dias }).fin < fin) dias += 1;
  return { fecha: inicio, dias };
}

// Lo que ya no llega a su fecha: clave → { inicio, fin, motivo, antes, causa,
// paso, firma }. `causa` es lo primero que hay que resolver; `antes`, la
// actividad que espera, si espera a otra. `paso`: su lugar en la cadena.
// `firma` identifica la causa: "Dejar la fecha" vale mientras no cambie.
export function fechasQueNoLlegan(data, proyectoId, hoy = hoyISO()) {
  const feriados = feriadosSet(data);
  const probables = fechasProbables(data, proyectoId, hoy);
  const salida = new Map();
  for (const [clave, p] of probables) {
    const { nodo } = p;
    if (nodo.hecha || p.fin <= nodo.fin) continue;
    const raiz = causaDe(probables, clave);
    if (!raiz) continue;
    const antes = p.motivo === nodo.predecesoraClave ? probables.get(p.motivo) ?? null : null;
    // Dónde quedaría si se mueve: termina ese día y dura lo mismo.
    let desde = p.inicio;
    if (nodo.kind === 'micro') {
      desde = p.fin;
      for (let quedan = nodo.duracion; quedan > 0;) { desde = addDays(desde, -1); if (esDiaHabil(desde, feriados)) quedan -= 1; }
    }
    let paso = 0;
    for (let x = p; x !== raiz && paso < probables.size; x = probables.get(x.nodo.predecesoraClave)) paso += 1;
    salida.set(clave, {
      inicio: p.inicio, fin: p.fin, motivo: antes ? 'predecesora' : p.motivo,
      antes: antes && { clave: antes.nodo.clave, nombre: antes.nodo.nombre, fin: antes.fin },
      causa: { clave: raiz.nodo.clave, nombre: raiz.nodo.nombre, motivo: raiz.motivo, fin: raiz.nodo.fin, espera: raiz.nodo.actividad.espera ?? null },
      mover: paraQuedar(nodo, desde, p.fin), oficial: nodo.oficial,
      paso, firma: `${raiz.nodo.clave}|${raiz.motivo}|${raiz.nodo.fin}|${nodo.fin}|${raiz.motivo === 'espera' ? raiz.nodo.actividad.espera.hasta ?? '' : ''}`,
    });
  }
  return salida;
}

// Vínculos que chocan: la actividad empieza antes de que termine la que espera.
// `puede`: las fechas que tendría si empezara después, con su misma duración.
// Lo ya hecho, de un lado o del otro, no choca con nada.
export function vinculosQueChocan(data, proyectoId) {
  const feriados = feriadosSet(data);
  const red = nodos(data, proyectoId, feriados);
  const salida = new Map();
  for (const nodo of red.values()) {
    const antes = nodo.predecesoraClave && nodo.predecesoraClave !== nodo.clave ? red.get(nodo.predecesoraClave) : null;
    if (!antes || nodo.hecha || antes.hecha) continue;
    const mismoDia = MISMO_DIA.has(antes.actividad.momento);
    if (mismoDia ? nodo.inicio >= antes.fin : nodo.inicio > antes.fin) continue;
    const inicio = mismoDia ? primerHabil(antes.fin, feriados) : sumarHabiles(antes.fin, 1, feriados);
    const fin = sumarHabiles(inicio, nodo.duracion, feriados);
    salida.set(nodo.clave, {
      clave: nodo.clave, kind: nodo.kind, id: nodo.id, nombre: nodo.nombre, inicio: nodo.inicio,
      antes: { clave: antes.clave, nombre: antes.nombre, fin: antes.fin },
      puede: { inicio, fin }, mover: paraQuedar(nodo, inicio, fin),
      firma: `${antes.clave}|${antes.fin}|${nodo.inicio}`,
    });
  }
  return salida;
}

// Avisos del cronograma que coordinación decidió dejar como están ("Dejar la
// fecha", "Está bien así"). Vuelven si cambia lo que los causó.
export const AVISOS_DEL_CRONOGRAMA = { fecha: fechasQueNoLlegan, vinculo: vinculosQueChocan };
export function avisosDelCronograma(data, proyectoId, aviso, hoy = hoyISO()) {
  const salida = new Map();
  for (const [clave, x] of AVISOS_DEL_CRONOGRAMA[aviso](data, proyectoId, hoy)) {
    const [kind, id] = clave.split(':');
    const actividad = lista(kind === 'macro' ? data?.macros : data?.micros).find((item) => item.id === id);
    if (actividad?.avisosDejados?.[aviso] !== x.firma) salida.set(clave, x);
  }
  return salida;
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
      salida.unshift({ clave: actual.nodo.clave, kind: actual.nodo.kind, id: actual.nodo.id, nombre: actual.nodo.nombre, inicio: actual.inicio, fin: actual.fin, mover: paraQuedar(actual.nodo, actual.inicio, actual.fin), oficial: actual.nodo.oficial });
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
