// Un horario distinto escrito en una frase (25 dic 2026): "Hugo con exámenes del
// 11 al 15 de enero". Se lee quién, por qué, qué días y cuánto trabaja. Lo que no
// se dijo no se supone: sale en `pregunta`, y cada respuesta completa la frase.
// Lecturas puras; las semanas que se guardan las arma `registrosDeFrase`.
import { semanasDeAusencia } from './ausencias.js';
import { diasLibresDe, horasHabituales } from './availability.js';
import { addDays, diasLaborables, feriadosSet, fmtCorto, lunesDe } from './domain.js';
import { MES_DE, MES_PATRON, MESES } from './fechas-naturales.js';
import { fechasDeTexto } from './transcripcion.js';

// Sin tildes y del mismo largo, para que las posiciones valgan en lo escrito.
const plano = (t) => String(t ?? '').normalize('NFC').replace(/[^\n]/g, (c) => c.normalize('NFD')[0].toLowerCase());
const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const DIA = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes'];
const DIA_ESCRITO = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes'];
const NUMERO = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8 };
const numero = (t) => NUMERO[t] ?? Number(t);
const mesDe = (iso) => MESES[Number(iso.slice(5, 7)) - 1][0];
const dicha = (iso) => `${Number(iso.slice(8))} de ${mesDe(iso)}`;

// `no`: con ese motivo no se trabaja, y no hace falta preguntarlo.
const MOTIVOS = [
  [/\bvacacion(?:es)?\b/, 'Vacaciones', true], [/\bexamen(?:es)?\b/, 'Exámenes'], [/\bdescanso medico\b/, 'Descanso médico', true],
  [/\bcita medica\b/, 'Cita médica'], [/\blicencia\b/, 'Licencia', true], [/\bpermiso\b/, 'Permiso'], [/\bclases?\b/, 'Clases'],
  [/\buniversidad\b/, 'Universidad'], [/\bestudios?\b/, 'Estudios'], [/\bviaje\b/, 'Viaje'], [/\btramites?\b/, 'Trámite'], [/\bcapacitacion\b/, 'Capacitación'], [/\bmudanza\b/, 'Mudanza'],
];
const NO_TRABAJA = /\b(?:no (?:trabaja|viene|va|esta|estara|vendra|ira|puede)|ausente|libres?|falta|sale)\b/;
const MEDIA = /\b(?:medio dia|media jornada|medio tiempo|la mitad)\b/;

export const COMPLETAR = ['vacaciones', 'exámenes', 'descanso médico', 'cita médica', 'licencia', 'permiso', 'universidad', 'capacitación', 'próxima semana', 'medio día', 'no trabaja', ...MESES.map(([m]) => m)];

const ENTERAS = new Set([...COMPLETAR.flatMap((c) => plano(c).split(' ')), ...DIA, 'dias', 'por', 'con', 'del', 'semana']);
// Lo que falta de la palabra que se está escribiendo, o '' si no hay una sola.
export function restoDePalabra(texto, personas) {
  const n = plano(texto);
  const [empezada] = n.match(/[a-zñ]+$/) ?? [''];
  if (empezada.length < 3 || ENTERAS.has(empezada)) return '';
  const opciones = [...new Set([...personas.flatMap((p) => p.nombre.split(/\s+/)), ...COMPLETAR])].filter((p) => plano(p).startsWith(empezada));
  return opciones.length === 1 ? opciones[0].slice(empezada.length) : '';
}

function personaEn(n, personas) {
  const dice = (t) => new RegExp(`(?<![a-zñ])${escapar(plano(t))}(?![a-zñ])`).test(n);
  const enteros = personas.filter((p) => dice(p.nombre));
  if (enteros.length) return { persona: enteros.sort((a, b) => b.nombre.length - a.nombre.length)[0] };
  const porNombre = personas.filter((p) => dice(p.nombre.split(/\s+/)[0]));
  return porNombre.length === 1 ? { persona: porNombre[0] } : { varias: porNombre };
}

// "del 4 al 15 de enero" y "el 5, 6 y 7 de enero": el mes dicho una vez vale para
// los días de antes; si el número es mayor que el que sigue, es del mes anterior.
function conMeses(texto) {
  const n = plano(texto);
  const dias = [...n.matchAll(new RegExp(`(?<![\\d/.:-])(\\d{1,2})(?![\\d/.:-])(?:\\s+(?:de\\s+)?(${MES_PATRON})\\b)?(?!\\s*(?:h|hs|horas?|dias?|semanas?)\\b)`, 'g'))]
    .map((m) => ({ fin: m.index + m[1].length, dia: Number(m[1]), mes: m[2] ? MES_DE.get(m[2]) : null, suyo: Boolean(m[2]) })).filter((d) => d.dia >= 1 && d.dia <= 31);
  for (let i = dias.length - 2; i >= 0; i -= 1) {
    if (dias[i].mes || !dias[i + 1].mes) continue;
    dias[i].mes = dias[i].dia > dias[i + 1].dia ? ((dias[i + 1].mes + 10) % 12) + 1 : dias[i + 1].mes;
  }
  // "del 28 de diciembre al 8": el que queda sin mes sigue al anterior.
  for (let i = 1; i < dias.length; i += 1) {
    if (dias[i].mes || !dias[i - 1].mes) continue;
    dias[i].mes = dias[i].dia < dias[i - 1].dia ? (dias[i - 1].mes % 12) + 1 : dias[i - 1].mes;
  }
  let salida = texto;
  for (const d of [...dias].reverse()) if (!d.suyo && d.mes) salida = `${salida.slice(0, d.fin)} de ${MESES[d.mes - 1][0]}${salida.slice(d.fin)}`;
  return { texto: salida, sinMes: dias.filter((d) => !d.mes) };
}

const pregunta = (que, texto, opciones = []) => ({ que, texto, opciones });
const agrega = (texto, mas) => `${texto.trim().replace(/[.,]$/, '')} ${mas}`;

// Los días: { tramos: [{ desde, hasta }] }, { siempre: [5] } o { pregunta }.
function diasEn(escrito, hoy, feriados) {
  const n0 = plano(escrito);
  const losDias = n0.match(new RegExp(`\\b(todos )?los (${DIA.join('|')})\\b`));
  const { texto, sinMes } = conMeses(escrito);
  const n = plano(texto);
  const fechas = fechasDeTexto(texto.replace(/(por|en|de) la mañana/gi, (t) => ' '.repeat(t.length)), hoy).filter((f) => f.clase === 'fecha' && f.valor).sort((a, b) => a.inicio - b.inicio);
  if (losDias && !fechas.length) {
    const cual = DIA.indexOf(losDias[2]) + 1;
    if (losDias[1]) return { siempre: [cual] };
    let dia = addDays(lunesDe(hoy), cual - 1);
    while (dia < hoy || feriados.has(dia)) dia = addDays(dia, 7);
    const cambiar = (por) => `${escrito.slice(0, losDias.index)}${por}${escrito.slice(losDias.index + losDias[0].length)}`;
    return { pregunta: pregunta('dias', `¿Qué ${DIA_ESCRITO[cual - 1]}?`, [
      { label: `El ${fmtCorto(dia)}`, texto: cambiar(`el ${dicha(dia)}`) }, { label: `Todos los ${DIA_ESCRITO[cual - 1]}`, texto: cambiar(`todos los ${DIA_ESCRITO[cual - 1]}`) },
    ]) };
  }
  if (sinMes.length && !fechas.length) {
    const este = Number(hoy.slice(5, 7));
    const meses = sinMes.at(-1).dia >= Number(hoy.slice(8)) ? [este, (este % 12) + 1] : [(este % 12) + 1, ((este + 1) % 12) + 1];
    const { fin } = sinMes.at(-1);
    return { pregunta: pregunta('mes', '¿De qué mes?', meses.map((m) => ({ label: MESES[m - 1][0].replace(/^./, (c) => c.toUpperCase()), texto: `${escrito.slice(0, fin)} de ${MESES[m - 1][0]}${escrito.slice(fin)}` }))) };
  }
  const antesDe = (f) => n.slice(0, f.inicio).replace(/\b(?:el|la|dia)\s*$/, '').replace(/\b(?:el|la)\s*$/, '').trimEnd();
  const semana = n.match(/\b(?:(?:la )?(proxima) semana|(?:la )?semana (?:que viene|(entrante))|(esta) semana|(?:la )?semana del)\b/);
  const dura = n.match(new RegExp(`\\b(\\d{1,2}|${Object.keys(NUMERO).join('|')}) (semanas?|dias?)\\b`));
  if (!fechas.length && semana?.[3]) return { tramos: [{ desde: hoy, hasta: addDays(lunesDe(hoy), 4) }] };
  const mes = n.match(new RegExp(`\\b(?:en|todo) (${MES_PATRON})\\b`));
  if (!fechas.length && mes) return { pregunta: pregunta('dias', `¿Qué días de ${MESES[MES_DE.get(mes[1]) - 1][0]}?`) };
  if (!fechas.length) return { pregunta: pregunta('dias', '¿Qué días?', [
    { label: 'Esta semana', texto: agrega(escrito, 'esta semana') }, { label: 'La próxima semana', texto: agrega(escrito, 'la próxima semana') },
  ]) };

  const vuelve = fechas.findIndex((f) => /\b(?:vuelve|regresa|retorna|se reincorpora)(?: a trabajar)?$/.test(antesDe(f)));
  const hasta = fechas.findIndex((f, i) => i !== vuelve && /\b(?:al?|hasta)$/.test(antesDe(f)));
  const ultimo = (f) => { let d = addDays(f.valor, -1); while (!diasLaborables(d, d, feriados).length) d = addDays(d, -1); return d; };
  const primera = fechas[0];
  if (vuelve === 0 || (hasta === 0 && fechas.length === 1)) return { tramos: [{ desde: hoy, hasta: vuelve === 0 ? ultimo(primera) : primera.valor }] };
  if (vuelve > 0) return { tramos: [{ desde: primera.valor, hasta: ultimo(fechas[vuelve]) }] };
  if (hasta > 0) return { tramos: [{ desde: fechas[hasta - 1].valor, hasta: fechas[hasta].valor }] };
  if (fechas.length === 1 && dura) {
    const cuantos = numero(dura[1]);
    if (dura[2].startsWith('semana')) return { tramos: [{ desde: primera.valor, hasta: addDays(primera.valor, cuantos * 7 - 1) }] };
    return { tramos: [{ desde: primera.valor, hasta: diasLaborables(primera.valor, addDays(primera.valor, cuantos * 2 + 20), feriados)[cuantos - 1] }] };
  }
  if (fechas.length === 1 && semana) return { tramos: [{ desde: lunesDe(primera.valor), hasta: addDays(lunesDe(primera.valor), 4) }] };
  if (fechas.length === 1 && /\b(?:desde|a partir del?)$/.test(antesDe(primera))) {
    return { pregunta: pregunta('hasta', '¿Hasta cuándo?', [
      { label: 'Una semana', texto: agrega(escrito, 'por una semana') }, { label: 'Dos semanas', texto: agrega(escrito, 'por dos semanas') },
    ]) };
  }
  return { tramos: fechas.map((f) => ({ desde: f.valor, hasta: f.valor })) };
}

// Cada tramo empieza y termina en un día de trabajo, y los que se siguen son uno.
function soloDeTrabajo(tramos, feriados) {
  const salida = [];
  for (const { desde, hasta } of tramos) {
    const dias = hasta < desde ? [] : diasLaborables(desde, hasta, feriados);
    const nuevo = dias.length ? { desde: dias[0], hasta: dias.at(-1) } : { desde, hasta };
    const previo = salida.at(-1);
    if (previo && dias.length && nuevo.desde > previo.hasta && !diasLaborables(addDays(previo.hasta, 1), addDays(nuevo.desde, -1), feriados).length) previo.hasta = nuevo.hasta;
    else salida.push(nuevo);
  }
  return salida;
}

// { persona, motivo, horas, tramos | siempre, pregunta, problema }. `horas`, por
// día: 0 no trabaja, 'media' o un número. `pregunta`: lo primero que falta.
export function leerHorario(escrito, { personas, hoy, feriados = new Set() }) {
  const n = plano(escrito);
  if (!n.trim()) return null;
  const { persona = null, varias = [] } = personaEn(n, personas);
  const hallado = MOTIVOS.find(([patron]) => patron.test(n));
  const alDia = n.match(/\b(\d{1,2})\s*(?:h|horas?)\s+(?:al dia|por dia|diarias?|cada dia)\b/);
  const horas = MEDIA.test(n) ? 'media' : alDia && Number(alDia[1]) <= 8 ? Number(alDia[1]) : NO_TRABAJA.test(n) || hallado?.[2] ? 0 : null;
  const dias = diasEn(escrito, hoy, feriados);
  if (dias.tramos) dias.tramos = soloDeTrabajo(dias.tramos, feriados);
  const lo = { persona, motivo: hallado?.[1] ?? '', horas, ...(dias.tramos ? { tramos: dias.tramos } : {}), ...(dias.siempre ? { siempre: dias.siempre } : {}) };
  const trabajo = (dias.tramos ?? []).some((t) => diasLaborables(t.desde, t.hasta, feriados).length > 0);
  if (dias.tramos?.some((t) => t.hasta < t.desde)) return { ...lo, problema: 'El último día va después del primero' };
  if (dias.tramos?.every((t) => t.hasta < hoy)) return { ...lo, problema: 'Esas fechas ya pasaron' };
  if (dias.tramos && !trabajo) return { ...lo, problema: 'En esas fechas no se trabaja' };
  if (!persona) {
    const [primera] = varias;
    return { ...lo, pregunta: pregunta('persona', '¿Quién?', (primera ? varias : personas).map((p) => ({
      persona: p, label: p.nombre, texto: primera ? escrito.replace(new RegExp(escapar(escrito.slice(n.indexOf(plano(primera.nombre.split(/\s+/)[0]))).split(/\s+/)[0])), p.nombre) : `${p.nombre} ${escrito.trim()}`,
    }))) };
  }
  if (dias.pregunta) return { ...lo, pregunta: dias.pregunta };
  if (horas === null) return { ...lo, pregunta: pregunta('horas', dias.tramos?.length === 1 && dias.tramos[0].desde === dias.tramos[0].hasta ? '¿Cuánto trabaja ese día?' : '¿Cuánto trabaja esos días?', [
    { label: 'Medio día', texto: agrega(escrito, 'medio día') }, { label: 'No trabaja', texto: agrega(escrito, 'no trabaja') },
  ]) };
  return lo;
}

// Lo que se guarda: { semanas } distintas, o { habitual: { horas, libres } }.
export function registrosDeFrase(data, { persona, motivo, horas, tramos, siempre }) {
  if (siempre) {
    const previas = horasHabituales(data.responsables, persona.id);
    const antes = diasLibresDe(data.responsables, persona.id);
    const libres = [...new Set([...antes, ...(horas === 0 ? siempre : [])])].sort();
    const cada = previas / Math.max(1, 5 - antes.length);
    const tocados = siempre.filter((d) => !antes.includes(d)).length;
    const queda = horas === 0 ? 0 : horas === 'media' ? cada / 2 : Math.min(cada, horas);
    return { habitual: { horas: Math.round((previas - tocados * (cada - queda)) * 100) / 100, libres } };
  }
  let siguiente = data;
  const semanas = new Map();
  for (const { desde, hasta } of tramos) {
    for (const r of semanasDeAusencia(siguiente, { responsableId: persona.id, desde, hasta, motivo, horasPorDia: horas })) {
      semanas.set(r.semana, r);
      siguiente = { ...siguiente, disponibilidades: [...(siguiente.disponibilidades ?? []).filter((x) => x.responsableId !== persona.id || x.semana !== r.semana), r] };
    }
  }
  return { semanas: [...semanas.values()] };
}

// "11 al 15 ene", "5 ene y 6 ene", "Todos los viernes".
export function textoDeDias({ tramos, siempre }) {
  if (siempre) return `Todos los ${siempre.map((d) => DIA_ESCRITO[d - 1]).join(' y ')}`;
  if (!tramos) return '';
  const uno = ({ desde, hasta }) => (desde === hasta ? fmtCorto(desde) : `${desde.slice(0, 7) === hasta.slice(0, 7) ? Number(desde.slice(8)) : fmtCorto(desde)} al ${fmtCorto(hasta)}`);
  const partes = tramos.map(uno);
  return partes.length < 2 ? partes[0] : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
}
export const semanaDeFrase = ({ tramos }) => (tramos ? lunesDe(tramos[0].desde) : null);
