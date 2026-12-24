// "Padrón de docentes, lo manda la DAA, para el 8 de enero" se separa en qué
// llega, de quién y para cuándo. Lee las fechas como las Notas.
import { hoyISO } from './domain.js';
import { aIso, deIso, dow } from './notas-plan/dias.js';
import { crearFechas } from './notas-plan/fechas-dichas.js';
import { nor } from './notas-plan/palabras.js';

// Quién lo manda, dicho con un verbo ("lo manda la DAA", "que nos pasa Elena").
const VERBO = '(?:manda|mandan|mandara|envia|envian|enviara|pasa|pasan|pasara|entrega|entregan|entregara|comparte|comparten|da|dan|trae|traen)';
// Sin coma ni "que", "lo" o "nos" no es un verbo: "Acta de entrega de equipos".
const PRONOMBRES = '(?:(?:nos|lo|los|las|me)\\s+)';
const CON_VERBO = new RegExp(`(?:[,;]\\s*(?:(?:que|y|la)\\s+)?${PRONOMBRES}*|\\s+(?:que\\s+(?:la\\s+)?${PRONOMBRES}*|${PRONOMBRES}+))${VERBO}\\s+(?=\\S)`);
// "de parte de Elena", o "de Elena" tras una coma o con mayúscula.
const DE_PARTE = /[\s,;]*\b(?:de parte de|por parte de|lo tiene|la tiene|viene de|llega de)\s+/;
const DE_COMA = /[,;]\s*de(?:l)?\s+(?=\S)/;
const DE_FINAL = /\s+de(l)?\s+(?=(?:la\s+|el\s+)?\p{Lu})/gu;
const ARTICULO = /^(?:el|la|los|las)\s+/i;
const limpio = (t) => t.replace(/^[\s,;.:]+|[\s,;.:]+$/g, '').replace(/\s+/g, ' ');
const mayuscula = (t) => (t ? t.charAt(0).toLocaleUpperCase('es') + t.slice(1) : t);

// `personas`: nombres del equipo, para reconocer "de elena" en minúsculas.
export function leerInsumo(frase, { hoy = hoyISO(), personas = [] } = {}) {
  let texto = String(frase ?? '');
  let para = null;
  const { fechas } = crearFechas({ hoy: deIso(hoy), esHabil: (n) => dow(n) % 6 !== 0 });
  const dichas = fechas(nor(texto), {}).filter((f) => !f.nula && !f.pas);
  const fecha = dichas.at(-1);
  if (fecha) {
    para = aIso(fecha.v0);
    texto = `${texto.slice(0, fecha.ti)}, ${texto.slice(fecha.ti + fecha.tl)}`.replace(/\b(?:para|antes de|hasta)\s*,/i, ',');
  }
  let de = '';
  const cortar = (inicio, fin) => {
    const resto = texto.slice(fin);
    const hasta = resto.search(/[,;.]|\s(?:para|antes)\s/);
    de = limpio(hasta < 0 ? resto : resto.slice(0, hasta)).replace(ARTICULO, '');
    texto = limpio(`${texto.slice(0, inicio)}${hasta < 0 ? '' : resto.slice(hasta)}`);
  };
  const llano = nor(texto);
  const m = CON_VERBO.exec(llano) ?? DE_PARTE.exec(llano) ?? DE_COMA.exec(llano);
  if (m && limpio(texto.slice(0, m.index))) cortar(m.index, m.index + m[0].length);
  else {
    // "Base de matrícula de Elena": el último "de" con nombre propio. Una sigla
    // o un nombre del equipo; "Encuesta de Clima" sigue siendo el qué.
    const nombres = personas.map((p) => nor(p).split(' ')[0]).filter((p) => p.length > 2);
    const cortes = [...texto.matchAll(DE_FINAL)];
    const ultimo = cortes.at(-1);
    const resto = ultimo ? limpio(texto.slice(ultimo.index + ultimo[0].length)).replace(ARTICULO, '') : '';
    if (ultimo && (/^\p{Lu}{2,}$/u.test(resto) || nombres.includes(nor(resto).split(' ')[0]))) cortar(ultimo.index, ultimo.index + ultimo[0].length);
    else {
      const enMinuscula = nombres.map((p) => new RegExp(`\\s+de\\s+${p}\\s*$`).exec(nor(limpio(texto)))).find(Boolean);
      if (enMinuscula) { texto = limpio(texto); cortar(enMinuscula.index, enMinuscula.index + enMinuscula[0].search(/\S+\s*$/)); }
    }
  }
  return { que: mayuscula(limpio(texto)).slice(0, 200), de: mayuscula(de).slice(0, 80), para };
}
