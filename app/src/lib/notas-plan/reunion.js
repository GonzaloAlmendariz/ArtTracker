// La reunión de estatus sobre el plan: qué fechas tenía cada actividad en la
// reunión anterior y qué cambió desde entonces. Sale del historial de cada
// actividad y de lo que dijeron las notas; no se guarda nada aparte.
import { textoPlano } from '../bitacora-format.js';
import { lineasDeDecision } from '../decisiones.js';
import { rangoMicro } from '../domain.js';
import { conComillasRectas } from '../motivo-cambio.js';
import { sesionesDeEstatus, sesionesDeReunion } from '../reuniones.js';
import { equipoDeLaReunion, proyectosDelRecorrido } from '../reunion-estatus.js';
import { proyectosOperativos } from '../project-lifecycle.js';
import { claveActividadCronograma } from '../schedule-critical.js';
import { diaLocal } from './detras.js';
import { deIso } from './dias.js';

const lista = (v) => (Array.isArray(v) ? v : []);

// La reunión de estatus anterior a `fecha`, sin contar la que se está llevando.
export function reunionAnterior(data, { id = null, fecha }) {
  return sesionesDeEstatus(data).find((s) => s.id !== id && s.fecha <= fecha) ?? null;
}

// Una reunión abierta: su fecha, la anterior, los proyectos en su orden y los
// que ya tienen nota. Se recorren los que lleva el equipo de uno; los que aún
// no empiezan y los de otros equipos quedan al final, por si hacen falta.
export function reunionEnCurso(data, { id = null, hoy }) {
  const sesion = id ? sesionesDeEstatus(data).find((s) => s.id === id) ?? null : null;
  const fecha = sesion?.fecha ?? hoy;
  const { enMarcha, porEmpezar, otros } = proyectosDelRecorrido(data, { equipo: equipoDeLaReunion(data), hoy });
  return {
    id, fecha, anterior: reunionAnterior(data, { id, fecha }),
    orden: [...enMarcha, ...porEmpezar, ...otros].map((p) => p.id),
    enMarcha: enMarcha.map((p) => p.id),
    conNota: new Set(sesion?.proyectoIds ?? []),
  };
}

// Una reunión sobre un tema: recorre solo sus proyectos, en el orden en que se
// marcaron, y no se compara con la anterior. `propuesta`: { titulo, fecha,
// proyectoIds } mientras no tenga ninguna nota.
export function reunionParticularEnCurso(data, { id, propuesta }) {
  const sesion = sesionesDeReunion(data).find((s) => s.id === id) ?? null;
  const vigentes = new Set(proyectosOperativos(data?.proyectos).map((p) => p.id));
  const orden = [...new Set([...lista(propuesta?.proyectoIds), ...lista(sesion?.proyectoIds)])].filter((x) => vigentes.has(x));
  return {
    id, titulo: sesion?.titulo ?? propuesta?.titulo ?? '', fecha: sesion?.fecha ?? propuesta?.fecha, anterior: null,
    orden, enMarcha: orden, solo: new Set(orden), conNota: new Set(sesion?.proyectoIds ?? []),
    escrito: lista(sesion?.notas).map((n) => n.texto).join('\n'),
  };
}

// Lo que pasó el mismo día de la reunión ya era parte de ella.
const deLaSesion = (sesion) => {
  const notas = new Set(sesion.notas.map((n) => n.id));
  return (h) => h.origen?.reunionId === sesion.id || notas.has(h.origen?.entradaId);
};
const despuesDe = (sesion) => {
  const suya = deLaSesion(sesion);
  return (h) => diaLocal(h.cuando) > sesion.fecha && !suya(h);
};

// Las actividades que hoy no están como en `sesion`: Map(clave -> { kind,
// nombre, a, b, hecho, ahora: { a, b, hecho }, motivo, guardado }), con días como
// número. `guardado`: cuándo se movió por última vez.
// `sin`: una reunión que se está llevando, o qué entradas del historial no
// cuentan; "ahora" es como estaba antes de ellas.
export function planEntonces(data, proyectoId, sesion, { sin = null } = {}) {
  const salida = new Map();
  if (!sesion) return salida;
  const despues = despuesDe(sesion);
  const enCurso = typeof sin === 'function' ? sin : sin ? deLaSesion(sin) : () => false;
  const mirar = (kind, actividad, rango) => {
    const antes = { ...actividad };
    const alEmpezar = { ...actividad };
    const vistos = new Set();
    const ahoraMismo = new Set();
    let motivo = '';
    let guardado = null;
    for (const h of lista(actividad.historial).filter(despues)) {
      for (const c of lista(h.cambios)) {
        if (ahoraMismo.has(c.campo)) continue;
        if (enCurso(h)) { ahoraMismo.add(c.campo); alEmpezar[c.campo] = c.de; if (!vistos.has(c.campo)) antes[c.campo] = c.de; continue; }
        if (!vistos.has(c.campo)) { vistos.add(c.campo); antes[c.campo] = c.de; }
        if (!['fin', 'fecha', 'inicio', 'dias'].includes(c.campo)) continue;
        guardado = h.cuando;
        if (h.motivo && c.campo !== 'dias') motivo = conComillasRectas(h.motivo);
      }
    }
    if (!vistos.size) return;
    const punto = (x) => { const { inicio, fin } = rango(x); return inicio && fin ? { a: deIso(inicio), b: deIso(fin), hecho: x.estado === 'hecha' } : null; };
    const [era, ahora] = [punto(antes), punto(alEmpezar)];
    if (!era || !ahora || (era.a === ahora.a && era.b === ahora.b && era.hecho === ahora.hecho)) return;
    salida.set(claveActividadCronograma(kind, actividad.id), { kind, id: actividad.id, nombre: actividad.nombre, macroId: actividad.macroId ?? null, ...era, ahora, motivo, guardado });
  };
  for (const m of lista(data?.macros)) if (m.proyectoId === proyectoId) mirar('macro', m, (x) => ({ inicio: x.inicio, fin: x.fin }));
  for (const m of lista(data?.micros)) if (m.proyectoId === proyectoId) mirar('micro', m, rangoMicro);
  return salida;
}

// Lo decidido en una nota, se haya escrito con el plan al lado o antes de él.
export function decisionesDeNota(nota) {
  const delPlan = lista(nota.plan).filter((c) => c.que === 'decision' && c.nombre).map((c) => c.nombre);
  if (delPlan.length) return delPlan;
  const dichas = lineasDeDecision(nota.texto).map((d) => d.texto);
  if (dichas.length || nota.tipo !== 'decision') return dichas;
  return [textoPlano(nota.texto).split('\n').find((l) => l.trim())?.trim()].filter(Boolean);
}

// Lo que cambió en un proyecto desde la reunión, con lo más importante
// primero: { cambios: [{ que, nombre, de, a }], notas, fin, corrida }.
// `cambios` se lee con `rotuloDeCambio`, como lo que guarda una nota. Con `sin`
// (la reunión de hoy) no cuentan los que se acaban de acordar en ella.
const peso = (c) => (PESO[c.que] ?? 9) + (c.kind === 'micro' ? 0.5 : 0);
const PESO = { fecha: 0, hecha: 1, llego: 2, decision: 3, riesgo: 4, quizas: 4, sin_riesgo: 4, abierta: 4, en_espera: 4, espera: 5, pendiente: 6 };
// Lo que se corrió por la misma razón la dice una vez.
export const sinMotivoRepetido = (cambios) => cambios.map((c, i) => {
  if (!c.motivo || cambios.findIndex((x) => x.motivo === c.motivo) === i) return c;
  const { motivo: _m, ...resto } = c;
  return resto;
});

// Lo que terminó o cambió de fecha en el plan, a partir de `planEntonces`.
export function cambiosDelPlan(movidas, { aIso, dif }) {
  const cambios = [];
  const macrosMovidas = new Set([...movidas.values()].filter((x) => x.kind === 'macro' && x.ahora.b !== x.b).map((x) => x.id));
  for (const x of movidas.values()) {
    if (x.ahora.hecho && !x.hecho) cambios.push({ que: 'hecha', kind: x.kind, nombre: x.nombre });
    // Una micro que se corrió con su macro ya está dicha en la macro.
    else if (x.ahora.b !== x.b && !macrosMovidas.has(x.macroId)) cambios.push({ que: 'fecha', kind: x.kind, id: x.id, nombre: x.nombre, guardado: x.guardado, de: aIso(x.b), a: aIso(x.ahora.b), corrida: dif(x.b, x.ahora.b), ...(x.motivo ? { motivo: x.motivo } : {}) });
  }
  return cambios;
}

export function cambiosDesdeReunion(data, proyectoId, sesion, { aIso, dif, sin = null }) {
  const antes = planEntonces(data, proyectoId, sesion);
  const cambios = cambiosDelPlan(sin ? planEntonces(data, proyectoId, sesion, { sin }) : antes, { aIso, dif });
  const notas = lista(data?.bitacora).filter((n) => n.proyectoId === proyectoId && n.reunionId !== sesion?.id && (!sin || n.reunionId !== sin.id) && (!sesion || n.fecha >= sesion.fecha))
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  for (const n of sesion ? notas : []) {
    for (const c of lista(n.plan)) if (['llego', 'riesgo', 'sin_riesgo', 'quizas', 'espera', 'pendiente', 'abierta', 'en_espera'].includes(c.que)) cambios.push(c);
    for (const texto of decisionesDeNota(n)) cambios.push({ que: 'decision', texto });
  }
  const macros = lista(data?.macros).filter((m) => m.proyectoId === proyectoId && m.fin);
  const fin = Math.max(-Infinity, ...macros.map((m) => deIso(m.fin)));
  const finAntes = Math.max(-Infinity, ...macros.map((m) => antes.get(claveActividadCronograma('macro', m.id))?.b ?? deIso(m.fin)));
  return {
    cambios: cambios.sort((x, y) => peso(x) - peso(y) || Math.abs(y.corrida ?? 0) - Math.abs(x.corrida ?? 0)),
    notas: sesion ? notas.length : 0,
    fin: Number.isFinite(fin) ? fin : null,
    corrida: Number.isFinite(fin) && fin !== finAntes ? dif(finAntes, fin) : 0,
  };
}
