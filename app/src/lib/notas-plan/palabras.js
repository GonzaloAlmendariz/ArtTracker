// Palabras: sin tildes, con prisa y con errores. "la codificasion se atraza"
// se lee como "la codificacion se atrasa"; el texto de la nota no se toca.
import { conPronombre, VB } from './verbos.js';
import { BIEN } from './palabras-comunes.js';
import { dia, MESES } from './dias.js';

const ACE = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u', à: 'a', è: 'e', ì: 'i', ò: 'o', ù: 'u' };
export const nor = (t) => t.toLowerCase().replace(/[áéíóúüàèìòù]/g, (c) => ACE[c]);
// Un nombre puede traer signos ("Ana (apoyo)"): así se busca tal como está.
export const literal = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const may = (t) => t.charAt(0).toUpperCase() + t.slice(1),
  min = (t) => (/^[A-ZÁÉÍÓÚ]{2}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
export const larga = (n) => dia(n).getUTCDate() + ' de ' + MESES[dia(n).getUTCMonth()];
const DE_LA = /^(?:matriz|imagen|red|clave|fase|serie|sede|tesis|sintesis|sintaxis|parte)$/;
const DE_EL = /^(?:mapa|programa|esquema|problema|tema|sistema|diagrama|cronograma|dia)$/;
export const art = (n) => {
  const w = nor(n).split(' ')[0];
  if (DE_LA.test(w)) return 'la';
  if (DE_EL.test(w)) return 'el';
  return /(os|es)$/.test(w) && !/(ciones|bases)$/.test(w)
    ? 'los'
    : /(as|ciones|bases)$/.test(w)
      ? 'las'
      : /(a|ion|base|dad)$/.test(w)
        ? 'la'
        : 'el';
};
export const con = (n) => art(n) + ' ' + min(n);
export const plural = (n) => /s$/.test(art(n));

// Palabras escritas con prisa: se corrige solo hacia lo que el plan y el trabajo usan
const ABR = {
  q: 'que',
  xq: 'porque',
  pq: 'porque',
  porq: 'porque',
  pa: 'para',
  xa: 'para',
  tb: 'tambien',
  tmb: 'tambien',
  dsp: 'despues',
  sgte: 'siguiente',
  sgt: 'siguiente',
  prox: 'proxima',
  sem: 'semana',
  dias: 'dias',
  dia: 'dia',
  info: 'informe',
  codif: 'codificacion',
  mñn: 'manana',
  mñana: 'manana',
  mana: 'manana',
  mañana: 'manana',
  año: 'ano',
  d: 'de',
  dl: 'del',
  pal: 'para el',
  aver: 'a ver',
};
const CLAVE = [
  ...'lunes martes miercoles jueves viernes sabado domingo enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre semana semanas manana proxima codificacion presentacion revision limpieza informe graficos tablas cuestionario problema respuesta aprobacion confirmacion autorizacion todavia pendiente reunion responsable pueda puede pueden'.split(
    ' ',
  ),
  ...new Set(
    [...VB]
      .filter(
        ([w, l]) =>
          w.length > 5 &&
          l.some(
            (q) =>
              q.t !== 'd' &&
              /^(?:terminar|cerrar|entregar|empezar|iniciar|atrasar|retrasar|demorar|extender|adelantar|necesitar|enviar|mandar|responder|confirmar|esperar|preparar|revisar|elaborar|finalizar|coordinar|decidir|acordar|encargar|codificar|corregir|pasar|mover)$/.test(
                q.v,
              ),
          ),
      )
      .map((q) => q[0]),
  ),
];
export const suena = (w) =>
  w
    .replace(/h/g, '')
    .replace(/z|c(?=[ei])/g, 's')
    .replace(/v/g, 'b')
    .replace(/ll/g, 'y')
    .replace(/qu(?=[ei])/g, 'k')
    .replace(/g(?=[ei])/g, 'j')
    .replace(/m(?=[bp])/g, 'n')
    .replace(/(.)\1/g, '$1');
const SUENA = new Map(CLAVE.map((w) => [suena(w), w]));
export const dist = (a, b, tope) => {
  if (Math.abs(a.length - b.length) > tope) return 9;
  let q = null,
    u = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const r = [i];
    for (let j = 1; j <= b.length; j++) {
      r[j] = Math.min(u[j] + 1, r[j - 1] + 1, u[j - 1] + (a[i - 1] !== b[j - 1]));
      if (q && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) r[j] = Math.min(r[j], q[j - 2] + 1);
    }
    q = u;
    u = r;
  }
  return u[b.length];
};
// Cercanía de una palabra mal escrita a las de una lista. Se compara con las
// que empiezan igual; con las largas basta que coincidan las letras que siguen.
const cercana = (w, lista, tope) => {
  let mejor = { palabra: w, errores: 9 };
  for (const c of lista) {
    if (c[0] !== w[0] && !(c.length > 6 && c.slice(1, 4) === w.slice(1, 4))) continue;
    const errores = dist(w, c, tope);
    if (errores <= tope && errores < mejor.errores) mejor = { palabra: c, errores };
  }
  return mejor;
};
const vistas = new Map();
const haciaElTrabajo = (w) => {
  if (!vistas.has(w)) {
    const igual = SUENA.get(suena(w));
    vistas.set(w, igual ? { palabra: igual, errores: 0 } : cercana(w, CLAVE, w.length > 7 ? 2 : 1));
  }
  return vistas.get(w);
};
// `nombres` y `claves` son la gente y las actividades del proyecto. Cambian de
// un proyecto a otro y no se sabe qué palabras corrientes se les parecen
// ("cargos" y "Carlos", "propuesto" y "propuesta"), así que solo se corrige un
// error de teclado dentro de la palabra: en un nombre, una letra de más, de
// menos o cambiada de sitio; en una actividad, también una letra por otra.
const errorDeTeclado = (w, c, largo, cambiaLetra) =>
  c.length >= largo &&
  c[0] === w[0] &&
  c.at(-1) === w.at(-1) &&
  (cambiaLetra || c.length !== w.length || [...c].sort().join('') === [...w].sort().join('')) &&
  dist(w, c, 1) === 1;

export function corrige(w, { nombres = [], claves = [] } = {}) {
  if (Object.hasOwn(ABR, w)) return ABR[w];
  if (w.length < 5 || VB.has(w) || conPronombre(w) || BIEN.has(w) || nombres.includes(w) || claves.includes(w)) return w;
  const general = haciaElTrabajo(w);
  if (!general.errores) return general.palabra;
  return (
    nombres.find((n) => errorDeTeclado(w, n, 6, false)) ??
    claves.find((c) => errorDeTeclado(w, c, 7, true)) ??
    general.palabra
  );
}

// z: el texto llano; m[i]: dónde está cada letra en lo que se escribió
const ENTRO =
  'enero febrero marzo abril mayo junio julio agosto septiembre setiembre octubre noviembre diciembre'.split(' ');
export function llano(t, prop) {
  const c = nor(t)
    .replace(/[@#$*•]/g, ' ')
    .replace(/[“”"]/g, ' ');
  let z = '',
    i = 0;
  const m = [];
  for (const q of c.matchAll(/[a-zñ]+|[^a-zñ]+/g)) {
    const w = q[0],
      r = !/[a-zñ]/.test(w)
        ? w
        : w.length > 3 && /\d\s+de\s+$/.test(c.slice(0, q.index))
          ? ENTRO.map((x) => [dist(x, w, 2), x])
              .sort((a, b) => a[0] - b[0])
              .filter((x) => x[0] < 3)[0]?.[1] || w
          : // "Terminó", con tilde, nunca es "el término": se lee como "acabó".
            w === 'termino' && /ó$/i.test(t.slice(q.index, q.index + w.length))
            ? 'acabo'
            : corrige(w, prop);
    for (let j = 0; j < r.length; j++) m.push(q.index + (r.length === w.length ? j : Math.min(j, w.length - 1)));
    if (r.length < w.length) m[m.length - 1] = q.index + w.length - 1;
    z += r;
    i = q.index + w.length;
  }
  m.push(t.length);
  return { z, m };
}
