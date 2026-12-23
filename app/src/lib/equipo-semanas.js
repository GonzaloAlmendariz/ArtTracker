// Cada persona con sus próximas semanas (23 dic 2026): en qué proyectos está y
// cuándo, para verlo de un vistazo en Equipo. Una fila por proyecto; se juntan
// las actividades que se siguen o se cruzan. Solo días de trabajo (lunes a
// viernes). Lecturas puras, sin React.
import {
  addDays, diasLaborables, diffDays, entregableCerrado, esfuerzoDeActividadPersona, factorDeEsfuerzo, feriadosSet, lunesDe,
  rangoMicro, responsablesDeActividad, responsablesDeEntregable,
} from './domain.js';
import { proyectosEnMarcha } from './que-te-toca.js';
import { plazoVigente } from './revision.js';

const lista = (v) => (Array.isArray(v) ? v : []);

// Día de trabajo dentro de la ventana: 0 es el lunes de la primera semana. El
// fin de semana cuenta como el borde: al empezar, el lunes que sigue; al
// terminar, el viernes anterior.
export function columnaDe(iso, inicio, borde = 'inicio') {
  const dias = diffDays(inicio, iso);
  const semana = Math.floor(dias / 7);
  const enSemana = dias - semana * 7;
  if (enSemana < 5) return semana * 5 + enSemana;
  return borde === 'inicio' ? (semana + 1) * 5 : semana * 5 + 4;
}

export function actividadesAbiertasDe(data, personaId) {
  const enMarcha = new Map(proyectosEnMarcha(data).map((p) => [p.id, p]));
  return [
    ...lista(data?.macros).map((a) => ({ kind: 'macro', a, inicio: a.inicio, fin: a.fin })),
    ...lista(data?.micros).map((a) => ({ kind: 'micro', a, ...rangoMicro(a) })),
  ].filter((x) => x.a.estado !== 'hecha' && enMarcha.has(x.a.proyectoId) && x.inicio && x.fin
    && responsablesDeActividad(x.a).includes(personaId))
    .map((x) => ({ ...x, proyecto: enMarcha.get(x.a.proyectoId) }));
}

export function semanasDePersona(data, personaId, { hoy, semanas = 4 }) {
  const inicio = lunesDe(hoy);
  const fin = addDays(inicio, semanas * 7 - 1);
  const total = semanas * 5;
  const porProyecto = new Map();
  const de = (p) => {
    if (!porProyecto.has(p.id)) porProyecto.set(p.id, { proyecto: p, tramos: [], entregas: [], actividades: [] });
    return porProyecto.get(p.id);
  };
  const abiertas = actividadesAbiertasDe(data, personaId);
  let atrasadas = 0;
  let despues = 0;
  for (const x of abiertas) {
    if (x.fin < hoy) { atrasadas += 1; continue; }
    if (x.inicio > fin) { despues += 1; continue; }
    const desde = Math.max(0, columnaDe(x.inicio, inicio));
    const hasta = Math.min(total - 1, columnaDe(x.fin, inicio, 'fin'));
    if (desde > hasta) continue; // cae entera en un fin de semana
    const fila = de(x.proyecto);
    fila.tramos.push({ desde, hasta, viene: x.inicio < inicio, sigue: x.fin > fin });
    fila.actividades.push({ kind: x.kind, id: x.a.id, nombre: x.a.nombre, inicio: x.inicio, fin: x.fin });
  }
  for (const p of proyectosEnMarcha(data)) {
    for (const e of lista(p.entregables)) {
      if (!e || entregableCerrado(e) || !responsablesDeEntregable(e).includes(personaId)) continue;
      // El plazo que corre: en revisión no hay ninguno, así que no es atraso.
      const fecha = plazoVigente(e)?.fecha;
      if (!fecha) continue;
      if (fecha < hoy) { atrasadas += 1; continue; }
      if (fecha <= fin) de(p).entregas.push({ id: e.id, nombre: e.nombre, fecha, columna: columnaDe(fecha, inicio, 'fin') });
    }
  }
  const filas = [...porProyecto.values()].map((f) => {
    const juntos = [];
    for (const t of f.tramos.sort((a, b) => a.desde - b.desde || a.hasta - b.hasta)) {
      const previo = juntos.at(-1);
      if (previo && t.desde <= previo.hasta + 1) {
        previo.hasta = Math.max(previo.hasta, t.hasta);
        previo.viene ||= t.viene;
        previo.sigue ||= t.sigue;
      } else juntos.push({ ...t });
    }
    f.actividades.sort((a, b) => a.inicio.localeCompare(b.inicio));
    return { ...f, tramos: juntos };
  }).sort((a, b) => (a.tramos[0]?.desde ?? a.entregas[0]?.columna ?? 99) - (b.tramos[0]?.desde ?? b.entregas[0]?.columna ?? 99)
    || a.proyecto.nombre.localeCompare(b.proyecto.nombre, 'es'));
  return { filas, abiertas: abiertas.length, atrasadas, despues };
}

// La semana en curso, día por día: qué actividades tiene abiertas cada día y
// cuánto pesan (el mismo peso que la carga semanal).
export function diasDeLaSemana(data, personaId, hoy) {
  const lunes = lunesDe(hoy);
  const feriados = feriadosSet(data);
  const abiertas = actividadesAbiertasDe(data, personaId);
  return Array.from({ length: 5 }, (_, i) => {
    const dia = addDays(lunes, i);
    const feriado = diasLaborables(dia, dia, feriados).length === 0;
    const suyas = feriado ? [] : abiertas.filter((x) => x.inicio <= dia && x.fin >= dia);
    return {
      dia, feriado, esHoy: dia === hoy,
      carga: suyas.reduce((n, x) => n + factorDeEsfuerzo(esfuerzoDeActividadPersona(x.a, personaId)), 0),
      actividades: suyas.map((x) => ({ id: `${x.kind}:${x.a.id}`, nombre: x.a.nombre, proyecto: x.proyecto })),
    };
  });
}

// De esta semana: lo que la cruza y lo que ya debía terminar. Lo demás espera.
export function esDeEstaSemana({ inicio, fin }, hoy) {
  return Boolean(inicio) && inicio <= addDays(lunesDe(hoy), 6);
}

// Las cifras de arriba en Esta semana: quién va pasado, quién tiene espacio y
// cuánto ya debía terminar. `cargas`: [{ dias, capacidad }] de quien se mide.
export function resumenCarga(cargas, abiertas, hoy) {
  return {
    sobre: cargas.filter((c) => c.dias > c.capacidad).length,
    conEspacio: cargas.filter((c) => c.dias < c.capacidad).length,
    vencidas: new Set(abiertas.filter((x) => x.fin < hoy).map((x) => `${x.kind}:${x.a.id}`)).size,
  };
}

// Lo primero que se quiere saber de alguien (23 dic 2026): su próxima entrega,
// aunque caiga después de las cuatro semanas que se dibujan.
export function proximaEntregaDe(data, personaId, hoy) {
  return proyectosEnMarcha(data).flatMap((p) => lista(p.entregables)
    .filter((e) => e && !entregableCerrado(e) && responsablesDeEntregable(e).includes(personaId))
    .map((e) => ({ id: e.id, nombre: e.nombre, fecha: plazoVigente(e)?.fecha, proyecto: p })))
    .filter((e) => e.fecha && e.fecha >= hoy)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre, 'es'))[0] ?? null;
}

// Su función en cada proyecto en marcha, solo donde tiene una.
export function funcionesDePersona(data, personaId) {
  return proyectosEnMarcha(data).map((proyecto) => ({
    proyecto,
    funciones: [...new Set(lista(proyecto.asignaciones).filter((a) => a?.responsableId === personaId).map((a) => a.responsabilidad))],
  })).filter((f) => f.funciones.length);
}
