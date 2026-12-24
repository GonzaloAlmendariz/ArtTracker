// "SAT-2026 se atrasa una semana", "El proyecto se adelanta dos días": habla de
// todo lo que falta y no de una actividad. Se pregunta antes de mover nada.
import { nor } from './palabras.js';

const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SE_MUEVE = '(?:(?:ya|tambien)\\s+)?se\\s+(?:nos\\s+)?(?:(?:va|esta|ha)\\s+(?:a\\s+)?)?(?:re)?(?:atras|tras|adelant|corr|poster|aplaz|desplaz)[a-z]*';
const ENLACE = '(?:(?:y|pero|tambien|ademas|entonces|por\\s+eso|asi\\s+que|bueno)\\s*,?\\s+)*';
const PORQUE = /^\s*(?:$|[,(]?\s*(?:porque|por|debido|ya\s+que|pues|a\s+causa|hasta)\b)/;

export const SE_MUEVE_ENTERO = new RegExp(`^(?:[-\\s]*\\d{2,4})?\\s+${SE_MUEVE}\\b`);

// Las frases de `texto` entre `ini` y `fin` que mueven el proyecto entero:
// { ini, fin, v, k }. `nombres`: cómo se le dice a este proyecto.
export function mueveElProyecto(texto, { ini, fin, nombres, capsulas }) {
  const suyo = nombres.map(nor).filter((n) => n.length > 2).sort((a, b) => b.length - a.length).map(escapar).join('|');
  const generico = '(?:todo\\s+)?el\\s+(?:proyecto|estudio|cronograma)(?:\\s+(?:completo|entero))?';
  const re = new RegExp(`^\\s*[-–•*]?\\s*${ENLACE}(?:${generico}${suyo ? `(?:\\s+(?:de\\s+)?(?:${suyo}))?|(?:${suyo})(?:-\\d{4})?` : ''})\\s+(${SE_MUEVE})\\b`);
  return [...texto.slice(ini, fin).matchAll(/[^.;?!\n]+[?]?/g)].flatMap((m) => {
    const z = nor(m[0]);
    const dicho = z.match(re);
    if (!dicho || /\?$/.test(z)) return [];
    const desde = ini + m.index;
    const verbo = desde + dicho[0].length - dicho[1].length;
    const dur = capsulas.find((c) => c.k === 'dur' && c.i >= verbo && c.i < desde + z.length);
    const k = dur?.v?.k;
    if (!k || !PORQUE.test(z.slice(dur.i + dur.l - desde)) || !/^\s*(?:en|unos|unas|como|otr[oa]s?)?\s*$/.test(z.slice(dicho[0].length, dur.i - desde))) return [];
    return [{ ini: desde + m[0].search(/\S/), fin: desde + m[0].trimEnd().length, v: { i: verbo, l: dicho[1].length }, k: /adelant/.test(dicho[1]) ? -k : k }];
  });
}
