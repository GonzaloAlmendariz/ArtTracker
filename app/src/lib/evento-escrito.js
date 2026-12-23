// «Reunión con Marta el jueves 10am»: lo que el título de un evento ya dice
// del día, la hora, las personas y el proyecto. Se propone y se acepta con Tab;
// nada se cambia solo. Lectura pura, `hoy` siempre entra como argumento.
import { sugerenciasDeFecha, MES_PATRON } from './fechas-naturales.js';
import { addDays } from './domain.js';
import { leerHora } from './selector-hora.js';

const plano = (texto) => String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const minutos = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
const aHora = (total) => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

const H = '(\\d{1,2}(?:[:.]\\d{2})?)\\s*(am|pm|a\\.?\\s?m\\.?|p\\.?\\s?m\\.?|h(?:rs?|oras)?)?(?![\\d/]|\\p{L})';
const RANGO = new RegExp(`(?<![\\p{L}\\d/])(?:de\\s+)?${H}\\s*(?:-|–|a|hasta)\\s*(?:las?\\s+)?${H}`, 'u');
const UNA = new RegExp(`(?<![\\p{L}\\d/])(a\\s+las?\\s+)?${H}`, 'gu');

// «a las 3» de una reunión es de la tarde: de 1 a 6 sin am ni pm.
function hora(cifra, sufijo = '') {
  const letra = plano(sufijo)[0];
  const leida = leerHora(`${cifra.replace('.', ':')}${letra === 'p' ? 'pm' : letra === 'a' ? 'am' : ''}`);
  if (!leida) return null;
  const h = Number(leida.slice(0, 2));
  return !letra && h >= 1 && h <= 6 ? aHora(minutos(leida) + 720) : leida;
}

function leerHoras(texto) {
  const rango = RANGO.exec(texto);
  // «de 10 a 11», «10:00 - 11:00», «3 a 4pm»; «10 a 12 encuestas» no lo es.
  if (rango && (/^de\s/.test(rango[0]) || rango[2] || rango[4] || /[:.]/.test(rango[1] + rango[3]))) {
    const fin = hora(rango[3], rango[4]);
    let inicio = hora(rango[1], rango[2]);
    if (inicio && fin && !rango[2] && rango[4]) {
      const mismo = hora(rango[1], rango[4]);
      if (mismo && mismo < fin) inicio = mismo;
    }
    if (inicio && fin && inicio < fin) return { trozo: rango[0], indice: rango.index, horaInicio: inicio, horaFin: fin };
  }
  for (const m of texto.matchAll(UNA)) {
    if (!m[1] && !m[3] && !/[:.]/.test(m[2])) continue; // un número suelto no es una hora
    const inicio = hora(m[2], m[3]);
    if (inicio && inicio < '23:00') return { trozo: m[0], indice: m.index, horaInicio: inicio, horaFin: aHora(minutos(inicio) + 60) };
  }
  return null;
}

const DIA = 'lunes|martes|miercoles|jueves|viernes|sabado|domingo';
const FECHA = new RegExp(`(?<!\\p{L}|\\d|/)(?:(?:para|el|este|esta)\\s+)*(?:`
  + `((?:proximo\\s+)?(?:${DIA}))(?:\\s+(\\d{1,2}))?(?:\\s+de\\s+(${MES_PATRON}))?(\\s+(?:que viene|proximo))?`
  + `|(\\d{1,2}\\s*(?:de\\s+)?(?:${MES_PATRON})|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)`
  + `|(pasado manana|hoy|manana|en \\d{1,2} (?:dias?|semanas?))`
  + `)(?!\\p{L}|\\d|/)`, 'gu');

function leerFecha(texto, hoy) {
  for (const m of texto.matchAll(FECHA)) {
    const [trozo, dia, numero, mes, , conMes, relativa] = m;
    // «en la mañana» es un momento del día, no el día siguiente.
    if (relativa === 'manana' && /\b(?:la|de|por la|en la)\s*$/.test(texto.slice(0, m.index))) continue;
    let fecha = null;
    if (dia) {
      if (numero) fecha = sugerenciasDeFecha(mes ? `${numero} ${mes}` : numero, hoy)[0]?.valor ?? null;
      else {
        fecha = sugerenciasDeFecha(dia.replace(/^proximo\s+/, ''), hoy)[0]?.valor ?? null;
        // Decir el nombre del día en que uno está es hablar de la semana que viene.
        if (fecha === hoy) fecha = addDays(hoy, 7);
      }
    } else fecha = sugerenciasDeFecha(conMes ?? relativa, hoy)[0]?.valor ?? null;
    if (fecha) return { trozo, indice: m.index, fecha };
  }
  return null;
}

const palabra = (texto, buscada) => new RegExp(`(?<!\\p{L}|\\d)${buscada.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L}|\\d)`, 'u').test(texto);

function leerPersonas(texto, responsables) {
  const nombres = responsables.map((r) => ({ id: r.id, completo: plano(r.nombre).trim(), primero: plano(r.nombre).trim().split(/\s+/)[0] }));
  return nombres
    .filter((r) => r.primero.length > 2 && palabra(texto, r.primero)
      && (nombres.filter((otro) => otro.primero === r.primero).length === 1 || palabra(texto, r.completo)))
    .map((r) => r.id);
}

const GENERICAS = new Set(['estudio', 'encuesta', 'proyecto', 'evaluacion', 'informe', 'linea', 'base', 'servicio', 'analisis', 'diagnostico', 'medicion']);
function leerProyecto(texto, proyectos) {
  const hallados = proyectos.filter((p) => {
    const primera = plano(p.nombre).trim().split(/\s+/)[0] ?? '';
    return (p.codigo && palabra(texto, plano(p.codigo)))
      || (primera.length > 2 && !GENERICAS.has(primera) && palabra(texto, primera));
  });
  return hallados.length === 1 ? hallados[0].id : null;
}

/**
 * Lo que se puede sacar del título, o null si no dice nada nuevo.
 * `titulo`: sin el día ni la hora (las personas y el proyecto se quedan).
 */
export function leerTituloDeEvento(texto, { hoy, responsables = [], proyectos = [] } = {}) {
  const original = String(texto ?? '').normalize('NFC');
  const base = plano(original);
  // Sin tildes el largo se conserva solo si cada letra vale una: así los
  // índices sirven para recortar el título original.
  if (base.length !== original.length) return null;
  const horas = leerHoras(base);
  const sinHora = horas ? base.slice(0, horas.indice) + ' '.repeat(horas.trozo.length) + base.slice(horas.indice + horas.trozo.length) : base;
  const dia = leerFecha(sinHora, hoy);
  const responsableIds = leerPersonas(base, responsables);
  const proyectoId = leerProyecto(base, proyectos);
  if (!horas && !dia && !responsableIds.length && !proyectoId) return null;
  const cortes = [horas, dia].filter(Boolean).sort((a, b) => b.indice - a.indice);
  let titulo = original;
  for (const { indice, trozo } of cortes) titulo = `${titulo.slice(0, indice)} ${titulo.slice(indice + trozo.length)}`;
  titulo = titulo.replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').replace(/[\s,;:]+$/, '').replace(/\s+(?:el|a|de|para)$/i, '').trim();
  return {
    titulo: titulo || original.trim(),
    fecha: dia?.fecha ?? null,
    horaInicio: horas?.horaInicio ?? null,
    horaFin: horas?.horaFin ?? null,
    responsableIds,
    proyectoId,
  };
}
