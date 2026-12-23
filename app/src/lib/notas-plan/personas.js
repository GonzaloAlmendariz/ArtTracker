// Quién aparece en una nota: el equipo, la gente de fuera que el proyecto ya
// conoce (el cliente, a quien se le espera algo) y los nombres que se escriben
// por primera vez ("falta la respuesta de Rosa").
import { formas } from './verbos.js';
import { BIEN } from './palabras-comunes.js';
import { nor } from './palabras.js';

export const NO_ES_NOMBRE = new Set(
  (
    'lunes martes miercoles jueves viernes sabado domingo enero febrero marzo abril mayo junio julio agosto septiembre setiembre octubre noviembre diciembre navidad ' +
    'el la los las un una lo su sus mi mis yo tu ella ellos ellas nosotros usted ustedes esto eso esta este estos estas ese esa todo toda todos todas nada nadie alguien algo cada otro otra otros otras ' +
    'hoy ayer manana ya no si aun todavia tambien pero porque cuando donde como para con sin por de del al en a y e o que se me nos le les luego despues antes ahora mejor igual solo casi segun ' +
    'equipo proyecto reunion avance pendiente pendientes acuerdo acuerdos nota notas tema correo plan final excel word ppt pptx pdf csv web'
  ).split(' '),
);
const TRAS = /(?:^|[\s(,])(?:de|del|a|al|con|por|que|y|e|la|el|para)\s+$/i;
const EMPIEZA = /(?:^|[.!?:;\n(])[\s\-–•*]*$/;

export function nombresSueltos(texto, conocidas) {
  const letras = texto.match(/\p{L}/gu) ?? [];
  if (
    letras.length > 12 &&
    letras.filter((c) => c === c.toUpperCase() && c !== c.toLowerCase()).length > letras.length * 0.6
  )
    return [];
  const salida = [];
  for (const m of texto.matchAll(/(?<![\p{L}\d])(\p{Lu}\p{L}+)(?:\s+((?:del|de\s+l[ao]s?)\s+)?(\p{Lu}\p{Ll}{2,}))?(?![\p{L}])/gu)) {
    const w = nor(m[1]);
    const antes = texto.slice(0, m.index);
    if (NO_ES_NOMBRE.has(w) || conocidas.has(w) || BIEN.has(w)) continue;
    if (EMPIEZA.test(antes)) {
      // Al empezar la frase todo va con mayúscula: es una persona si lo que
      // sigue es lo que hizo o hará ("Rosa confirmó", "Rosa todavía no manda").
      const sigue = nor(texto.slice(m.index + m[0].length)).match(
        /^\s+(?:(?:ya|no|aun|todavia|me|nos|le|les|se|lo|la|tambien)\s+)*([a-zñ]+)/,
      );
      if (formas(w).length || !sigue || !formas(sigue[1]).some((f) => /[paf]/.test(f.t) && !f.n)) continue;
    } else if (!TRAS.test(antes) || formas(w).some((f) => f.t !== 'd')) continue;
    // "Jorge del Río" es una sola persona.
    const segunda = m[3] && !conocidas.has(nor(m[3])) && !NO_ES_NOMBRE.has(nor(m[3])) ? ` ${m[2] ?? ''}${m[3]}` : '';
    if (!salida.includes(m[1] + segunda)) salida.push(m[1] + segunda);
  }
  return salida;
}

// Dónde se nombra a cada quien en el texto llano. `eq` dice si es del equipo;
// de una persona se reconoce el nombre solo o con apellido.
export function crearPersonas({ equipo, yo }) {
  const delEquipo = equipo.map((x) => (typeof x === 'string' ? { n: x, como: [nor(x)] } : x));
  const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patron = (como) => new RegExp(`(?<![a-zñ])(?:${como.map(escapar).join('|')})(?![a-zñ])`, 'g');
  const nuestras = delEquipo.map((x) => ({ ...x, re: patron(x.como) }));
  const deFuera = new Map();
  const reDe = (n) => {
    if (!deFuera.has(n)) deFuera.set(n, patron([nor(n)]));
    return deFuera.get(n);
  };
  return function gentes(p, z) {
    const r = [];
    const pon = (n, re, eq) => {
      for (const m of z.matchAll(re)) r.push({ n, i: m.index, l: m[0].length, eq, x: m[0] });
    };
    for (const x of nuestras) pon(x.n, x.re, true);
    for (const n of p.fuera) pon(n, reDe(n), false);
    // "El cliente", sin decir cuál, es el del proyecto.
    for (const m of z.matchAll(/(?<=(?<![a-zñ])(?:el|al|del|nuestro)\s+)cliente(?![a-zñ])/g))
      r.push({ n: p.cliente || 'Cliente', i: m.index, l: 7, eq: false, x: 'cliente' });
    if (yo) for (const m of z.matchAll(/\byo\b/g)) r.push({ n: yo, i: m.index, l: 2, eq: true, yo: 1, x: 'yo' });
    r.sort((a, b) => a.i - b.i || b.l - a.l);
    return r.filter((q, k) => !r.slice(0, k).some((o) => q.i < o.i + o.l));
  };
}
