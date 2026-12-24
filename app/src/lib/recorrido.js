// Recorrido por semanas (20 dic): el cronograma leído de arriba abajo, como
// una agenda. Cada semana dice qué fase corre, qué empieza, qué se revisa y
// qué se entrega, con quién lo hace. Es la lectura del teléfono; en pantallas
// grandes se elige junto al Gantt. Sin React: se prueba con node --test.
import { esEvento, fechaDeEntrega, lunesDe, rangoMicro, responsablesDeActividad, responsablesDeEntregable } from './domain.js';
import { estaVencida } from './estado-actividad.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const sumarDias = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// Orden dentro del día: lo que empieza va primero y lo que se entrega al final.
const ORDEN_TIPO = { empieza: 0, evento: 1, micro: 2, termina: 3, entrega: 4 };

// Lo que pasa en un proyecto, día por día. `filtro(actividad)` decide qué
// macros y micros entran (responsable, fuera de fecha); `ocultarHechas` deja
// fuera lo terminado.
export function hitosDelProyecto(data, proyecto, { filtro = () => true, ocultarHechas = false } = {}) {
  const fuera = (actividad) => (ocultarHechas && actividad?.estado === 'hecha') || !filtro(actividad);
  const macros = lista(data?.macros).filter((m) => m.proyectoId === proyecto.id);
  const micros = lista(data?.micros).filter((mi) => mi.proyectoId === proyecto.id && mi.fecha);
  const entregables = lista(proyecto.entregables);
  const etapas = lista(proyecto.etapas);
  const faseDe = (macro) => etapas.findIndex((e) => e.id === macro?.etapaId);
  const base = { proyectoId: proyecto.id };
  const hitos = [];
  for (const m of macros) {
    if (!m.inicio || !m.fin) continue;
    const propias = micros.filter((mi) => mi.macroId === m.id);
    const fase = faseDe(m);
    const deMacro = entregables.filter((e) => e.macroId === m.id && !e.microId && fechaDeEntrega(e));
    const entregas = () => {
      for (const entregable of deMacro) {
        hitos.push({ ...base, tipo: 'entrega', fecha: entregable.fecha, kind: 'entregable', id: entregable.id, nombre: entregable.nombre, quienes: responsablesDeEntregable(entregable).length ? responsablesDeEntregable(entregable) : responsablesDeActividad(m), estado: entregable.estado, noAplica: entregable.noAplica, fase });
      }
    };
    if (esEvento(m)) {
      if (!fuera(m)) entregas();
      if (!fuera(m)) hitos.push({ ...base, tipo: 'evento', fecha: m.inicio, espera: m.espera, kind: 'macro', id: m.id, nombre: m.nombre, quienes: responsablesDeActividad(m), estado: m.estado, fase });
      continue;
    }
    if (!fuera(m)) {
      hitos.push({ ...base, tipo: 'empieza', fecha: m.inicio, hasta: m.fin, kind: 'macro', id: m.id, nombre: m.nombre, quienes: responsablesDeActividad(m), estado: m.estado, fase });
      // Sin micros, el cierre de la macro es lo que se espera: su entregable o su
      // fin. Con micros, sus propias entregas también se leen.
      if (!propias.length && !deMacro.length) hitos.push({ ...base, tipo: 'termina', fecha: m.fin, espera: m.espera, kind: 'macro', id: m.id, nombre: m.nombre, quienes: responsablesDeActividad(m), estado: m.estado, fase });
      entregas();
    }
    for (const mi of propias) {
      if (fuera(mi)) continue;
      // Una micro con entregables se lee como sus entregas, todas.
      const deMicro = entregables.filter((e) => e.microId === mi.id && fechaDeEntrega(e));
      const fin = rangoMicro(mi).fin;
      if (!deMicro.length) hitos.push({ ...base, tipo: 'micro', fecha: mi.fecha, fin, espera: mi.espera, kind: 'micro', id: mi.id, nombre: mi.nombre, de: m.nombre, quienes: responsablesDeActividad(mi), estado: mi.estado, fase });
      for (const entregable of deMicro) {
        hitos.push({ ...base, tipo: 'entrega', fecha: entregable.fecha, kind: 'entregable', id: entregable.id, nombre: entregable.nombre, de: m.nombre, quienes: responsablesDeActividad(mi), estado: entregable.estado, noAplica: entregable.noAplica, fase });
      }
    }
  }
  // Micros sin macro y entregables sueltos con fecha.
  for (const mi of micros.filter((x) => !macros.some((m) => m.id === x.macroId))) {
    if (fuera(mi)) continue;
    hitos.push({ ...base, tipo: 'micro', fecha: mi.fecha, fin: rangoMicro(mi).fin, espera: mi.espera, kind: 'micro', id: mi.id, nombre: mi.nombre, quienes: responsablesDeActividad(mi), estado: mi.estado, fase: -1 });
  }
  for (const e of entregables.filter((x) => !x.macroId && !x.microId && fechaDeEntrega(x))) {
    if (ocultarHechas && ['entregado', 'aprobado'].includes(e.estado)) continue;
    // Los filtros (responsable, fuera de fecha) valen también para lo suelto.
    if (!filtro({ ...e, fecha: e.fecha, dias: 1, fin: e.fecha })) continue;
    hitos.push({ ...base, tipo: 'entrega', fecha: e.fecha, kind: 'entregable', id: e.id, nombre: e.nombre, quienes: responsablesDeEntregable(e), estado: e.estado, noAplica: e.noAplica, fase: -1 });
  }
  return hitos;
}

// Un renglón está vencido cuando pasó su último día y sigue abierto. Que algo
// empezara antes de hoy no lo vence: para eso está su fin.
export const hitoVencido = (hito, hoy) => hito.tipo !== 'empieza'
  && !['entregado', 'aprobado'].includes(hito.estado) && !hito.noAplica
  && estaVencida(hito, hito.fin ?? hito.fecha, hoy);

// Las semanas, de lunes a domingo, con sus hitos en orden y las fases que
// corren en cada una. `desde` recorta lo anterior (por defecto, nada).
export function recorridoPorSemanas(data, proyectos, opciones = {}) {
  const hitos = lista(proyectos).flatMap((p) => hitosDelProyecto(data, p, opciones)
    .map((h) => ({ ...h, proyecto: p })));
  hitos.sort((a, b) => a.fecha.localeCompare(b.fecha)
    || (ORDEN_TIPO[a.tipo] ?? 9) - (ORDEN_TIPO[b.tipo] ?? 9)
    || String(a.nombre).localeCompare(String(b.nombre)));
  const semanas = new Map();
  for (const h of hitos) {
    const lunes = lunesDe(h.fecha);
    if (!semanas.has(lunes)) semanas.set(lunes, { lunes, domingo: sumarDias(lunes, 6), hitos: [] });
    semanas.get(lunes).hitos.push(h);
  }
  return [...semanas.values()].map((semana) => ({
    ...semana,
    fases: lista(proyectos).flatMap((p) => lista(p.etapas)
      .map((etapa, indice) => ({ ...etapa, indice, proyectoId: p.id, proyecto: p }))
      .filter((etapa) => etapa.inicio && etapa.fin && etapa.inicio <= semana.domingo && etapa.fin >= semana.lunes)),
  }));
}

// Desde qué semana conviene abrir: la de hoy, o antes si quedó algo sin
// terminar atrás (un recorrido que empieza en hoy esconde lo atrasado).
export function semanaDeInicio(semanas, hoy) {
  const actual = lunesDe(hoy);
  const pendiente = semanas.find((s) => s.lunes < actual
    && s.hitos.some((h) => !['hecha', 'entregado', 'aprobado'].includes(h.estado)));
  return pendiente?.lunes ?? actual;
}
