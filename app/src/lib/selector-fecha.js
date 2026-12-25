// Selector de fechas de toda la app: lo que se calcula sin interfaz.
//
// Una fecha se elige dentro de su contexto: una micro no sale de su macro y
// una macro no sale de su fase. Los atajos, los días que se ofrecen y las
// fichas del pie salen de aquí para que el componente solo pinte.
//
// `limite` es { inicio, fin } (cualquiera puede faltar). `contexto` agrega lo
// que se muestra: { tipo: 'macro' | 'fase', nombre, inicio, fin, fase,
// micros: [{ fecha, nombre }], otras: [{ fecha, nombre }] }.
import { addDays, contar, diffDays, esFinDeSemana, fmtCorto, parseISO, primerDiaHabil, toISO } from './domain.js';

export const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
export const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
export const INICIALES_SEMANA = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];

const esIso = (valor) => typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor);
const diaSemana = (iso) => parseISO(iso).getDay();
const capital = (texto) => (texto ? texto[0].toUpperCase() + texto.slice(1) : texto);

// «vie 2 oct»; con otro año, «vie 2 oct 2027».
export function fechaCorta(iso, hoy = null) {
  if (!esIso(iso)) return '';
  const otroAnio = hoy && iso.slice(0, 4) !== hoy.slice(0, 4);
  return `${DIAS_CORTOS[diaSemana(iso)]} ${fmtCorto(iso)}${otroAnio ? ` ${iso.slice(0, 4)}` : ''}`;
}

// «Viernes 2 de octubre»; con otro año, «… de 2027».
export function fechaLarga(iso, hoy = null) {
  if (!esIso(iso)) return '';
  const d = parseISO(iso);
  const otroAnio = hoy && iso.slice(0, 4) !== hoy.slice(0, 4);
  return `${capital(DIAS_LARGOS[d.getDay()])} ${d.getDate()} de ${MESES_LARGOS[d.getMonth()]}${otroAnio ? ` de ${d.getFullYear()}` : ''}`;
}

// Un rango para leer: un solo día, «Miércoles 7 de octubre»; varios, «Del lun
// 28 set al vie 2 oct». El año solo si no es el de hoy.
export function rangoLegible(inicio, fin, hoy = null) {
  if (!esIso(inicio)) return '';
  if (!esIso(fin) || fin === inicio) return fechaLarga(inicio, hoy);
  return `Del ${fechaCorta(inicio, hoy)} al ${fechaCorta(fin, hoy)}`;
}

export function relativo(iso, hoy) {
  const n = diffDays(hoy, iso);
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  if (n === -1) return 'ayer';
  return n > 0 ? `en ${n} días` : `hace ${-n} días`;
}

export const rangoCorto = (a, b) => `${fmtCorto(a)} al ${fmtCorto(b)}`;

export const permitido = (iso, limite) => !limite
  || ((!limite.inicio || iso >= limite.inicio) && (!limite.fin || iso <= limite.fin));

// Un año mal escrito ("15 ene 2207") no es una fecha de trabajo: se guardaba y
// el Cronograma intentaba dibujar todos los días hasta ahí (25 dic 2026).
const ANIOS_AL_ESCRIBIR = 10;
export const anioPosible = (iso, hoy) => Math.abs(Number(iso.slice(0, 4)) - Number(hoy.slice(0, 4))) <= ANIOS_AL_ESCRIBIR;

export function acotar(iso, limite) {
  if (!limite) return iso;
  if (limite.inicio && iso < limite.inicio) return limite.inicio;
  if (limite.fin && iso > limite.fin) return limite.fin;
  return iso;
}

// Mueve un rango hacia dentro del límite sin cambiar su largo; si no cabe,
// ocupa el límite entero.
export function acotarRango(inicio, fin, limite) {
  if (!limite?.inicio || !limite?.fin) return [acotar(inicio, limite), acotar(fin, limite)];
  const largo = diffDays(inicio, fin);
  if (largo >= diffDays(limite.inicio, limite.fin)) return [limite.inicio, limite.fin];
  if (inicio < limite.inicio) return [limite.inicio, addDays(limite.inicio, largo)];
  if (fin > limite.fin) return [addDays(limite.fin, -largo), limite.fin];
  return [inicio, fin];
}

// El límite efectivo: el contexto (macro o fase) recortado por min/max. Un
// «Fin» dentro de una fase tampoco puede ir antes de su «Inicio».
export function intersectarLimites(contexto, limite) {
  if (!contexto) return limite;
  if (!limite) return contexto;
  const inicio = [contexto.inicio, limite.inicio].filter(Boolean).sort().pop() ?? null;
  const fin = [contexto.fin, limite.fin].filter(Boolean).sort()[0] ?? null;
  return { ...contexto, inicio, fin };
}

export const esHabil = (iso, feriados) => !esFinDeSemana(iso) && !feriados?.has(iso);

export function diasHabiles(inicio, fin, feriados) {
  let n = 0;
  for (let d = inicio; d <= fin; d = addDays(d, 1)) if (esHabil(d, feriados)) n += 1;
  return n;
}

// Meses como 'YYYY-MM'.
export const mesDe = (iso) => iso.slice(0, 7);
export function mesMas(mes, n) {
  const [a, m] = mes.split('-').map(Number);
  return toISO(new Date(a, m - 1 + n, 1)).slice(0, 7);
}
export function finDeMes(iso) {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}
export function nombreDeMes(mes) {
  const [a, m] = mes.split('-').map(Number);
  return `${capital(MESES_LARGOS[m - 1])} ${a}`;
}

// Las 42 casillas de un mes (semanas de lunes a domingo); null fuera del mes.
export function casillasDelMes(mes) {
  const primero = `${mes}-01`;
  const desfase = (diaSemana(primero) + 6) % 7;
  const inicio = addDays(primero, -desfase);
  return Array.from({ length: 42 }, (_, i) => {
    const d = addDays(inicio, i);
    return mesDe(d) === mes ? d : null;
  });
}

// El siguiente día de la semana `dia` (0 = domingo) después de `desde`.
export function proximoDia(desde, dia) {
  let d = addDays(desde, 1);
  while (diaSemana(d) !== dia) d = addDays(d, 1);
  return d;
}

// Primer día hábil del límite, desde hoy, que no tenga ya una micro ni otra
// propuesta.
export function primerDiaLibre({ limite, ocupados = new Set(), hoy, feriados }) {
  if (!limite?.inicio || !limite?.fin) return null;
  let d = limite.inicio < hoy ? hoy : limite.inicio;
  while (d <= limite.fin && (!esHabil(d, feriados) || ocupados.has(d))) d = addDays(d, 1);
  return d <= limite.fin ? d : null;
}

// Atajos del globo. Los del contexto van primero; los generales que caerían
// fuera del límite no se ofrecen.
export function atajosDeFecha({ hoy, contexto = null, limite = null, modoRango = false, fechaFinal = null, feriados = null }) {
  const lim = intersectarLimites(contexto, limite);
  const ocupados = new Set([...(contexto?.micros ?? []), ...(contexto?.otras ?? [])].map((item) => item.fecha));
  const lunesQueViene = proximoDia(hoy, 1);
  const propios = !contexto ? []
    : modoRango
      ? [
        { etiqueta: 'Toda la fase', inicio: contexto.inicio, fin: contexto.fin },
        { etiqueta: 'De hoy al fin de fase', inicio: hoy > contexto.inicio ? hoy : contexto.inicio, fin: contexto.fin },
      ].filter((a) => a.inicio <= a.fin)
      : [
        { etiqueta: 'Primer día libre', inicio: primerDiaLibre({ limite: contexto, ocupados, hoy, feriados }) },
        { etiqueta: 'Último día', inicio: contexto.fin },
      ].filter((a) => a.inicio);
  // Un atajo que cae en feriado propone el siguiente día de trabajo y dice por
  // qué: "Lunes 28", "el viernes es feriado".
  const enTrabajo = (etiqueta, dia) => {
    if (!feriados?.has(dia)) return { etiqueta, inicio: dia };
    const inicio = primerDiaHabil(dia, feriados);
    const nombre = (iso) => DIAS_LARGOS[diaSemana(iso)];
    return { etiqueta: `${capital(nombre(inicio))} ${parseISO(inicio).getDate()}`, inicio, motivo: `el ${nombre(dia)} es feriado` };
  };
  const ultimoDeTrabajo = (dia) => { let d = dia; while (!esHabil(d, feriados)) d = addDays(d, -1); return d; };
  const generales = modoRango
    ? [
      !esFinDeSemana(hoy) && { etiqueta: 'Esta semana', inicio: hoy, fin: proximoDia(addDays(hoy, -1), 5) },
      { etiqueta: 'Próxima semana', inicio: lunesQueViene, fin: addDays(lunesQueViene, 4) },
      { etiqueta: 'Dos semanas', inicio: hoy, fin: ultimoDeTrabajo(addDays(hoy, 13)) },
      fechaFinal && fechaFinal > hoy && { etiqueta: 'Hasta la fecha final', inicio: hoy, fin: fechaFinal },
    ]
    : [
      { etiqueta: 'Hoy', inicio: hoy },
      enTrabajo('Mañana', addDays(hoy, 1)),
      enTrabajo('Este viernes', proximoDia(addDays(hoy, -1), 5)),
      enTrabajo('Lunes que viene', lunesQueViene),
      // En dos semanas, en día hábil: un plazo no cae en fin de semana.
      { etiqueta: 'En dos semanas', inicio: primerDiaHabil(addDays(hoy, 14), feriados ?? undefined) },
      fechaFinal && { etiqueta: 'Fecha final', inicio: fechaFinal },
    ];
  // Un atajo no repite un día que ya ofrece otro («Mañana» y «Lunes que
  // viene» coinciden un domingo), ni el de un atajo propio.
  const vistos = new Set(propios.map((a) => `${a.inicio}|${a.fin ?? ''}`));
  return {
    propios,
    generales: generales.filter(Boolean)
      .filter((a) => a.inicio <= (a.fin ?? a.inicio))
      .filter((a) => permitido(a.inicio, lim) && permitido(a.fin ?? a.inicio, lim))
      .filter((a) => {
        const clave = `${a.inicio}|${a.fin ?? ''}`;
        if (vistos.has(clave)) return false;
        vistos.add(clave);
        return true;
      }),
  };
}

// Las fichas del pie: qué se elige, en qué macro y fase cae y qué había antes.
// Los avisos van como pastillas ({ tono, texto }), no mezclados en una frase.
export function fichasDeFecha({ modoRango, pendiente, valor, rango, seleccion, enCurso, contexto, hoy, feriados, nombresFeriados, fechaFinal }) {
  const fichas = [];
  const rangoDe = (x) => rangoCorto(x.inicio, x.fin);
  if (modoRango) {
    const [a, b] = seleccion ?? [];
    fichas.push(enCurso
      ? { etiqueta: 'Rango', valor: `Desde el ${fmtCorto(enCurso)}`, sub: 'Elige el último día', espera: true }
      : a && b
        ? { etiqueta: 'Rango', valor: rangoCorto(a, b), sub: contar(diasHabiles(a, b, feriados), 'día hábil', 'días hábiles'),
          pastillas: [fechaFinal && b > fechaFinal && { tono: 'critica', texto: 'Pasa la fecha final' }].filter(Boolean) }
        : { etiqueta: 'Rango', valor: 'Elige el primer día', sub: 'Con un atajo o en el mes', espera: true });
    const fase = contexto?.tipo === 'fase' ? contexto : contexto?.fase;
    if (fase) fichas.push({ etiqueta: 'Fase', marca: 'fase', valor: fase.nombre, sub: rangoDe(fase) });
    if (!enCurso && rango?.[0] && rango?.[1] && a && (a !== rango[0] || b !== rango[1])) {
      fichas.push({ etiqueta: 'Antes', valor: rangoCorto(rango[0], rango[1]), sub: contar(diasHabiles(rango[0], rango[1], feriados), 'día hábil', 'días hábiles'), tenue: true });
    }
    return fichas;
  }
  if (!pendiente) return [{ etiqueta: 'Fecha', valor: 'Elige un día', sub: 'Con un atajo o en el mes', espera: true }];
  const d = pendiente;
  fichas.push({
    etiqueta: 'Fecha', valor: fechaLarga(d, hoy), sub: capital(relativo(d, hoy)),
    pastillas: [
      nombresFeriados?.get(d) && { tono: 'aviso', texto: `Feriado: ${nombresFeriados.get(d)}` },
      esFinDeSemana(d) && { tono: 'neutro', texto: 'Fin de semana' },
      contexto?.micros?.some((m) => m.fecha === d) && { tono: 'neutro', texto: 'Ya hay una micro' },
      fechaFinal && d === fechaFinal && { tono: 'neutro', texto: 'Fecha final' },
      fechaFinal && d > fechaFinal && { tono: 'critica', texto: 'Después de la fecha final' },
    ].filter(Boolean),
  });
  if (contexto?.tipo === 'macro') fichas.push({ etiqueta: 'Macro', marca: 'macro', valor: contexto.nombre, sub: rangoDe(contexto) });
  const fase = contexto?.tipo === 'fase' ? contexto : contexto?.fase;
  if (fase) fichas.push({ etiqueta: 'Fase', marca: 'fase', valor: fase.nombre, sub: rangoDe(fase) });
  if (valor && d !== valor) fichas.push({ etiqueta: 'Antes', valor: fechaCorta(valor, hoy), sub: capital(relativo(valor, hoy)), tenue: true });
  return fichas;
}
