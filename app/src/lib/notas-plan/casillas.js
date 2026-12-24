// Lo que otras notas dejaron pendiente ("Envía la base corregida") y una frase
// de la nota da por terminado ("Carla ya envió la base corregida"). Se mira
// después de leer la nota y solo en las frases que no dijeron otra cosa: sumar
// estos pendientes a las actividades del lector le hacía perder lecturas buenas.
// Siempre se pregunta: el nombre de un pendiente es una frase libre y se parece
// a otras (dueño, 23 dic).
import { raizDe } from './actividades.js';
import { nor } from './palabras.js';
import { formas } from './verbos.js';

const MAXIMO = 3;
const VACIAS = new Set('de del la el los las al en y a con por para que se un una lo le les su sus ya'.split(' '));
// Verbos que dan por hecho lo mismo.
const IGUALES = [
  ['enviar', 'mandar', 'pasar', 'despachar', 'entregar', 'remitir', 'compartir'], ['pedir', 'solicitar', 'reclamar'], ['revisar', 'chequear', 'ver'],
  ['limpiar', 'depurar'], ['preparar', 'armar', 'hacer', 'elaborar'], ['cargar', 'configurar'], ['escribir', 'redactar'],
];
// Con lo que se espera de alguien, basta con que haya llegado.
const LLEGO = ['llegar', 'recibir', 'enviar', 'mandar', 'entregar', 'pasar', 'responder', 'contestar'];
const TODAVIA_NO = /(?:^|\s)(?:no|ni|todavia|aun|faltan?|van? a|voy a|vamos a|hay que|deben?|manana|cuando|si|hasta que|siguen?|casi|porque|pq|por|(?:semana|mes|ano|dia|lunes|martes|miercoles|jueves|viernes) pasad[oa])(?=[\s,.;:]|$)|\?/;
const TERMINO = /(?:^|\s)(?:ya\s+(?:estan?|quedo|quedaron)|quedo|quedaron|list[oa]s?|termin(?:e|o|amos|aron)|acab(?:e|o|amos|aron)|complet(?:e|o|amos|aron))(?=[\s,.;:]|$)/;
const EN_PASADO = /^(\w{3,}?)(?:e|i|o|io|amos|imos|aron|ieron|[ai]d[oa]s?)$/;

const palabras = (t) => (nor(t).match(/[a-zñ0-9]+/g) ?? []).filter((w) => !VACIAS.has(w));
const tronco = (w) => w.replace(/(?:ar|er|ir|a|e)$/, '');
const verboDe = (w) => new Set([...formas(w).map((f) => f.v), ...(/[aei]r$/.test(w) ? [w] : [])]);
const mismoVerbo = (a, b) => a === b || IGUALES.some((g) => g.includes(a) && g.includes(b));

// ¿La frase dice que se hizo? Devuelve dónde está la palabra que lo dice.
function dondeLoDice(frase, dicho, accion, espera) {
  const quiere = [...verboDe(accion)];
  for (const m of dicho.matchAll(/[a-zñ]+/g)) {
    const w = m[0];
    // "Le paso la validación" es ahora; "le pasó", antes.
    if (/(?:^|\s)(?:l[aeo]s?|te|me)\s+$/.test(dicho.slice(0, m.index)) && /o$/.test(frase[m.index + w.length - 1])) continue;
    const pasado = formas(w).filter((f) => 'axd'.includes(f.t));
    if (pasado.some((f) => (espera && LLEGO.includes(f.v)) || quiere.some((v) => mismoVerbo(f.v, v)))) return { i: m.index, l: w.length };
    if (!formas(w).length && EN_PASADO.test(w) && w.match(EN_PASADO)[1] === tronco(accion)) return { i: m.index, l: w.length };
  }
  const fin = dicho.match(TERMINO);
  return fin && { i: fin.index + fin[0].search(/\S/), l: fin[0].trim().length };
}

// Las casillas que una frase da por terminadas: { cuales, v }. La primera palabra
// de una casilla es la acción; el resto, de qué se trata.
export function casillasTerminadas(frase, casillas) {
  const dicho = nor(frase);
  if (TODAVIA_NO.test(dicho)) return null;
  const dichas = new Set(palabras(frase).map(raizDe));
  const posibles = casillas.flatMap((c) => {
    const suyas = palabras(c.n);
    // "Respuesta del cliente", lo que se espera, no empieza con una acción.
    const accion = verboDe(suyas[0] ?? '').size ? suyas[0] : '';
    const cosa = accion ? suyas.slice(1) : suyas;
    const v = cosa.length && dichas.has(raizDe(cosa[0])) ? dondeLoDice(frase, dicho, accion, c.espera) : null;
    return v ? [{ c, v, entera: cosa.every((w) => dichas.has(raizDe(w))) }] : [];
  });
  const enteras = posibles.filter((x) => x.entera);
  // Con el primer nombre solo ("la presentación"), si hay una sola que lo lleva.
  const cuales = enteras.length ? enteras : posibles.length === 1 ? posibles : [];
  return cuales.length ? { cuales: cuales.slice(0, MAXIMO).map((x) => x.c), v: cuales[0].v } : null;
}

// Lo que las notas del proyecto dejaron pendiente y el plan no tiene, como una
// fila del plan que acompaña a la nota. `pendiente`: lib/notas-del-area.js.
export function casillasDePendiente({ hacer, espera, resolver }, { deIso, nombreDe }) {
  const fila = (x, mas) => {
    const rs = x.quienes.map(nombreDe).filter(Boolean);
    return { id: `nota:${x.id}`, tipo: x.clase, ref: x.entradaId, n: x.textos[0], r: rs[0] ?? null, rs, a: null, v: x.fecha ? deIso(x.fecha) : null, fin: null, ...mas };
  };
  const indice = (x) => Number(String(x.id).split(':').at(-1));
  return [
    ...hacer.filter((x) => x.clase === 'compromiso').map((x) => fila(x, { indice: indice(x), titulo: x.compromiso.titulo })),
    ...espera.filter((x) => x.clase === 'compromiso').map((x) => fila(x, { indice: indice(x), espera: true })),
    // Una nota por resolver que dejó varios asuntos no se cierra con uno.
    ...resolver.filter((x) => x.textos.length === 1).map((x) => fila(x)),
  ];
}
