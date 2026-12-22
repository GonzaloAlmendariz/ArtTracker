// Reconoce en una nota las actividades del plan por su nombre. Los nombres
// reales son largos ("Revisión de inconsistencias y codificación") y en la nota
// se escribe una parte ("la codificación"), así que cada actividad se busca por
// la palabra principal de cada parte de su nombre y por cómo más se le dice.
import { formas } from './verbos.js';
import { nor } from './palabras.js';

// Cómo más se le dice a lo mismo en un proyecto de investigación.
const SINONIMOS = [
  ['campo', 'encuestas', 'recojo de datos', 'recojo'],
  ['codificacion', 'codificar', 'pregunta abierta'],
  ['tablas', 'tabulados', 'cuadros'],
  ['graficos', 'graficas'],
  ['presentacion', 'ppt', 'laminas', 'diapositivas'],
  ['informe', 'reporte'],
  ['limpieza', 'depuracion', 'base'],
  ['cuestionario', 'instrumento'],
  ['instrumento', 'cuestionario'],
  ['envio', 'entrega final', 'entregable final', 'entrega'],
  ['entrega', 'envio'],
  ['piloto', 'prueba piloto'],
];
// Palabras del nombre que no dicen de qué actividad se trata.
const VACIAS = new Set(
  'para sobre desde hasta este esta cada todo toda segun entre hacia como versión version final finales primer primera segundo segunda tercer tercera nuevo nueva parte partes etapa fase trabajo proceso equipo proyecto actividad tarea semana dias inicio cierre plan general varios varias proxima ultima'.split(
    ' ',
  ),
);
const UNION = '(?:\\s+(?:de|del|la|las|los|el|y|e|con|en|para|a|al|sobre))*';
const ORDINAL = {
  1: 'primer(?:o|a)?|1er|1ra|1',
  2: 'segund[oa]|2do|2da|2',
  3: 'tercer(?:o|a)?|3er|3ra|3',
  4: 'cuart[oa]|4to|4ta|4',
  5: 'quint[oa]|5to|5ta|5',
};

const raizDe = (w) =>
  w
    .replace(/(?:ciones|cion)$/, 'c')
    .replace(/(?:es|s)$/, '')
    .replace(/[aeo]$/, '')
    .slice(0, 8);
const palabrasDe = (nombre) => (nor(nombre).match(/[a-zñ]{3,}/g) ?? []).filter((w) => w.length > 3 || w === 'ppt');
const conPlural = (w) =>
  /cion(?:es)?$/.test(w)
    ? w.replace(/(?:es)?$/, '(?:es)?')
    : /s$/.test(w)
      ? `${w}?`
      : /[aeiou]$/.test(w)
        ? `${w}s?`
        : `${w}(?:es)?`;

// La parte del nombre que se usa al hablar de la actividad: "1er entregable",
// "Bases, tablas de frecuencias e informe" queda en "Bases".
export function nombreHablado(nombre, repetidos = new Set()) {
  let texto = String(nombre ?? '')
    .replace(/\s*\([^)]*\)/g, '')
    .trim();
  const [antes, ...despues] = texto.split(/\s*:\s+/);
  if (despues.length)
    texto = repetidos.has(nor(antes)) || /^(?:avance|etapa|fase)\b/i.test(antes) ? despues.join(' ') : antes;
  const corto = texto.split(/\s*,\s*|\s+(?:con|en|para|sobre|hasta|corrida|sin)\s+/)[0].trim();
  const partes = corto.length > 34 ? corto.split(/\s+(?:y|e)\s+/)[0] : corto;
  return partes || texto || String(nombre ?? '');
}

// Las palabras principales: la primera de cada parte separada por dos puntos,
// comas o "y"; si esa parte empieza con una palabra vacía, la siguiente.
function principales(nombre) {
  const salida = [];
  for (const parte of nor(nombre).split(/\s*[:;,(/]\s*|\s+(?:y|e)\s+/)) {
    const limpia = parte.replace(/^(?:de|del|el|la|los|las|un|una|su)\s+/, '');
    const palabra = (limpia.match(/[a-zñ]+/g) ?? []).find((w) => (w.length > 3 || w === 'ppt') && !VACIAS.has(w));
    if (palabra && !salida.includes(palabra)) salida.push(palabra);
  }
  return salida;
}

// Nivel de cada palabra: -1 el nombre completo, 0 "segundo entregable", 1 con lo que empieza el nombre,
// 1.5 la principal de otra parte ("tablas" en "Bases, tablas e informe"), 2 otra
// manera de decirlo y 4 el resto.
function preparar(actividades) {
  const propias = new Set(actividades.flatMap((t) => principales(t.n)));
  return actividades.map((t) => {
    const todas = palabrasDe(t.n);
    const cabezas = principales(t.n);
    const patrones = cabezas.map((w, k) => [conPlural(w), k ? 1.5 : 1]);
    const entero = nor(t.n).trim();
    if (/\s/.test(entero)) patrones.push([entero.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), -1]);
    const orden = nor(t.n).match(
      /\b([1-5])(?:er|ra|do|da|ro|to|ta|°|º)?\.?\s+([a-zñ]{5,})|\b([a-zñ]{5,})\s+(?:n[°º.]?\s*)?([1-5])\b/,
    );
    if (orden) {
      const n = orden[1] ?? orden[4];
      const w = orden[2] ?? orden[3];
      patrones.push([`(?:${ORDINAL[n]})\\s+${conPlural(w)}|${conPlural(w)}\\s+(?:n[°º.]?\\s*)?${n}`, 0]);
    }
    for (const [base, ...otras] of SINONIMOS) {
      if (!cabezas.some((w) => raizDe(w) === raizDe(base)) && !nor(t.n).includes(` ${base}`)) continue;
      const nivel = cabezas.some((w) => raizDe(w) === raizDe(base)) ? 2 : 3;
      if (nivel === 3 && !/^trabajo de /.test(nor(t.n))) continue;
      for (const w of otras) if (!propias.has(w)) patrones.push([w, 2]);
      if (nivel === 3) patrones.push([base, 1]);
    }
    for (const w of todas) if (!cabezas.includes(w) && !VACIAS.has(w)) patrones.push([conPlural(w), 4]);
    const macro = t.madre ? actividades.find((x) => x.id === t.madre) : null;
    return {
      t,
      raices: new Set(todas.map(raizDe)),
      // "El borrador de las tablas" es el borrador de esa macro y no de otra.
      deLaMacro: new Set(macro ? palabrasDe(macro.n).map(raizDe) : []),
      patrones: patrones.map(([fuente, nivel]) => ({ re: new RegExp(`\\b(?:${fuente})\\b`, 'g'), nivel })),
    };
  });
}

// Lo que no es la palabra principal solo cuenta si la nota habla de eso como
// tema ("los gráficos se atrasan"), no si es parte de otra cosa ("preparar el
// libro de códigos").
const ES_TEMA =
  /(?:^|[,;.]\s*|\s(?:y|pero)\s+|\b(?:termin|cerr|cierr|complet|acab|entreg|empez|empiez|arranc|atras|demor)[a-z]*\s+)(?:(?:con|en)\s+)?(?:el|la|los|las)\s+$/;

export function crearBuscador() {
  const indices = new WeakMap();
  const indiceDe = (lista) => {
    if (!indices.has(lista)) indices.set(lista, preparar(lista));
    return indices.get(lista);
  };
  // Primero lo que está en marcha, luego lo que viene y al final lo hecho.
  const turno = (t, hoy) =>
    (t.hecho ? 4000 + hoy - t.b : t.a <= hoy ? 0 : Math.min(1000, t.a - hoy)) + (t.madre ? 0.5 : 0);

  return function buscar(z, lista, hoy) {
    const halladas = [];
    for (const x of indiceDe(lista)) {
      for (const { re, nivel } of x.patrones) {
        for (const m of z.matchAll(re)) {
          if (nivel === 4 && !ES_TEMA.test(z.slice(0, m.index))) continue;
          // "Rosa entrega las tablas" es lo que hace; "la entrega", la actividad.
          if (/^entregas?$/.test(m[0]) && !/\b(?:la|una|las|de)\s+$/.test(z.slice(0, m.index)) && nivel > 0) continue;
          halladas.push({ x, i: m.index, l: m[0].length, nivel });
        }
      }
    }
    if (!halladas.length) return [];
    const enTexto = (z.match(/[a-zñ]{3,}/g) ?? []).map(raizDe);
    for (const h of halladas) {
      // La actividad cubre también el resto de su nombre: "la revisión de inconsistencias".
      for (;;) {
        const sigue = z.slice(h.i + h.l).match(new RegExp(`^${UNION}\\s+([a-zñ]{3,})\\b`));
        if (!sigue || !h.x.raices.has(raizDe(sigue[1]))) break;
        // "del informe" es un nombre aunque se escriba como el verbo.
        const esNombre = /\b(?:de|del|el)\s+\S+$/.test(sigue[0]);
        if (!esNombre && formas(sigue[1]).some((f) => /[pfa]/.test(f.t) && !f.n)) break;
        h.l += sigue[0].length;
      }
      // Y lo que va delante: "el trabajo de campo".
      const antes = z.slice(0, h.i).match(new RegExp(`\\b([a-zñ]{4,})${UNION}\\s+$`));
      if (antes && h.x.raices.has(raizDe(antes[1])) && !formas(antes[1]).some((f) => /[pfa]/.test(f.t) && !f.n)) {
        h.l += h.i - antes.index;
        h.i = antes.index;
      }
      h.dichas = enTexto.reduce((n, r) => n + (h.x.raices.has(r) ? 1 : h.x.deLaMacro.has(r) ? 0.6 : 0), 0);
      h.turno = turno(h.x.t, hoy);
    }
    halladas.sort((a, b) =>
      a.nivel - b.nivel && (a.nivel === 4 || b.nivel === 4 || a.nivel <= 0 || b.nivel <= 0)
        ? a.nivel - b.nivel
        : b.dichas - a.dichas || b.l - a.l || a.nivel - b.nivel || a.turno - b.turno || a.i - b.i,
    );
    const libres = [];
    for (const h of halladas) if (!libres.some((y) => h.i < y.i + y.l && y.i < h.i + h.l)) libres.push(h);
    libres.sort((a, b) => a.i - b.i);
    // "La entrega del informe" habla del informe, no del envío final.
    const directas = libres.filter((h, k) => {
      const otra = libres[k + 1];
      return !(
        h.nivel === 2 &&
        otra &&
        otra.nivel < 2 &&
        new RegExp(`^${UNION}\\s+$`).test(z.slice(h.i + h.l, otra.i))
      );
    });
    return directas.map(({ x, i, l }) => ({ t: x.t, i, l }));
  };
}

// Palabras de las actividades hacia las que se corrige un error de tipeo.
export const palabrasDeActividades = (actividades) =>
  [...new Set(actividades.flatMap((t) => principales(t.n)))].filter((w) => w.length > 6);
