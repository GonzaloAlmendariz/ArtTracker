// Historial de cambios por actividad (U31, decisión del dueño 2026-09-26: A,
// completo). Cada cambio de nombre, fechas, responsable, esfuerzo o estado de
// una macro o micro queda en su propio `historial`: qué cambió, de qué a qué,
// cuándo y quién (Mi perfil). Se anota dentro del mutador para que Deshacer lo
// retire junto con el cambio.
import { resumenEspera } from './esperas.js';
import { MOMENTOS } from './momento-dia.js';
import { conComillasRectas, partirMotivo } from './motivo-cambio.js';

const CAMPOS = ['nombre', 'inicio', 'fin', 'fecha', 'dias', 'responsableIds', 'esfuerzo', 'estado', 'espera', 'momento'];
export const TOPE_HISTORIAL = 40;

const valorDe = (actividad, campo) => {
  if (campo === 'responsableIds') {
    const ids = Array.isArray(actividad?.responsableIds) && actividad.responsableIds.length
      ? actividad.responsableIds
      : (actividad?.responsableId ? [actividad.responsableId] : []);
    return [...ids];
  }
  // La espera se compara por lo que dice (de quién, qué y si llegó), no por
  // el objeto: así cambiar solo el plazo de respuesta no llena el historial.
  if (campo === 'espera') return resumenEspera(actividad?.espera);
  return actividad?.[campo] ?? null;
};
const igual = (a, b) => (Array.isArray(a) || Array.isArray(b)
  ? JSON.stringify(a ?? []) === JSON.stringify(b ?? [])
  : a === b);

const CAMPOS_FECHA = new Set(['inicio', 'fin', 'fecha', 'dias', 'momento']);
const soloFechas = (entrada) => entrada.cambios.every((c) => CAMPOS_FECHA.has(c.campo));
const sinNota = (entrada) => !entrada.motivo && !entrada.enlace && !entrada.origen;

export function cambiosEntre(antes, despues) {
  return CAMPOS
    .map((campo) => ({ campo, de: valorDe(antes, campo), a: valorDe(despues, campo) }))
    .filter(({ de, a }) => !igual(de, a));
}

// `motivo`: por qué se movió (texto breve, lo pide un cronograma estricto).
// `origen`: la reunión donde se acordó el cambio ({ reunionId, entradaId }).
// Ajustar una barra paso a paso (Alt + flechas, varios arrastres) no llena el
// historial: si el cambio anterior también fue solo de fechas, de la misma
// persona y el mismo día, sin motivo ni reunión, este se suma a él (de dónde
// partió, dónde quedó y cuántos pasos). Si la serie vuelve al punto de
// partida, no queda cambio que registrar.
// `enlace`: el correo donde se acordó (tanda 4); también puede venir en la
// segunda línea del motivo, como lo deja el campo del motivo.
export function conCambioRegistrado(antes, despues, { autorId = null, cuando = new Date().toISOString(), motivo = '', enlace = '', origen = null } = {}) {
  if (!antes || !despues || antes === despues) return despues;
  const cambios = cambiosEntre(antes, despues);
  if (!cambios.length) return despues;
  const previo = Array.isArray(antes.historial) ? antes.historial : [];
  const { motivo: motivoLimpio, enlace: enlaceLimpio } = partirMotivo(typeof motivo === 'string' ? motivo : '', enlace);
  const conOrigen = origen && typeof origen === 'object';
  const entrada = {
    cuando, autorId: autorId || null, cambios,
    ...(motivoLimpio ? { motivo: motivoLimpio } : {}),
    ...(enlaceLimpio ? { enlace: enlaceLimpio } : {}),
    ...(conOrigen ? { origen } : {}),
  };
  const ultimo = previo[previo.length - 1];
  const sumar = ultimo && soloFechas(ultimo) && soloFechas(entrada) && sinNota(ultimo) && !conOrigen
    && (ultimo.autorId ?? null) === entrada.autorId
    && String(ultimo.cuando).slice(0, 10) === String(cuando).slice(0, 10);
  if (sumar) {
    const porCampo = new Map(ultimo.cambios.map((c) => [c.campo, { ...c }]));
    for (const cambio of cambios) {
      const actual = porCampo.get(cambio.campo);
      porCampo.set(cambio.campo, actual ? { ...actual, a: cambio.a } : { ...cambio });
    }
    const netos = [...porCampo.values()].filter((c) => !igual(c.de, c.a));
    const resto = previo.slice(0, -1);
    if (!netos.length) return { ...despues, historial: resto };
    const sumada = { ...entrada, cambios: netos, pasos: (ultimo.pasos ?? 1) + 1 };
    return { ...despues, historial: [...resto, sumada].slice(-TOPE_HISTORIAL) };
  }
  return { ...despues, historial: [...previo, entrada].slice(-TOPE_HISTORIAL) };
}

// Aplica el registro a la actividad `id` de `coleccion` comparando dos estados.
export function registrarEnColeccion(dAntes, dDespues, coleccion, id, meta) {
  if (dAntes === dDespues) return dDespues;
  const antes = (dAntes[coleccion] ?? []).find((item) => item.id === id);
  return {
    ...dDespues,
    [coleccion]: (dDespues[coleccion] ?? []).map((item) => (item.id === id ? conCambioRegistrado(antes, item, meta) : item)),
  };
}


// Arrastrar una barra varias veces seguidas deja una entrada por paso. Para
// leer, los movimientos de fechas seguidos de la misma persona el mismo día
// se juntan en uno: de dónde partió y dónde quedó. Un paso con motivo cierra
// la serie (el motivo la explica); uno acordado en reunión va aparte.
export function agruparMovimientosSeguidos(historial = []) {
  const grupos = [];
  // Entradas rotas (sin cambios o sin fecha) no se leen.
  const validas = (Array.isArray(historial) ? historial : [])
    .filter((entrada) => entrada && Array.isArray(entrada.cambios) && entrada.cambios.length && !Number.isNaN(Date.parse(entrada.cuando)));
  for (const entrada of validas) {
    const previo = grupos[grupos.length - 1];
    // Un motivo en el último paso explica toda la serie; una reunión, no.
    const juntar = previo && soloFechas(previo) && soloFechas(entrada) && sinNota(previo) && !entrada.origen
      && (previo.autorId ?? null) === (entrada.autorId ?? null)
      && String(previo.cuando).slice(0, 10) === String(entrada.cuando).slice(0, 10);
    if (!juntar) {
      grupos.push({ ...entrada, pasos: entrada.pasos ?? 1 });
      continue;
    }
    const porCampo = new Map(previo.cambios.map((c) => [c.campo, { ...c }]));
    for (const cambio of entrada.cambios) {
      const actual = porCampo.get(cambio.campo);
      porCampo.set(cambio.campo, actual ? { ...actual, a: cambio.a } : { ...cambio });
    }
    grupos[grupos.length - 1] = {
      ...previo,
      cuando: entrada.cuando,
      cambios: [...porCampo.values()].filter((c) => !igual(c.de, c.a)),
      ...(entrada.motivo ? { motivo: conComillasRectas(entrada.motivo) } : {}),
      ...(entrada.enlace ? { enlace: entrada.enlace } : {}),
      pasos: previo.pasos + (entrada.pasos ?? 1),
    };
  }
  return grupos.filter((grupo) => grupo.cambios.length);
}

// Lectura para el detalle: cada cambio en partes (qué, antes, ahora) y en una
// frase («Fechas: antes 20 jul a 14 ago, ahora 23 jul a 17 ago»).
export function lineasDeHistorial(actividad, { nombrePersona = (id) => id, fmtFecha = (iso) => iso, estadoLabel = (e) => e } = {}) {
  const lista = Array.isArray(actividad?.historial) ? actividad.historial : [];
  return agruparMovimientosSeguidos(lista).reverse().map((entrada) => {
    const porCampo = new Map(entrada.cambios.map((c) => [c.campo, c]));
    const de = (campo) => porCampo.get(campo)?.de;
    const a = (campo) => porCampo.get(campo)?.a;
    const partes = [];
    // Si solo cambió un extremo se nombra ese extremo; si ambos, el rango.
    const fechaDe = (valor) => (valor ? fmtFecha(valor) : 'sin fecha');
    if (porCampo.has('inicio') && porCampo.has('fin')) {
      partes.push({ etiqueta: 'Fechas', antes: `${fechaDe(de('inicio'))} a ${fechaDe(de('fin'))}`, ahora: `${fechaDe(a('inicio'))} a ${fechaDe(a('fin'))}` });
    } else if (porCampo.has('inicio')) {
      partes.push({ etiqueta: 'Inicio', antes: fechaDe(de('inicio')), ahora: fechaDe(a('inicio')) });
    } else if (porCampo.has('fin')) {
      partes.push({ etiqueta: 'Fin', antes: fechaDe(de('fin')), ahora: fechaDe(a('fin')) });
    }
    if (porCampo.has('fecha')) partes.push({ etiqueta: 'Fecha', antes: fechaDe(de('fecha')), ahora: fechaDe(a('fecha')) });
    if (porCampo.has('dias')) partes.push({ etiqueta: 'Duración', antes: `${de('dias') ?? 'sin dato'}`, ahora: `${a('dias') ?? 'sin dato'} días` });
    if (porCampo.has('responsableIds')) {
      const nombres = (ids) => (ids?.length ? ids.map(nombrePersona).join(', ') : 'sin responsable');
      partes.push({ etiqueta: 'Responsable', antes: nombres(de('responsableIds')), ahora: nombres(a('responsableIds')) });
    }
    if (porCampo.has('esfuerzo')) partes.push({ etiqueta: 'Esfuerzo', antes: `${de('esfuerzo') ?? 'sin dato'}`, ahora: `${a('esfuerzo') ?? 'sin dato'}` });
    if (porCampo.has('estado')) partes.push({ etiqueta: 'Estado', antes: estadoLabel(de('estado')), ahora: estadoLabel(a('estado')) });
    if (porCampo.has('momento')) {
      const momento = (id) => MOMENTOS.find((m) => m.id === id)?.etiqueta ?? 'Todo el día';
      partes.push({ etiqueta: 'Hora límite', antes: momento(de('momento')), ahora: momento(a('momento')) });
    }
    if (porCampo.has('espera')) partes.push({ etiqueta: 'Espera', antes: de('espera') ?? 'sin espera', ahora: a('espera') ?? 'sin espera' });
    if (porCampo.has('nombre')) partes.push({ etiqueta: 'Nombre', antes: `"${de('nombre')}"`, ahora: `"${a('nombre')}"` });
    return {
      cuando: entrada.cuando,
      autor: entrada.autorId ? nombrePersona(entrada.autorId) : null,
      partes,
      texto: partes.map((p) => `${p.etiqueta}: antes ${p.antes}, ahora ${p.ahora}`).join('. '),
      pasos: entrada.pasos,
      motivo: entrada.motivo ?? null,
      enlace: entrada.enlace ?? null,
      reunionId: entrada.origen?.reunionId ?? null,
      entradaId: entrada.origen?.entradaId ?? null,
    };
  });
}
