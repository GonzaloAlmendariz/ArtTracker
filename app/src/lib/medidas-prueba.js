// Medidas de la prueba con el equipo (tanda 7; plan v1 › «Cómo saber si la
// prueba funcionó»). Se fijan antes de empezar y salen solas del registro de
// actividad y de los datos, sin preguntar a nadie:
//
//   1. Entran por su cuenta al menos tres días por semana (entradas «visita»
//      que escribe el servidor la primera vez al día que abren su vista).
//   2. Envían por la app las versiones de lo suyo, no por correo: rondas con
//      remitente (enviadas desde la app) frente a rondas sin remitente
//      (coordinación las registró a mano al recibirlas por otro lado).
//   3. Atienden las observaciones dentro del plazo de corrección.
//   4. Cuánto tardan las revisiones de coordinación (se mide, sin meta).
//
// Lógica pura. `actividad` es la lista de GET /api/actividad; los instantes
// se leen en hora de Lima.
import { addDays, lunesDe, responsablesDeActividad } from './domain.js';
import { diaEnZona } from './operaciones/reloj.js';
import { leerEspacio } from './espacio.js';
import { productoEsDe } from './que-te-toca.js';

export const META_DIAS_POR_SEMANA = 3;
export const META_PROPORCION = 0.8; // «casi siempre»: 8 de cada 10

const lista = (v) => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const diaDe = (instante) => {
  const fecha = new Date(instante ?? '');
  return Number.isNaN(fecha.getTime()) ? null : diaEnZona(fecha);
};
const dentro = (dia, desde, hasta) => Boolean(dia) && dia >= desde && dia <= hasta;

// Las semanas (lunes a domingo) que tocan el rango. `completa`: la semana
// entera cae dentro del rango y ya terminó (no se juzga una semana a medias).
export function semanasDelRango(desde, hasta, hoy = hasta) {
  if (!ISO.test(desde ?? '') || !ISO.test(hasta ?? '') || desde > hasta) return [];
  const semanas = [];
  for (let lunes = lunesDe(desde); lunes <= hasta; lunes = addDays(lunes, 7)) {
    const domingo = addDays(lunes, 6);
    // `enCurso`: todavía no termina; si no está completa y ya terminó, el
    // rango la tomó a medias.
    semanas.push({ desde: lunes, hasta: domingo, completa: lunes >= desde && domingo <= hasta && domingo < hoy, enCurso: domingo >= hoy });
  }
  return semanas;
}

// Quiénes se miden: las personas en prueba (Ajustes del espacio) que siguen
// activas; sin ninguna marcada, nadie.
export function personasEnPrueba(data) {
  const ids = new Set(leerEspacio(data).personasPrueba);
  return lista(data?.responsables).filter((r) => ids.has(r.id) && r.estado !== 'retirado');
}

function visitasDe(actividad, personaId, semanas) {
  const dias = new Set(lista(actividad)
    .filter((e) => e?.accion === 'visita' && e?.quien?.personaId === personaId)
    .map((e) => diaDe(e.en))
    .filter(Boolean));
  const porSemana = semanas.map((s) => ({ ...s, dias: [...dias].filter((d) => dentro(d, s.desde, s.hasta)).length }));
  const juzgadas = porSemana.filter((s) => s.completa);
  return {
    porSemana,
    meta: META_DIAS_POR_SEMANA,
    // Sin ninguna semana completa todavía, la medida queda «por ver».
    cumple: juzgadas.length ? juzgadas.every((s) => s.dias >= META_DIAS_POR_SEMANA) : null,
  };
}

// Las rondas de lo que la persona tiene a cargo, con su producto.
function rondasDe(data, personaId) {
  const salida = [];
  for (const p of lista(data?.proyectos)) {
    for (const e of lista(p.entregables)) {
      if (!productoEsDe(data, e, personaId)) continue;
      for (const r of lista(e.rondas)) salida.push({ proyecto: p, entregable: e, ronda: r });
    }
  }
  return salida;
}

function versionesDe(rondas, personaId, desde, hasta) {
  const delRango = rondas.filter(({ ronda }) => dentro(diaDe(ronda.enviadoEn), desde, hasta));
  const porApp = delRango.filter(({ ronda }) => ronda.enviadoPor === personaId).length;
  const aMano = delRango.filter(({ ronda }) => !ronda.enviadoPor).length;
  const total = porApp + aMano;
  return { porApp, aMano, total, meta: META_PROPORCION, cumple: total ? porApp / total >= META_PROPORCION : null };
}

// Una observación cuenta cuando su plazo ya pasó o ya se marcó atendida:
// a tiempo si se marcó (o se confirmó) a más tardar el día del plazo.
function observacionesDe(rondas, desde, hasta, hoy) {
  let aTiempo = 0;
  let fuera = 0;
  let enCurso = 0;
  for (const { ronda } of rondas) {
    if (ronda.resultado !== 'comentarios' || !ISO.test(ronda.plazoCorreccion ?? '')) continue;
    if (!dentro(diaDe(ronda.cerradaEn ?? ronda.enviadoEn), desde, hasta)) continue;
    for (const o of lista(ronda.observaciones)) {
      const marcada = diaDe(o.atendidaEn);
      if (marcada) {
        if (marcada <= ronda.plazoCorreccion) aTiempo += 1;
        else fuera += 1;
      } else if (o.estado === 'resuelta') {
        aTiempo += 1; // coordinación la dio por resuelta sin marca del equipo
      } else if (ronda.plazoCorreccion < hoy) {
        fuera += 1;
      } else {
        enCurso += 1;
      }
    }
  }
  const total = aTiempo + fuera;
  return { aTiempo, fuera, enCurso, meta: META_PROPORCION, cumple: total ? aTiempo / total >= META_PROPORCION : null };
}

// Días (con decimales) entre dos instantes.
const diasEntre = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
const mediana = (valores) => {
  if (!valores.length) return null;
  const orden = [...valores].sort((x, y) => x - y);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2;
};

// Revisiones de coordinación sobre lo de las personas en prueba: desde que
// llegó la versión hasta que se cerró (visto bueno u observaciones).
function revisionesDe(rondasPorPersona, desde, hasta) {
  const vistas = new Set();
  const tiempos = [];
  for (const { entregable, ronda } of rondasPorPersona) {
    const clave = `${entregable.id}:${ronda.n ?? ronda.enviadoEn}`;
    if (vistas.has(clave) || !ronda.resultado || !ronda.cerradaEn) continue;
    vistas.add(clave);
    if (!dentro(diaDe(ronda.cerradaEn), desde, hasta)) continue;
    const dias = diasEntre(ronda.enviadoEn, ronda.cerradaEn);
    if (Number.isFinite(dias) && dias >= 0) tiempos.push(dias);
  }
  const med = mediana(tiempos);
  return { cerradas: tiempos.length, medianaDias: med === null ? null : Math.round(med * 10) / 10 };
}

// Lo que tiene a cargo cada persona: para decir «sin productos todavía».
const tieneTrabajo = (data, personaId) => lista(data?.proyectos).some((p) => lista(p.entregables).some((e) => productoEsDe(data, e, personaId)))
  || [...lista(data?.macros), ...lista(data?.micros)].some((a) => responsablesDeActividad(a).includes(personaId));

export function medidasDePrueba({ data, actividad = [], desde, hasta, hoy = hasta }) {
  const semanas = semanasDelRango(desde, hasta, hoy);
  const personas = personasEnPrueba(data).map((persona) => {
    const rondas = rondasDe(data, persona.id);
    return {
      persona: { id: persona.id, nombre: persona.nombre },
      conTrabajo: tieneTrabajo(data, persona.id),
      visitas: visitasDe(actividad, persona.id, semanas),
      versiones: versionesDe(rondas, persona.id, desde, hasta),
      observaciones: observacionesDe(rondas, desde, hasta, hoy),
      rondas,
    };
  });
  const revisiones = revisionesDe(personas.flatMap((p) => p.rondas), desde, hasta);
  return {
    desde, hasta, semanas,
    personas: personas.map(({ rondas: _r, ...resto }) => resto),
    revisiones,
  };
}

// La medida dicha en palabras, para leerla de un vistazo.
export function fraseDeMedida(medida, tipo) {
  if (tipo === 'visitas') {
    const juzgadas = medida.porSemana.filter((s) => s.completa);
    if (!juzgadas.length) return 'Todavía no termina la primera semana';
    const buenas = juzgadas.filter((s) => s.dias >= medida.meta).length;
    return `${buenas} de ${juzgadas.length} ${juzgadas.length === 1 ? 'semana' : 'semanas'} con ${medida.meta} días o más`;
  }
  if (tipo === 'versiones') {
    if (!medida.total) return 'Todavía no envía versiones';
    return `${medida.porApp} de ${medida.total} ${medida.total === 1 ? 'versión llegó' : 'versiones llegaron'} por la app`;
  }
  if (tipo === 'observaciones') {
    const total = medida.aTiempo + medida.fuera;
    if (!total) return medida.enCurso ? `${medida.enCurso} en plazo todavía` : 'Todavía no hay observaciones con plazo';
    return `${medida.aTiempo} de ${total} ${total === 1 ? 'atendida' : 'atendidas'} a tiempo`;
  }
  return '';
}
