// Las fechas escritas en el alcance, comparadas con el plan. Solo avisa cuando
// una sola actividad o entrega del plan tiene las palabras de esa frase; en la
// duda, no dice nada. El texto nunca se cambia solo.
import { diffDays, fmtCorto } from './domain.js';
import { MES_DE, MES_PATRON } from './fechas-naturales.js';
import { palabrasDe, raizDe } from './notas-plan/actividades.js';

const sinTildes = (texto) => String(texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const dosCifras = (n) => String(n).padStart(2, '0');
const raices = (texto) => new Set(palabrasDe(texto).map(raizDe));

// Días que de verdad existen: "31 de febrero" no es una fecha.
function enIso(anio, mes, dia) {
  const f = new Date(Date.UTC(anio, mes - 1, dia));
  return f.getUTCMonth() === mes - 1 && f.getUTCDate() === dia ? `${anio}-${dosCifras(mes)}-${dosCifras(dia)}` : null;
}

function fechasEscritas(texto) {
  const plano = sinTildes(texto);
  // Quitar tildes no corre las posiciones solo si el largo se conserva.
  if (plano.length !== texto.length) return [];
  const patron = new RegExp(`\\b(\\d{1,2})(?:\\s+de)?\\s+(${MES_PATRON})\\b\\.?(?:(?:\\s+del?)?\\s+(20\\d{2}))?`, 'g');
  return [...plano.matchAll(patron)].map((m) => ({
    en: m.index, hasta: m.index + m[0].replace(/\.$/, '').length, dia: Number(m[1]), mes: MES_DE.get(m[2]), anio: m[3] ? Number(m[3]) : null,
  }));
}

// La frase alrededor de la fecha: hasta el punto, la coma, el punto y coma o el
// salto de línea. Los dos puntos y los paréntesis la mantienen junta.
function fraseDe(texto, { en, hasta }) {
  const antes = Math.max(-1, ...['.', ';', ',', '\n'].map((s) => texto.lastIndexOf(s, en - 1)));
  const cortes = ['.', ';', ',', '\n'].map((s) => texto.indexOf(s, hasta)).filter((i) => i >= 0);
  return texto.slice(antes + 1, cortes.length ? Math.min(...cortes) : texto.length);
}

export function alcanceContraPlan(data, proyecto) {
  const texto = proyecto?.propuesta?.normalize('NFC') ?? '';
  if (!texto.trim()) return [];
  const delPlan = [
    ...(proyecto.entregables ?? []).filter((e) => e.fecha && !e.porDefinir).map((e) => ({ id: e.id, nombre: e.nombre, inicio: e.fecha, fin: e.fecha })),
    ...(data.macros ?? []).filter((m) => m.proyectoId === proyecto.id && m.inicio && m.fin).map((m) => ({ id: m.id, nombre: m.nombre, inicio: m.inicio, fin: m.fin })),
  ].map((x) => ({ ...x, raices: raices(x.nombre) })).filter((x) => x.raices.size > 0);

  const avisos = [];
  for (const f of fechasEscritas(texto)) {
    const frase = fraseDe(texto, f);
    // Dos fechas en la misma frase son un tramo o una comparación: no se adivina.
    if (fechasEscritas(frase).length > 1) continue;
    const dichas = raices(frase);
    const parecidas = delPlan.map((x) => ({ x, comunes: [...x.raices].filter((r) => dichas.has(r)).length }))
      .filter(({ x, comunes }) => comunes === x.raices.size && (comunes >= 2 || x.raices.size === 1))
      .sort((a, b) => b.comunes - a.comunes);
    if (!parecidas.length || parecidas[1]?.comunes === parecidas[0].comunes) continue;
    const { x } = parecidas[0];
    // Sin año, el más cercano a la fecha del plan.
    const anio = Number(x.fin.slice(0, 4));
    const candidatas = (f.anio ? [f.anio] : [anio - 1, anio, anio + 1]).map((a) => enIso(a, f.mes, f.dia)).filter(Boolean)
      .sort((a, b) => Math.abs(diffDays(a, x.fin)) - Math.abs(diffDays(b, x.fin)));
    const escrita = candidatas[0];
    if (!escrita || escrita === x.fin || escrita === x.inicio) continue;
    avisos.push({ id: x.id, nombre: x.nombre, escrita, plan: x.fin, en: f.en, hasta: f.hasta, conAnio: Boolean(f.anio) });
  }
  return avisos;
}

// El texto con esa fecha puesta al día, si nadie lo cambió mientras tanto.
export function alcanceAlDia(texto, aviso) {
  const t = String(texto ?? '').normalize('NFC');
  const nueva = `${fmtCorto(aviso.plan)}${aviso.conAnio ? ` ${aviso.plan.slice(0, 4)}` : ''}`;
  return `${t.slice(0, aviso.en)}${nueva}${t.slice(aviso.hasta)}`;
}
