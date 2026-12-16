// Avance real (tanda 7 del plan del equipo): lo que de verdad se hizo, sin
// estimar. Una actividad avanza por lo que se marcó: hecha cuenta entero,
// sus pasos marcados cuentan su parte y una macro suma lo de sus micros.
// «En curso» sin pasos no suma nada: decir que algo empezó no es avance.
//
// Lecturas puras; nada aquí muta datos. Sirven al cronograma (barras que se
// llenan) y a «Tu espacio» (anillos de avance).
import { addDays, entregableCerrado, lunesDe, rangoMicro, responsablesDeActividad } from './domain.js';
import { progresoPasos } from './pasos.js';
import { estadoLlano, productoEsDe, proyectosEnMarcha } from './que-te-toca.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Fracción hecha de una micro o macro sin mirar sus hijas: 1 si está hecha,
// la de sus pasos si tiene, y null si no hay nada marcado que medir.
function fraccionPropia(actividad) {
  if (!actividad || actividad.noAplica) return null;
  if (actividad.estado === 'hecha') return 1;
  const { hechos, total } = progresoPasos(actividad);
  return total ? hechos / total : null;
}

// Fracción hecha de una actividad (0 a 1) o null si no hay cómo medirla.
// `micros`: las micros de la macro (si se omiten, se buscan en `data`).
export function fraccionDeActividad(actividad, kind = 'micro', { data = null, micros = null } = {}) {
  const propia = fraccionPropia(actividad);
  // Solo una macro hecha deja de mirar sus micros; sus pasos propios
  // completos no bastan si quedan micros abiertas.
  if (kind !== 'macro' || actividad?.estado === 'hecha') return propia;
  const hijas = (micros ?? lista(data?.micros).filter((m) => m.macroId === actividad?.id)).filter((m) => !m.noAplica);
  if (!hijas.length) return propia;
  // Con micros, la macro avanza por ellas; una micro sin nada marcado suma 0.
  const suma = hijas.reduce((s, m) => s + (fraccionPropia(m) ?? 0), 0);
  return suma / hijas.length;
}

// Porcentaje entero (0 a 100) o null.
export function avanceDeActividad(actividad, kind = 'micro', opciones = {}) {
  const f = fraccionDeActividad(actividad, kind, opciones);
  return f === null ? null : Math.round(Math.max(0, Math.min(1, f)) * 100);
}

// Lo que cabe dibujar dentro de una barra: solo lo que está a medio camino.
// Lo hecho ya se ve como hecho y lo que va en 0 no lleva relleno.
export const avanceParaBarra = (pct) => (pct === null || pct <= 0 || pct >= 100 ? null : pct);

// La semana (lunes a domingo) que contiene `hoy`.
export function semanaDe(hoy) {
  const desde = lunesDe(hoy);
  return { desde, hasta: addDays(desde, 6) };
}

// Avance de una persona para «Tu espacio»:
//   productos: los suyos en proyectos en marcha → listos, en revisión y total.
//   semana: sus actividades que terminan esta semana → hechas y total.
export function avanceDePersona(data, personaId, hoy) {
  const vacio = { productos: { listos: 0, enRevision: 0, total: 0 }, semana: { hechas: 0, total: 0, ...semanaDe(hoy) } };
  if (!personaId || !ISO.test(hoy ?? '')) return vacio;
  const enMarcha = proyectosEnMarcha(data);
  const ids = new Set(enMarcha.map((p) => p.id));

  const productos = { listos: 0, enRevision: 0, total: 0 };
  for (const p of enMarcha) {
    for (const e of lista(p.entregables)) {
      // Lo que ya no aplica no cuenta: ni se entregó ni queda por hacer.
      if (e.noAplica || !productoEsDe(data, e, personaId)) continue;
      productos.total += 1;
      if (entregableCerrado(e)) productos.listos += 1;
      else if (estadoLlano(e, hoy).tono === 'revision') productos.enRevision += 1;
    }
  }

  const { desde, hasta } = semanaDe(hoy);
  const semana = { hechas: 0, total: 0, desde, hasta };
  const actividades = [
    ...lista(data?.macros).map((a) => ({ a, fin: a.fin })),
    ...lista(data?.micros).map((a) => ({ a, fin: rangoMicro(a).fin })),
  ];
  for (const { a, fin } of actividades) {
    if (!ids.has(a.proyectoId) || a.noAplica || !ISO.test(fin ?? '')) continue;
    if (fin < desde || fin > hasta || !responsablesDeActividad(a).includes(personaId)) continue;
    semana.total += 1;
    if (a.estado === 'hecha') semana.hechas += 1;
  }
  return { productos, semana };
}
