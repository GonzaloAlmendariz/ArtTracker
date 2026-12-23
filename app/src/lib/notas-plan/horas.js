// La hora dicha en una nota: "a las 5pm", "a las 10 de la mañana", "17:30", "al
// mediodía". El plan va por días; la hora se guarda con lo que cambió la nota.
import { nor } from './palabras.js';

const NUM = { una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };
const DICHA = new RegExp(
  `(?<![\\d/.,-])((?:\\b(?:a|para|hasta|desde|tipo|como\\s+a|antes\\s+de|despues\\s+de)\\s+)?\\blas?\\s+)?(\\d{1,2}|\\b(?:${Object.keys(NUM).join('|')}))(?:[:.](\\d{2})(?!\\d)|\\s+y\\s+(media|cuarto)\\b)?`
    + '(?:\\s*(a\\.?\\s?m\\b\\.?|p\\.?\\s?m\\b\\.?|hrs?\\b\\.?|horas\\b|h\\b))?(?:\\s+(?:de|en|por)\\s+la\\s+(manana|tarde|noche)\\b)?',
  'g',
);
// "A las 3 encuestas" no es una hora: detrás de la hora se cierra la idea.
const CIERRA = /^\s*(?:$|[,.;:)\n]|(?:y|e|o|pero|porque|con|para|por|que|en|del?|al?|hoy|manana|el|la|los|las|se|ya|mas\s+o\s+menos|hora)\b)/;
const CON_LAS = /\b(?:a|para|hasta|tipo|de)\s+las?\s+$/;
const MEDIODIA = /\b((?:al|a)\s+)medio\s?dia\b/g;

// [{ i, l, desde, fin, v }]: `i` y `l`, la hora; de `desde` a `fin`, con su "a las".
export function horasEn(texto) {
  const z = nor(texto);
  const salida = [];
  for (const m of z.matchAll(DICHA)) {
    const [todo, antes = '', numero, minutos, parte, marca, momento] = m;
    const articulo = /\blas?\s+$/.test(antes);
    let hora = NUM[numero] ?? Number(numero);
    const min = minutos ? Number(minutos) : parte === 'media' ? 30 : parte === 'cuarto' ? 15 : 0;
    const deReloj = Boolean(minutos && z[m.index + antes.length + numero.length] === ':');
    if (hora > 23 || min > 59 || !(marca || deReloj || (articulo && (momento || parte || minutos)) || CON_LAS.test(antes))) continue;
    // "Las 5 horas" son cinco horas de algo.
    if (/^h/.test(marca ?? '') && !CON_LAS.test(antes) && !deReloj) continue;
    // El punto de "p.m." puede ser también el de la oración: se deja para ella.
    const conPunto = todo.endsWith('.') && (!/\..*\./.test(marca ?? '') || !/^\s+[a-zñ]/.test(texto.slice(m.index + todo.length)));
    const fin = m.index + todo.length - (conPunto ? 1 : 0);
    if (!marca && !momento && !CIERRA.test(z.slice(fin))) continue;
    if (/^p/.test(marca ?? '') || /tarde|noche/.test(momento ?? '')) hora = hora < 12 ? hora + 12 : hora;
    else if (/^a/.test(marca ?? '') || momento === 'manana') hora = hora === 12 ? 0 : hora;
    // Sin decirlo, en horario de trabajo: a la una es de la tarde.
    else if (hora >= 1 && hora <= 6 && !/^0/.test(numero)) hora += 12;
    const i = m.index + antes.length;
    salida.push({ i, l: fin - i + (conPunto && /\..*\./.test(marca) ? 1 : 0), desde: m.index, fin, v: `${String(hora).padStart(2, '0')}:${String(min).padStart(2, '0')}` });
  }
  for (const m of z.matchAll(MEDIODIA)) salida.push({ i: m.index + m[1].length, l: m[0].length - m[1].length, desde: m.index, fin: m.index + m[0].length, v: '12:00' });
  return salida.sort((a, b) => a.i - b.i);
}

export const horaValida = (v) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v ?? '');
export function horaDicha(v) {
  const [h, m] = v.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'p. m.' : 'a. m.'}`;
}
export const aLas = (v) => `A la${/^(?:01|13):/.test(v) ? '' : 's'} ${horaDicha(v)}`;
