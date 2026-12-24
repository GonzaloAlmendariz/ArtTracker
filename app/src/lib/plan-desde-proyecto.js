// Un plan a partir del de otro proyecto (dueño, 23 dic 2026): las mismas fases,
// macros, micros y entregables, repartidos en días hábiles entre el inicio y la
// fecha final nuevos. No lleva avances, notas ni archivos. Si no cabe, se dice
// cuántos días se pasa; el plan no se aprieta en silencio.
import { asignacionesDe, feriadosSet, macrosDe, microsDe, rangoMicro, responsablesDeActividad } from './domain.js';
import { habilesEntre, primerHabil, sumarHabiles } from './rondas.js';

const lista = (v) => (Array.isArray(v) ? v : []);

export const proyectosConPlan = (data, exceptoId) => data.proyectos
  .filter((p) => p.id !== exceptoId && macrosDe(data, p.id).some((m) => m.inicio && m.fin));

// Quien tenía una función en el otro proyecto pasa a quien la tiene en este; sin
// esa función, sigue la misma persona si está activa.
function traductorDePersonas(data, origenId, destinoId) {
  const activas = new Set(data.responsables.filter((r) => r.estado !== 'retirado').map((r) => r.id));
  const aqui = asignacionesDe(data, destinoId).filter((a) => activas.has(a.responsableId));
  return (id) => {
    if (aqui.some((a) => a.responsableId === id)) return id;
    const suyas = asignacionesDe(data, origenId).filter((a) => a.responsableId === id).map((a) => a.responsabilidad);
    return aqui.find((a) => suyas.includes(a.responsabilidad))?.responsableId ?? (activas.has(id) ? id : null);
  };
}

// { fases, macros: [{ id, nombre, inicio, fin, micros, entregables, sePasa }], fin, sePasa }
export function planDesdeProyecto(data, { origenId, destinoId, inicio, fin, sin = new Set() }) {
  const feriados = feriadosSet(data);
  const origen = data.proyectos.find((p) => p.id === origenId);
  const suyas = macrosDe(data, origenId).filter((m) => m.inicio && m.fin && !m.noAplica && !sin.has(m.id));
  if (!origen || !suyas.length || !inicio || !fin || fin < inicio) return null;
  const microsDeMacro = (id) => microsDe(data, origenId).filter((mi) => mi.macroId === id && mi.fecha && !mi.noAplica);
  const tramos = [...suyas.map((m) => [m.inicio, m.fin]), ...suyas.flatMap((m) => microsDeMacro(m.id)).map((mi) => { const r = rangoMicro(mi); return [r.inicio, r.fin]; })];
  const cero = primerHabil(tramos.map((t) => t[0]).sort()[0], feriados);
  // Lugar de un día en el plan de origen, contado en días hábiles.
  const lugar = (dia) => Math.max(0, habilesEntre(cero, primerHabil(dia, feriados), feriados));
  const largo = Math.max(...tramos.map((t) => lugar(t[1]))) + 1;
  const desde = primerHabil(inicio, feriados);
  const plazo = Math.max(1, habilesEntre(desde, fin, feriados) + 1);
  const dia = (n) => sumarHabiles(desde, n, feriados);
  // El último día del origen cae en el último del plazo, dure lo que dure la pieza.
  const correr = (i, dura, duraNueva) => (largo > dura ? Math.max(0, Math.round((i * (plazo - duraNueva)) / (largo - dura))) : 0);
  const persona = traductorDePersonas(data, origenId, destinoId);
  const quienes = (x) => [...new Set(responsablesDeActividad(x).map(persona).filter(Boolean))];
  const entregablesDe = (clave, id) => lista(origen.entregables).filter((e) => e[clave] === id && !e.noAplica && !e.avanceDe).map((e) => ({ nombre: e.nombre, clase: e.clase ?? null }));

  const puestas = [];
  for (const m of [...suyas].sort((a, b) => a.inicio.localeCompare(b.inicio))) {
    const a = lugar(m.inicio);
    const dura = Math.max(1, lugar(m.fin) - a + 1);
    const duraNueva = m.evento ? 1 : Math.max(1, Math.round((dura * plazo) / largo));
    let i = correr(a, dura, duraNueva);
    // Lo que esperaba a otra macro sigue empezando después de ella.
    const previa = puestas.find((x) => m.predecesoraClave === `macro:${x.id}`);
    if (previa && lugar(previa.origen.fin) < a) i = Math.max(i, previa.b + 1);
    const micros = [];
    for (const mi of microsDeMacro(m.id).sort((x, y) => x.fecha.localeCompare(y.fecha))) {
      const r = rangoMicro(mi);
      const ma = lugar(r.inicio);
      const d = mi.dias || 1;
      let j = Math.max(i, correr(ma, d, d));
      const antes = micros.at(-1);
      if (antes && antes.finOrigen < ma) j = Math.max(j, antes.b + 1);
      else if (antes) j = Math.max(j, antes.a);
      micros.push({ id: mi.id, nombre: mi.nombre, dias: d, a: j, b: j + d - 1, finOrigen: lugar(r.fin), quienes: quienes(mi), entregables: entregablesDe('microId', mi.id) });
    }
    const b = Math.max(i + duraNueva - 1, ...micros.map((x) => x.b));
    puestas.push({ id: m.id, origen: m, a: i, b, micros, quienes: quienes(m), entregables: micros.length ? [] : entregablesDe('macroId', m.id) });
  }
  const macros = puestas.sort((x, y) => x.a - y.a || x.b - y.b).map((x) => ({
    id: x.id, nombre: x.origen.nombre, etapaId: x.origen.etapaId ?? null, evento: Boolean(x.origen.evento),
    inicio: dia(x.a), fin: dia(x.b), quienes: x.quienes, entregables: x.entregables, sePasa: x.b >= plazo,
    micros: x.micros.map((mi) => ({ id: mi.id, nombre: mi.nombre, fecha: dia(mi.a), dias: mi.dias, fin: dia(mi.b), quienes: mi.quienes, entregables: mi.entregables })),
  }));
  const fases = lista(origen.etapas).map((e) => {
    const dentro = macros.filter((m) => m.etapaId === e.id);
    return dentro.length && { id: e.id, nombre: e.nombre, inicio: dentro.map((m) => m.inicio).sort()[0], fin: dentro.map((m) => m.fin).sort().at(-1) };
  }).filter(Boolean);
  return { fases, macros, fin: macros.map((m) => m.fin).sort().at(-1), sePasa: Math.max(0, Math.max(...puestas.map((x) => x.b)) - plazo + 1) };
}

// Las mismas operaciones con que se crea cada pieza a mano, en un solo lote.
export function pedidosDelPlan(plan, proyectoId) {
  const pedidos = [];
  const pedir = (op, args) => pedidos.push({ op, args }) - 1;
  const fases = new Map(plan.fases.map((e) => [e.id, pedir('fase.definir', { proyectoId, nombre: e.nombre, inicio: e.inicio, fin: e.fin })]));
  const entregar = (padre, cosas) => cosas.forEach((e) => pedir('entregable.crear', { proyectoId, nombre: e.nombre, ...padre, ...(e.clase ? { clase: e.clase } : {}) }));
  for (const m of plan.macros) {
    const macro = pedir('macro.crear', {
      proyectoId, nombre: m.nombre, inicio: m.inicio, fin: m.fin, responsableIds: m.quienes,
      ...(fases.has(m.etapaId) ? { etapaId: { $creado: fases.get(m.etapaId) } } : {}),
      ...(m.evento && m.inicio === m.fin ? { evento: true } : {}),
    });
    entregar({ macroId: { $creado: macro } }, m.entregables);
    for (const mi of m.micros) {
      const micro = pedir('micro.crear', { macroId: { $creado: macro }, nombre: mi.nombre, fecha: mi.fecha, dias: mi.dias, responsableIds: mi.quienes });
      entregar({ microId: { $creado: micro } }, mi.entregables);
    }
  }
  return pedidos;
}
