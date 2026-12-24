// Reconoce en una nota las actividades del plan por su nombre. Los nombres
// reales son largos ("Revisión de inconsistencias y codificación") y en la nota
// se escribe una parte ("la codificación"), así que cada actividad se busca por
// la palabra principal de cada parte de su nombre y por cómo más se le dice.
import { formas } from './verbos.js';
import { art, nor } from './palabras.js';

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
  ['forms', 'xlsforms', 'xlsform', 'formularios', 'formulario'],
  ['formularios', 'forms', 'form', 'xlsforms', 'xlsform'],
];
// Palabras del nombre que no dicen de qué actividad se trata.
export const VACIAS = new Set(
  'para sobre desde hasta este esta cada todo toda segun entre hacia como versión version final finales primer primera segundo segunda tercer tercera nuevo nueva parte partes etapa fase trabajo proceso equipo proyecto actividad tarea semana dias inicio cierre plan general varios varias proxima ultima lunes martes miercoles jueves viernes sabado domingo'.split(
    ' ',
  ),
);
// "Propuesta de gráficos": lo que la distingue es "gráficos".
const GENERICAS = new Set(['propuesta', 'elaboracion', 'preparacion', 'diseño', 'construccion']);
const UNION = '(?:\\s+(?:de|del|la|las|los|el|y|e|con|en|para|a|al|sobre))*';
const UNE = /^(?:del?|las?|los?|el|con|para|por|sobre|una?|unos|unas|que|entre|hasta)$/;
const ORDINAL = {
  1: 'primer(?:o|a)?|1er|1ra|1',
  2: 'segund[oa]|2do|2da|2',
  3: 'tercer(?:o|a)?|3er|3ra|3',
  4: 'cuart[oa]|4to|4ta|4',
  5: 'quint[oa]|5to|5ta|5',
};

export const raizDe = (w) =>
  w
    .replace(/(?:ciones|cion)$/, 'c')
    .replace(/(?:es|s)$/, '')
    .replace(/[aeo]$/, '')
    .slice(0, 8);
export const palabrasDe = (nombre) => (nor(nombre).match(/[a-zñ]{3,}/g) ?? []).filter((w) => w.length > 3 || w === 'ppt');
const conPlural = (w) =>
  /cion(?:es)?$/.test(w)
    ? w.replace(/(?:es)?$/, '(?:es)?')
    : /s$/.test(w)
      ? `${w}?`
      : /[aeiou]$/.test(w)
        ? `${w}s?`
        : `${w}(?:es)?`;

// "Codificación de la abierta (unos 400 casos)": lo que va entre paréntesis aclara.
export const sinAclaracion = (nombre) => String(nombre ?? '').replace(/\s*\([^)]*\)/g, '').trim() || String(nombre ?? '');

// Dónde va la aclaración de un nombre escrito entero: el "viernes" de "Comentarios
// de Censo (hasta el viernes)" es parte del nombre y no una fecha de la nota.
export function aclaracionesEn(texto, nombres) {
  if (!texto.includes('(')) return [];
  const z = nor(texto);
  return nombres.filter((n) => n.includes('(')).flatMap((n) => [...z.matchAll(new RegExp(enteroCon(nor(n).trim()), 'g'))]
    .flatMap((m) => [...m[0].matchAll(/\([^)]*\)/g)].map((p) => ({ i: m.index + p.index, l: p[0].length }))));
}

// La parte del nombre que se usa al hablar de la actividad: "1er entregable",
// "Bases, tablas de frecuencias e informe" queda en "Bases". Es para reconocerla:
// en la pantalla y en la nota va siempre el nombre completo (dueño, 23 dic).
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

// El nombre completo, aunque cambie una palabra de enlace: "envío de la oficina"
// por "envío a la oficina".
const ENLACE = /\\s\+(?:al?|del?|para|en|con)(?:\\s\+(?:el|la|los|las))?(?=\\s\+)/g;
const enteroCon = (nombre) => nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  .replace(ENLACE, '\\s+(?:al?|del?|para|en|con)(?:\\s+(?:el|la|los|las))?');

// Dos palabras seguidas del nombre dicen cuál es mejor que una: "el informe de
// campo" no es el informe final, y "las variables de cruce", un paso concreto.
function parejas(nombre) {
  const limpio = nor(nombre).replace(/\s*\([^)]*\)/g, '');
  const salida = [];
  for (const parte of limpio.split(/\s*[:;,]\s*/)) {
    const palabras = [...parte.matchAll(/[a-zñ]{3,}|\d{4}/g)].filter((m) => !UNE.test(m[0]));
    palabras.slice(1).forEach((b, k) => {
      const a = palabras[k];
      if (VACIAS.has(a[0]) && VACIAS.has(b[0])) return;
      salida.push(`${conPlural(a[0])}${UNION}\\s+${/\d/.test(b[0]) ? `(?:del?\\s+)?${b[0]}` : conPlural(b[0])}`);
    });
  }
  return salida;
}

// Nivel de cada palabra: -1 el nombre completo, 0 "segundo entregable", 0.5 dos palabras seguidas del nombre, 1 con lo que empieza el nombre,
// 1.5 la principal de otra parte ("tablas" en "Bases, tablas e informe"), 2 otra
// manera de decirlo y 4 el resto.
function preparar(actividades) {
  const propias = new Set(actividades.flatMap((t) => principales(t.n)));
  return actividades.map((t) => {
    const todas = palabrasDe(t.n);
    const cabezas = principales(t.n);
    const patrones = cabezas.map((w, k) => [conPlural(w), k ? 1.5 : 1]);
    const entero = nor(t.n).trim();
    if (/\s/.test(entero)) patrones.push([enteroCon(entero), -1]);
    const llano = nor(sinAclaracion(t.n)).trim();
    if (llano !== entero && /\s/.test(llano)) patrones.push([enteroCon(llano), -1]);
    const orden = nor(t.n).match(
      /\b([1-5])(?:er|ra|do|da|ro|to|ta|°|º)?\.?\s+([a-zñ]{5,})|\b([a-zñ]{5,})\s+(?:n[°º.]?\s*)?([1-5])\b/,
    );
    if (orden) {
      const n = orden[1] ?? orden[4];
      const w = orden[2] ?? orden[3];
      patrones.push([`(?:${ORDINAL[n]})\\s+${conPlural(w)}|${conPlural(w)}\\s+(?:n[°º.]?\\s*)?${n}`, 0]);
    }
    if (!t.madre && GENERICAS.has(cabezas[0])) {
      const segunda = todas.find((w) => w !== cabezas[0] && !VACIAS.has(w) && w !== 'tipos');
      if (segunda && !cabezas.includes(segunda)) patrones.push([conPlural(segunda), 1.5]);
    }
    for (const pareja of parejas(t.n)) patrones.push([pareja, 0.5]);
    // "El envío final" es el último envío del plan.
    if (/^envio\b/.test(entero) && !actividades.some((y) => y !== t && y.b > t.b && /^envio\b/.test(nor(y.n)))) patrones.push(['envio final', 0]);
    if (/^primera version\b/.test(nor(t.n))) patrones.push(['v1|version 1|version uno', 0.5]);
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
  /(?:^|[,;.]\s*|\s(?:y|pero)\s+|\b(?:termin|cerr|cierr|complet|acab|entreg|empez|empiez|arranc|atras|demor)[a-z]*\s+|\b(?:esta|estan|quedo|salio)\s+)(?:(?:hoy|ayer|ya|recien)\s+)?(?:(?:con|en)\s+)?(?:el|la|los|las)\s+$/;
// "Bruno hace el piloto" lo nombra; "preparar el libro" es otra tarea.
const traeVerbo = (antes) => { const k = antes.match(/([a-zñ]+)\s+(?:el|la|los|las)\s+$/); return Boolean(k) && formas(k[1]).some((f) => /[pfaxy]/.test(f.t) && !f.n); };
// "Callao cierra el 22", "- piloto: 14 de enero": al empezar el renglón va sin artículo.
const ABRE = /(?:^|\n)[\s\-–*•\d.)]*$/;
// Palabras que por sí solas dicen qué paso es, pero no de qué actividad.
const PASO = new Set(['borrador', 'revision', 'entrega', 'envio', 'version', 'avance', 'comentario', 'subsanacion', 'presentacion', 'final'].map((w) => raizDe(w)));

const FINAL = raizDe('final');
const soloPaso = (dicho) => (dicho.match(/[a-zñ]{3,}/g) ?? []).filter((w) => !UNE.test(w)).every((w) => PASO.has(raizDe(w)));

// "El reporte de inconsistencias", sin decir si el borrador o la revisión, es
// la actividad entera o su última entrega.
function deTodas(x, dicho, indice) {
  // "La estructura del informe", en "Propuesta de codificación y estructura del
  // informe", es el paso que se llama así.
  if (!x.t.madre) {
    const suyas = (dicho.match(/[a-zñ]{4,}/g) ?? []).map(raizDe);
    // "El comunicador", en "Revisión del comunicador y envío", es ese paso.
    if (suyas.length === 1 && !principales(x.t.n).some((w) => raizDe(w) === suyas[0])) {
      const justas = indice.filter((y) => y.t.madre === x.t.id && !y.t.hecho && [...y.raices].filter((w) => !PASO.has(w)).join() === suyas[0]);
      if (justas.length === 1) return justas[0];
    }
    if (suyas.length < 2 || suyas.includes(raizDe(principales(x.t.n)[0] ?? ''))) return x;
    const hijas = indice.filter((y) => y.t.madre === x.t.id && suyas.every((w) => y.raices.has(w)));
    return hijas.length === 1 ? hijas[0] : x;
  }
  const primera = raizDe(nor(x.t.n).match(/[a-zñ]+/)?.[0] ?? '');
  if (!x.t.madre || !PASO.has(primera)) return x;
  const dichas = (dicho.match(/[a-zñ]{4,}/g) ?? []).map(raizDe);
  if (dichas.some((w) => PASO.has(w) && w !== FINAL)) return x;
  const iguales = indice.filter((y) => y.t.madre === x.t.madre && dichas.every((w) => y.raices.has(w)));
  if (iguales.length < 2) return x;
  const macro = indice.find((y) => y.t.id === x.t.madre);
  return macro && dichas.some((w) => macro.raices.has(w)) ? macro : iguales.reduce((a, b) => (b.t.b >= a.t.b ? b : a));
}

export function crearBuscador() {
  const indices = new WeakMap();
  const indiceDe = (lista) => {
    if (!indices.has(lista)) indices.set(lista, preparar(lista));
    return indices.get(lista);
  };
  // Primero lo que está en marcha, luego lo que viene y al final lo hecho.
  const turno = (t, hoy) =>
    (t.hecho ? 4000 + hoy - t.b : t.a <= hoy ? 0 : Math.min(1000, t.a - hoy)) + (t.madre ? 0.5 : 0);

  // `tema`: la actividad de la que se venía hablando. "La entrega final" es la suya.
  return function buscar(z, lista, hoy, tema = null) {
    const madre = tema && (tema.madre ?? tema.id);
    const halladas = [];
    for (const x of indiceDe(lista)) {
      for (const { re, nivel } of x.patrones) {
        for (const m of z.matchAll(re)) {
          const antes = z.slice(0, m.index);
          if (nivel === 4 && !ES_TEMA.test(antes) && !traeVerbo(antes) && !(ABRE.test(antes) && !formas(m[0]).some((f) => !f.n))) continue;
          // "Rosa entrega las tablas" es lo que hace; "la entrega", la actividad.
          if (/^entregas?$/.test(m[0]) && !/\b(?:la|una|las|de)\s+$/.test(z.slice(0, m.index)) && nivel > 0) continue;
          // "Ayer se hicieron 45 encuestas" cuenta cuántas van; no es el trabajo de campo.
          if (/^(?:encuestas|entrevistas|casos)$/.test(m[0]) && /\d\s+$/.test(antes)) continue;
          // "Todavía no entrega los cruces": tampoco es la entrega.
          if (/^entregas?\s/.test(m[0]) && /\b(?:no|nos|me|se|le|les|ya|aun|todavia)\s+$/.test(antes)) continue;
          halladas.push({ x, i: m.index, l: m[0].length, nivel });
        }
      }
    }
    if (!halladas.length) return [];
    const enTexto = (z.match(/[a-zñ]{3,}/g) ?? []).map(raizDe);
    // "El campo y la supervisión" son dos actividades, aunque una sea "Supervisión de campo".
    const esOtra = (union, h) => /\s[ye]\s/.test(union) && !/\s[ye]\s/.test(nor(h.x.t.n));
    for (const h of halladas) {
      // La actividad cubre también el resto de su nombre: "la revisión de inconsistencias".
      for (;;) {
        const sigue = z.slice(h.i + h.l).match(new RegExp(`^${UNION}\\s+([a-zñ]{3,})\\b`));
        if (!sigue || !h.x.raices.has(raizDe(sigue[1])) || esOtra(sigue[0], h)) break;
        // "del informe" es un nombre aunque se escriba como el verbo.
        const esNombre = /\b(?:de|del|el)\s+\S+$/.test(sigue[0]);
        if (!esNombre && formas(sigue[1]).some((f) => /[pfa]/.test(f.t) && !f.n)) break;
        h.l += sigue[0].length;
      }
      // Y lo que va delante: "el trabajo de campo".
      const antes = z.slice(0, h.i).match(new RegExp(`\\b([a-zñ]{4,})${UNION}\\s+$`));
      if (antes && !esOtra(antes[0], h) && h.x.raices.has(raizDe(antes[1])) && !formas(antes[1]).some((f) => /[pfa]/.test(f.t) && !f.n)) {
        h.l += h.i - antes.index;
        h.i = antes.index;
      }
      // Tres palabras seguidas de su nombre pesan más que las sueltas del resto de la nota.
      const juntas = (z.slice(h.i, h.i + h.l).match(/[a-zñ]{3,}/g) ?? []).filter((w) => !UNE.test(w)).length;
      h.juntas = juntas > 2 ? juntas : 0;
      h.dichas = enTexto.reduce((n, r) => n + (h.x.raices.has(r) ? 1 : h.x.deLaMacro.has(r) ? 0.6 : 0), 0);
      h.turno = turno(h.x.t, hoy);
      h.suya = madre && (h.x.t.madre ?? h.x.t.id) === madre ? 1 : 0;
    }
    halladas.sort((a, b) =>
      a.nivel - b.nivel && (a.nivel === 4 || b.nivel === 4 || a.nivel <= 0 || b.nivel <= 0)
        ? a.nivel - b.nivel
        : b.juntas - a.juntas || b.dichas - a.dichas || b.suya - a.suya || b.l - a.l || a.nivel - b.nivel || a.turno - b.turno || a.i - b.i,
    );
    const libres = [];
    for (const h of halladas) if (!libres.some((y) => h.i < y.i + y.l && y.i < h.i + h.l)) libres.push(h);
    libres.sort((a, b) => a.i - b.i);
    // "La matriz…, la entrega final": el paso es de lo que se viene hablando.
    const madreDe = (h) => h.x.t.madre ?? h.x.t.id;
    libres.forEach((h, k) => {
      const de = k ? madreDe(libres[k - 1]) : madre;
      if (!de || madreDe(h) === de || !soloPaso(z.slice(h.i, h.i + h.l)) || libres[k + 1]?.x.t.id === madreDe(h)) return;
      const suya = halladas.find((y) => madreDe(y) === de && y.x.t.madre && y.i < h.i + h.l && h.i < y.i + y.l && soloPaso(z.slice(y.i, y.i + y.l)));
      if (suya) libres[k] = suya;
    });
    // "Tablas, mi revisión: 26": la actividad encabeza y el paso es lo que cambia.
    for (let k = libres.length - 1; k > 0; k -= 1) {
      const [a, b] = [libres[k - 1], libres[k]];
      if (b.x.t.madre && (b.x.t.madre === a.x.t.id || (b.x.t.madre === a.x.t.madre && !soloPaso((z.slice(a.i, a.i + a.l).match(/[a-zñ]{3,}/) ?? [''])[0]))) && /^\s*[,:(–-]?\s*(?:(?:el|la|los|las|mi|su)\s+)?$/.test(z.slice(a.i + a.l, b.i))) libres.splice(k - 1, 1);
    }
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
    return directas.map(({ x, i, l }) => ({ t: deTodas(x, z.slice(i, i + l), indiceDe(lista)).t, i, l, art: art(z.slice(i, i + l)) }));
  };
}

// Palabras de las actividades hacia las que se corrige un error de tipeo.
export const palabrasDeActividades = (actividades) =>
  [...new Set(actividades.flatMap((t) => principales(t.n)))].filter((w) => w.length > 6);
