// "…y en Censo el informe pasa al 11": dentro de una nota se habla también de
// otro proyecto. Ese pedazo se lee en el plan de ese proyecto y no en el que se
// venía escribiendo, donde movería una actividad que no es.
import { nor, suena } from './palabras.js';
import { SE_MUEVE_ENTERO } from './todo-el-proyecto.js';
import { formas } from './verbos.js';

const lista = (v) => (Array.isArray(v) ? v : []);
// Palabras de un nombre de proyecto que no dicen cuál es.
const COMUNES = new Set('estudio encuesta encuestas proyecto trabajo institucional institucionales nacional servicio evaluacion informe linea base campo programa sistema final inicial general interna interno anual escolar ciudadana ciudadano para sobre entre desde'.split(' '));

// Cómo se le dice de paso: el cliente, el código o una palabra propia del nombre.
// Dos palabras seguidas del nombre: "en clima laboral", "lo de movilidad escolar".
const parejasDe = (nombre) => {
  const palabras = nor(String(nombre ?? '')).split(/[^a-zñ]+/).filter(Boolean);
  return palabras.slice(1).map((w, i) => [palabras[i], w]).filter((par) => par.every((w) => w.length > 4) && !COMUNES.has(par[0])).map((par) => par.join(' '));
};

export function apodosDe(proyecto, todos) {
  const suyos = (p) => new Set([
    nor(String(p.cliente ?? '').trim()),
    ...nor(String(p.codigo ?? '')).split(/[-_\s\d]+/),
    ...nor(String(p.nombre ?? '')).split(/[^a-zñ]+/).filter((w) => w.length > 5),
    ...parejasDe(p.nombre),
  ].filter((x) => x.length > 2 && !COMUNES.has(x)));
  const ajenos = new Set(todos.filter((p) => p.id !== proyecto.id).flatMap((p) => [...suyos(p)]));
  return [...suyos(proyecto)].filter((x) => !ajenos.has(x)).sort((a, b) => b.length - a.length);
}

const ENLACE = '(?:(?:y|e|pero|ahora|aparte|tambien|ademas|igual|bueno|aca|alla|asi|luego|despues|entonces|o\\s+sea|mientras)\\s*,?\\s+)*';
const SOLO_ENLACE = new RegExp(`^\\s*${ENLACE}$`);
const CORTA = /[.;!?](?=\s|$)|,\s+(?=(?:y|pero|e|en|lo|el|la|los|las|esos?|esas?|aca|alla)\s)|\s(?=(?:y|pero|porque|entonces|mientras\s+que|o\s+sea|aca)\s)/g;
const SIGUE_AHI = /^\s*(?:alla|ahi|ese|esa|esos|esas|eso)\b/;

// Dónde se nombra un proyecto en `z`: { i, l, pid }. "Un norte" se dicta así y es "Unorte".
function menciones(z, proyectos) {
  const salida = [];
  for (const p of proyectos) {
    for (const apodo of p.apodos) {
      for (const m of z.matchAll(new RegExp(`(?<![a-zñ])${apodo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-zñ])`, 'g'))) salida.push({ i: m.index, l: m[0].length, pid: p.id });
    }
    // "Los formularios de capacita": el nombre a medio decir.
    for (const m of z.matchAll(/(?<=\b(?:de|del|en)\s+(?:la\s+|el\s+)?)[a-zñ]{6,}(?![a-zñ])/g)) {
      if (p.apodos.some((a) => a.length > m[0].length + 2 && !/\s/.test(a) && a.startsWith(m[0])) && !formas(m[0]).some((f) => f.t === 'i')) salida.push({ i: m.index, l: m[0].length, pid: p.id });
    }
    const suenan = new Set(p.apodos.filter((a) => a.length > 4 && !/\s/.test(a)).map(suena));
    for (const m of z.matchAll(/(?<![a-zñ])([a-zñ]{1,4}) ([a-zñ]{3,})(?![a-zñ])/g)) if (suenan.has(suena(m[1] + m[2]))) salida.push({ i: m.index, l: m[0].length, pid: p.id });
  }
  return salida.sort((a, b) => a.i - b.i);
}

// De quién es un pedazo. Solo cuenta si se habla de ese proyecto ("en Censo…",
// "el informe de Censo"), no si se dice con quién se está ("reunida con Censo").
function deQuien(z, a, b, nombrados, nombra) {
  const t = z.slice(a, b);
  for (const m of nombrados) {
    if (m.i < a || m.i >= b) continue;
    const antes = z.slice(a, m.i);
    // "Censo se atrasa una semana": el proyecto entero.
    if (new RegExp(`^\\s*[-–•*]?\\s*${ENLACE}(?:(?:el\\s+)?(?:proyecto|estudio)\\s+(?:de\\s+)?)?$`).test(antes) && SE_MUEVE_ENTERO.test(z.slice(m.i + m.l, b))) return m.pid;
    if (/\b(?:igual|mismo|como|asi)\s+(?:que\s+)?(?:en|de|con)\s+(?:la\s+|el\s+)?$/.test(antes)) continue;
    if (new RegExp(`^\\s*${ENLACE}(?:[a-zñ]+\\s+)?(?:(?:lo|los)\\s+)?(?:en|de|con)\\s+(?:la\\s+|el\\s+)?$`).test(antes)) return m.pid;
    if (/\b(?:(?:el|la|los|las|lo)\s+de|en)\s+(?:la\s+|el\s+)?$/.test(antes) && !/\best(?:a|oy|an|amos)\s+en\s+(?:la\s+|el\s+)?$/.test(antes)) return m.pid;
    if (/\s(?:del?)\s+(?:la\s+|el\s+)?$/.test(antes) && (nombra(m.pid, t) || /\b(?:el|la|los|las|al|del)\s+[a-zñ]+\s+del?\s+(?:la\s+|el\s+)?$/.test(antes))) return m.pid;
  }
  return null;
}

// Los pedazos de `texto` que son de otro proyecto: [{ i, fin, pid }].
// `nombra(pid, t)` dice si `t` nombra una actividad de ese plan.
export function deOtros(texto, base, proyectos, nombra) {
  const z = nor(texto);
  const nombrados = menciones(z, proyectos);
  if (!nombrados.some((m) => m.pid !== base)) return [];
  const cortes = [0, ...[...z.matchAll(CORTA)].map((m) => m.index + (m[0].trim() ? m[0].length : 0)), z.length];
  const salida = [];
  let actual = base;
  cortes.slice(1).forEach((b, k) => {
    const a = cortes[k];
    const t = z.slice(a, b);
    if (!t.trim()) return;
    // "Aparte, en Censo…": el enlace va con lo que sigue.
    if (SOLO_ENLACE.test(`${t} `) && k + 2 < cortes.length) { cortes[k + 1] = a; return; }
    const suyo = deQuien(z, a, b, nombrados, nombra);
    const abre = k === 0 || /[.;!?]\s*$/.test(z.slice(0, a));
    if (suyo) actual = suyo;
    else if (abre && !SIGUE_AHI.test(t)) actual = base;
    else if (actual !== base && !nombra(actual, t) && nombra(base, t)) actual = base;
    if (actual === base) return;
    const ultimo = salida.at(-1);
    if (ultimo && ultimo.pid === actual && ultimo.fin === a) ultimo.fin = b;
    else salida.push({ i: a, fin: b, pid: actual });
  });
  return salida;
}
