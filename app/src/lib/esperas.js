// Esperas (C1 de docs/producto/plan-esperas-plazos-y-rondas.md, decisión del dueño
// 2026-10-02): una macro o micro que no avanza porque espera algo de alguien
// de fuera del equipo («la autorización de Fanny para escribir a noveno»).
// No es un estado nuevo: es un campo `espera` que convive con pendiente o en
// curso, y que deja de contar como atraso mientras no llegue la respuesta.
//
//   espera: { de, que, desde, hasta?, llegoEn?, abierta? }
//
// `de` es texto libre (D1: con autocompletado, sin registro de contrapartes);
// `hasta`, el día en que la respuesta debería haber llegado; `llegoEn`, el día
// en que llegó. Una espera que llegó se conserva: es la huella de cuánto tardó.
// `abierta` (dueño, 22 dic: el campo «se mantiene abierto de forma indefinida
// hasta que se llenen ciertas cuotas»): no se espera a nadie, la actividad sigue
// hasta que se cumpla `que`. Su fecha de fin queda como lo previsto.
import { diffDays } from './domain.js';
import { compromisosDeCartera } from './compromisos.js';
import { proyectoFinalizado } from './project-lifecycle.js';
import { esperaEnTexto } from './espera-en-texto.js';
import { conservarDesconocidos } from './campos-desconocidos.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const lista = (valor) => (Array.isArray(valor) ? valor : []);
const texto = (valor, tope) => (typeof valor === 'string' ? valor.replace(/\s+/g, ' ').trim().slice(0, tope) : '');
const dia = (valor) => (typeof valor === 'string' && ISO.test(valor) ? valor : null);

// Lo que se guarda. Sin «de quién» ni «qué» no hay espera que seguir.
export function normalizarEspera(espera, hoy) {
  if (!espera || typeof espera !== 'object') return null;
  const de = texto(espera.de, 80);
  const que = texto(espera.que, 160);
  if (!de && !que) return null;
  const desde = dia(espera.desde) ?? dia(hoy);
  const hasta = dia(espera.hasta);
  const llegoEn = dia(espera.llegoEn);
  // Lo que esta versión no conoce pasa sin tocar (lib/campos-desconocidos.js).
  return conservarDesconocidos(espera, ['de', 'que', 'desde', 'hasta', 'llegoEn', 'abierta'], {
    de, que, desde,
    ...(espera.abierta === true && que ? { abierta: true } : {}),
    ...(hasta ? { hasta } : {}),
    ...(llegoEn ? { llegoEn } : {}),
  });
}

export const esperaActiva = (actividad) => Boolean(
  actividad?.espera && !actividad.espera.llegoEn && actividad.estado !== 'hecha'
  && (actividad.espera.de || actividad.espera.que),
);

// Una actividad sin fecha firme de cierre: «Sigue hasta completar las cuotas».
export const actividadAbierta = (actividad) => esperaActiva(actividad) && actividad.espera.abierta === true;

// "de Lucía", "del cliente".
export const deQuien = ({ de }) => (/^(?:el )?cliente$/i.test(de) ? 'del cliente' : `de ${de}`);

// «En espera de Fanny (CCSS)», o «En espera» si solo se dijo qué.
export function textoEspera(espera) {
  if (!espera) return '';
  if (espera.abierta) return `Sigue hasta ${espera.que}`;
  return espera.de ? `En espera ${deQuien(espera)}` : 'En espera';
}

// Para el historial de la actividad: una línea que se pueda comparar.
export function resumenEspera(espera) {
  if (!espera) return null;
  const base = espera.abierta ? textoEspera(espera) : [espera.de, espera.que].filter(Boolean).join(': ');
  return espera.llegoEn ? `${base} (llegó)` : base;
}

// Personas ya escritas en el proyecto, de la más reciente a la más antigua,
// para sugerirlas al escribir otra espera.
export function sugerenciasDeQuien(data, proyectoId) {
  const vistas = new Map();
  for (const actividad of [...lista(data?.macros), ...lista(data?.micros)]) {
    if (proyectoId && actividad.proyectoId !== proyectoId) continue;
    const de = actividad.espera?.de;
    if (!de) continue;
    const clave = de.toLowerCase();
    const cuando = actividad.espera.desde ?? '';
    if (!vistas.has(clave) || vistas.get(clave).cuando < cuando) vistas.set(clave, { de, cuando });
  }
  return [...vistas.values()]
    .sort((a, b) => b.cuando.localeCompare(a.cuando) || a.de.localeCompare(b.de))
    .map((item) => item.de);
}

// Una espera venció cuando pasó el día en que la respuesta debía llegar.
export const esperaVencida = (espera, hoy) => Boolean(espera?.hasta && !espera.llegoEn && espera.hasta < hoy);

// «Lo que espero de otros»: actividades en espera, insumos por recibir y
// compromisos de notas marcados como «Esperando», de los proyectos en curso. Cada elemento dice de
// quién, qué, desde cuándo y hasta cuándo; las vencidas van primero.
export function loQueEsperoDeOtros(data, hoy) {
  const proyectos = new Map(lista(data?.proyectos)
    .filter((proyecto) => !proyectoFinalizado(proyecto))
    .map((proyecto) => [proyecto.id, proyecto]));
  const items = [];
  for (const [kind, coleccion] of [['macro', data?.macros], ['micro', data?.micros]]) {
    for (const actividad of lista(coleccion)) {
      if (!proyectos.has(actividad.proyectoId) || !esperaActiva(actividad) || actividadAbierta(actividad)) continue;
      const { espera } = actividad;
      items.push({
        id: `${kind}:${actividad.id}`, kind, actividadId: actividad.id,
        proyectoId: actividad.proyectoId,
        de: espera.de || null, que: espera.que || null,
        desde: espera.desde ?? null, hasta: espera.hasta ?? null,
        dias: espera.desde ? Math.max(0, diffDays(espera.desde, hoy)) : null,
        vencida: esperaVencida(espera, hoy),
        destraba: actividad.nombre,
        responsableIds: lista(actividad.responsableIds).length
          ? actividad.responsableIds : [actividad.responsableId].filter(Boolean),
      });
    }
  }
  // Insumos por recibir (C4): la base del mes, la data del cliente. Sin
  // fecha esperada siguen a la vista, sin vencer.
  for (const proyecto of proyectos.values()) {
    for (const insumo of lista(proyecto.insumos)) {
      if (insumo.estado !== 'pendiente') continue;
      items.push({
        id: `insumo:${proyecto.id}:${insumo.id}`, kind: 'insumo', insumoId: insumo.id,
        proyectoId: proyecto.id,
        de: insumo.de || null, que: insumo.nombre,
        desde: null, hasta: insumo.esperadoPara ?? null, dias: null,
        vencida: Boolean(insumo.esperadoPara && insumo.esperadoPara < hoy),
        destraba: null, responsableIds: [],
      });
    }
  }
  const equipo = lista(data?.responsables).map((persona) => persona?.nombre).filter(Boolean);
  for (const compromiso of compromisosDeCartera(data, { soloAbiertos: true })) {
    if (compromiso.estado !== 'en_espera' || !proyectos.has(compromiso.proyectoId)) continue;
    const desde = compromiso.cierre?.fecha ?? compromiso.fechaEntrada ?? null;
    items.push({
      id: compromiso.id, kind: 'compromiso', compromisoId: compromiso.id,
      entradaId: compromiso.entradaId, linea: compromiso.linea, proyectoId: compromiso.proyectoId,
      // De quién, leído de la misma línea («Esperar la respuesta de Lucía»).
      de: esperaEnTexto(compromiso.etiquetaSinEstado || compromiso.etiqueta, { equipo })?.de ?? null,
      que: compromiso.etiquetaSinEstado || compromiso.etiqueta,
      desde, hasta: compromiso.fecha ?? null,
      dias: desde ? Math.max(0, diffDays(desde, hoy)) : null,
      vencida: Boolean(compromiso.fecha && compromiso.fecha < hoy),
      destraba: null,
      responsableIds: compromiso.responsableIds,
    });
  }
  return items.sort((a, b) => (Number(b.vencida) - Number(a.vencida))
    || (a.hasta ?? '9999').localeCompare(b.hasta ?? '9999')
    || (a.desde ?? '').localeCompare(b.desde ?? '')
    || a.id.localeCompare(b.id));
}

// Agrupado por persona, en el orden de su espera más urgente. Lo que no dice
// de quién va al final, bajo «Sin indicar de quién».
export function esperasPorPersona(items) {
  const grupos = new Map();
  for (const item of items) {
    const clave = item.de ? item.de.toLowerCase() : '';
    if (!grupos.has(clave)) grupos.set(clave, { de: item.de, items: [] });
    grupos.get(clave).items.push(item);
  }
  return [...grupos.values()].sort((a, b) => (a.de ? 0 : 1) - (b.de ? 0 : 1));
}

// Respuestas que llegaron en los últimos `dias` días: cuánto se esperó a cada
// quien, para no perder la huella al cerrar la espera.
export function respuestasRecientes(data, hoy, dias = 7) {
  const proyectos = new Set(lista(data?.proyectos)
    .filter((proyecto) => !proyectoFinalizado(proyecto)).map((proyecto) => proyecto.id));
  const items = [];
  for (const [kind, coleccion] of [['macro', data?.macros], ['micro', data?.micros]]) {
    for (const actividad of lista(coleccion)) {
      const espera = actividad.espera;
      if (!proyectos.has(actividad.proyectoId) || !espera?.llegoEn) continue;
      const hace = diffDays(espera.llegoEn, hoy);
      if (hace < 0 || hace > dias) continue;
      items.push({
        id: `${kind}:${actividad.id}`, kind, actividadId: actividad.id, proyectoId: actividad.proyectoId,
        de: espera.de || null, que: espera.que || null, desde: espera.desde ?? null, hasta: espera.hasta ?? null,
        llegoEn: espera.llegoEn,
        tardo: espera.desde ? Math.max(0, diffDays(espera.desde, espera.llegoEn)) : null,
        aTiempo: !espera.hasta || espera.llegoEn <= espera.hasta,
        destraba: actividad.nombre,
        responsableIds: lista(actividad.responsableIds),
      });
    }
  }
  return items.sort((a, b) => b.llegoEn.localeCompare(a.llegoEn) || a.id.localeCompare(b.id));
}
