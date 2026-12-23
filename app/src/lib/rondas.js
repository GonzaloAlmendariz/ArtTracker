// Rondas que empiezan cuando llega la data (C4 de
// docs/producto/plan-esperas-plazos-y-rondas.md, decisión del dueño 2026-10-02: copiar
// la ronda anterior). En AGENCIA cada mes llega una base nueva y sobre ella se
// llama, se limpia, se codifica y se llena la bitácora; el calendario no lo
// marca la fecha sino la llegada. Al llegar el insumo se abre la ronda: una
// macro con las mismas micros que la anterior (pasos, duraciones, desfases y
// responsables), con fechas desde el día de llegada.
//
// Los desfases se cuentan en días de trabajo: ninguna fecha propuesta cae en
// fin de semana ni en feriado (dueño, 23 dic 2026). La duración de una micro ya
// puesta sigue en días de lunes a viernes (rangoMicro). Sin `feriados`, valen
// los nacionales.
import { addDays, esDiaHabil, feriadosSet, primerDiaHabil, rangoMicro, responsablesDeActividad } from './domain.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);

// Primer día hábil desde `fecha` (la misma si ya lo es).
export const primerHabil = primerDiaHabil;
// Días hábiles de `desde` a `hasta` (0 si es el mismo día; negativo si antes).
export function habilesEntre(desde, hasta, feriados) {
  if (desde === hasta) return 0;
  const signo = hasta > desde ? 1 : -1;
  let dia = desde;
  let cuenta = 0;
  while (dia !== hasta) {
    dia = addDays(dia, signo);
    if (esDiaHabil(dia, feriados)) cuenta += signo;
  }
  return cuenta;
}
export function sumarHabiles(fecha, n, feriados) {
  let dia = primerHabil(fecha, feriados);
  let restantes = n;
  while (restantes > 0) {
    dia = addDays(dia, 1);
    if (esDiaHabil(dia, feriados)) restantes -= 1;
  }
  return dia;
}

// Las rondas ya abiertas de un proyecto, de la última a la primera.
export function rondasDelProyecto(data, proyectoId) {
  return lista(data?.macros)
    .filter((macro) => macro.proyectoId === proyectoId && macro.ronda?.numero)
    .sort((a, b) => b.ronda.numero - a.ronda.numero || String(b.inicio).localeCompare(String(a.inicio)));
}

// La macro que sirve de molde: la última ronda abierta o, si no hay, la
// macro con micros más reciente del proyecto.
export function rondaBase(data, proyectoId) {
  const rondas = rondasDelProyecto(data, proyectoId);
  if (rondas.length) return rondas[0];
  const conMicros = new Set(lista(data?.micros).map((micro) => micro.macroId));
  return lista(data?.macros)
    .filter((macro) => macro.proyectoId === proyectoId && conMicros.has(macro.id))
    .sort((a, b) => String(b.inicio).localeCompare(String(a.inicio)))[0] ?? null;
}

export function siguienteNumero(data, proyectoId) {
  const rondas = rondasDelProyecto(data, proyectoId);
  return rondas.length ? rondas[0].ronda.numero + 1 : 1;
}

const MES = new Intl.DateTimeFormat('es-PE', { month: 'long', timeZone: 'UTC' });
export const nombreDeRonda = (numero, llegada) => `Ronda ${numero}, ${MES.format(new Date(`${llegada}T12:00:00Z`)).toLowerCase()}`;

// El plan de la ronda nueva: la macro y sus micros con fechas desde la
// llegada. La macro dura lo mismo en días hábiles que la base, o lo que pidan
// sus micros si se extienden más.
export function planDeRonda(data, macroBaseId, llegada) {
  const base = lista(data?.macros).find((macro) => macro.id === macroBaseId);
  if (!base || !llegada) return null;
  const feriados = feriadosSet(data);
  const inicio = primerHabil(llegada, feriados);
  const micros = lista(data?.micros)
    .filter((micro) => micro.macroId === base.id && micro.fecha)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || String(a.nombre).localeCompare(String(b.nombre)))
    .map((micro) => {
      const desfase = Math.max(0, habilesEntre(primerHabil(base.inicio, feriados), primerHabil(micro.fecha, feriados), feriados));
      const fecha = sumarHabiles(inicio, desfase, feriados);
      return {
        baseId: micro.id, nombre: micro.nombre, fecha, dias: micro.dias ?? 1,
        responsableIds: responsablesDeActividad(micro),
        ...(micro.esfuerzoPorResponsable ? { esfuerzoPorResponsable: micro.esfuerzoPorResponsable } : {}),
        ...(micro.momento ? { momento: micro.momento } : {}),
        fin: rangoMicro({ fecha, dias: micro.dias ?? 1 }).fin,
      };
    });
  const duracion = Math.max(0, habilesEntre(primerHabil(base.inicio, feriados), primerHabil(base.fin, feriados), feriados));
  const finBase = sumarHabiles(inicio, duracion, feriados);
  const fin = micros.reduce((max, micro) => (micro.fin > max ? micro.fin : max), finBase);
  return {
    base, inicio, fin, micros,
    responsableIds: responsablesDeActividad(base),
    etapaId: base.etapaId ?? null,
  };
}
