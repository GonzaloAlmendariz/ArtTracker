// A quién se refiere un nombre que no es exactamente el de alguien del equipo:
// una letra de más o cambiada de lugar ("Crala"), un diminutivo ("Carlita"), un
// nombre que tienen dos personas o un apellido que no es el suyo. Se pregunta;
// sin respuesta, quien no se reconoce es alguien de fuera.
import { formas } from './verbos.js';
import { BIEN } from './palabras-comunes.js';
import { NO_ES_NOMBRE } from './personas.js';
import { nor } from './palabras.js';

// "Carlos" no es "Carla" mal escrito: un nombre que existe se respeta.
const NOMBRES = new Set((
  'aaron abel adela adrian adriana agustin alan alba alberto aldo alejandra alejandro alessandra alex alexander alexandra alexis alfonso alfredo alicia alonso alvaro amanda amelia ana anais andrea andres angel angela angelica angelo anibal antonella antonia antonio ariana ariel armando arturo augusto aurora barbara beatriz benjamin bernardo betty blanca brenda brian bruno bryan camila camilo carla carlo carlos carmen carolina catalina cecilia celeste celia cesar christian clara claudia claudio cristian cristina cristobal cynthia dalia dana daniel daniela dante dario david dayana debora delia denis diana diego dina dora edgar edith eduardo elena elias elisa elizabeth elsa elva emilia emilio emma enrique erica erick ernesto esteban ester esther eva fabian fabiana fabio fabiola fatima federico felipe felix fernanda fernando fiorella flor francisca francisco franco gabriel gabriela gerardo giancarlo gina gladys gloria gonzalo graciela guillermo gustavo hector helena henry hernan hilda hugo humberto ignacio ines irene iris irma isaac isabel isabella ivan ivana jaime janet javier jean jenny jessica jesus jimena joaquin joel johana jonathan jorge jose josue juan juana julia julian juliana julieta julio karen karina karla karol katherine kevin laura leandro leo leon leonardo leonel leticia lidia lila liliana lina lorena lorenzo lourdes lucas lucero lucia luciana luciano lucio luis luisa luz magaly manuel manuela marcela marcelo marcia marco marcos margarita maria mariana mariano maribel mariela marilu marina mario marisol marta martha martin mateo matias mauricio maximo mayra melissa mercedes micaela miguel milagros milena miriam moises monica nadia nancy natalia nelly nelson nestor nicolas nicole nilda noelia noemi nora norma octavio olga omar oscar pablo pamela paola patricia patricio paul paula paulina paulo pedro pilar rafael ramiro ramon raquel raul rebeca renata renato renzo ricardo rita roberta roberto rocio rodolfo rodrigo roger rolando romina ronald rosa rosario roxana ruben ruth salvador samuel sandra sandro santiago sara sebastian sergio silvana silvia sofia sonia stella susana tania teresa tomas ulises valentina valeria vanessa veronica vicente victor victoria violeta viviana walter wendy wilson ximena yolanda yuri zoila'
).split(' '));

// Una letra de más, de menos o distinta, o dos seguidas cambiadas de lugar.
function casiIgual(a, b) {
  if (a === b || Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1)
    || (x.length > 1 && x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

// "Brunito" y "Carmencita": lo que queda antes de "-ito" es el nombre sin su última vocal.
function esDiminutivo(w, nombre) {
  const raiz = w.match(/^(.{2,}?)c?it[oa]$/)?.[1].replace(/qu$/, 'c').replace(/gu$/, 'g');
  return Boolean(raiz) && (raiz === nombre || raiz === nombre.replace(/[aeo]$/, ''));
}

const primero = (p) => p.partes[0];
// Con dos personas del mismo nombre se escribe también el apellido.
const comoSeEscribe = (p, equipo) => (equipo.some((x) => x !== p && primero(x) === primero(p)) ? p.nombre.trim().split(/\s+/).slice(0, 2).join(' ') : p.n);

const PALABRA = /(?<![\p{L}\d@])\p{Lu}\p{L}{2,}(?![\p{L}\d])/gu;
const APELLIDO = /^\s+((?:del?\s+(?:l[ao]s?\s+)?)?\p{Lu}\p{Ll}{2,})(?!\p{L})/u;
const INICIAL = /^\s+(\p{Lu})(?!\p{L})/u;

// Los nombres de `texto` que hay que preguntar: { i, l, dicho, personas, fuera }.
// `fuera`: cómo se lee mientras no se conteste, si no es alguien del equipo.
export function nombresPorDecir(texto, plan) {
  const equipo = plan.personas.map((p) => ({ ...p, partes: nor(p.nombre).trim().split(/\s+/) }));
  const conocidas = new Set([...plan.fuera, plan.n, plan.c, ...plan.t.map((t) => t.n)].flatMap((n) => nor(String(n ?? '')).split(/[^a-zñ]+/)));
  const salida = [];
  for (const m of texto.matchAll(PALABRA)) {
    const w = nor(m[0]);
    const tras = texto.slice(m.index + m[0].length);
    const suyos = equipo.filter((p) => primero(p) === w);
    if (suyos.length) {
      const [conApellido, apellido] = tras.match(APELLIDO) ?? [];
      const inicial = nor(tras.match(INICIAL)?.[1] ?? '');
      const partes = nor(apellido ?? '').split(/\s+/);
      const esEl = (p) => (apellido ? partes.every((x) => p.partes.includes(x)) : inicial && p.partes[1]?.startsWith(inicial));
      if (apellido && !conocidas.has(partes.at(-1)) && !NO_ES_NOMBRE.has(partes.at(-1)) && !suyos.some(esEl)) {
        const dicho = m[0] + conApellido;
        salida.push({ i: m.index, l: dicho.length, dicho, personas: suyos, fuera: dicho });
      } else if (suyos.length > 1 && !apellido && !suyos.some(esEl)) salida.push({ i: m.index, l: m[0].length, dicho: m[0], personas: suyos });
      continue;
    }
    if (conocidas.has(w) || NO_ES_NOMBRE.has(w) || BIEN.has(w) || formas(w).length) continue;
    if (equipo.some((p) => p.partes.includes(w))) continue;
    const parecidos = equipo.filter((p) => esDiminutivo(w, primero(p)) || (!NOMBRES.has(w) && casiIgual(w, primero(p))));
    if (parecidos.length) salida.push({ i: m.index, l: m[0].length, dicho: m[0], personas: parecidos });
  }
  return salida;
}

const DE_ALGUIEN = new Set(['espera', 'enespera', 'pend', 'resp']);
// Solo si ese nombre queda a cargo de algo. Una vez dicho quién es, no se
// vuelve a preguntar en la misma nota.
export function preguntarQuienEs(texto, { plan, lecturas, anclas }) {
  const equipo = plan.personas.map((p) => ({ ...p, partes: nor(p.nombre).trim().split(/\s+/) }));
  const z = nor(texto);
  const vistos = new Set();
  return nombresPorDecir(texto, plan).flatMap((x) => {
    const dicho = nor(x.dicho);
    const enUna = lecturas.find((y) => x.i >= y.ini && x.i < y.fin && DE_ALGUIEN.has((y.op.o === 'duda' ? y.op.c : y.op).o));
    if (!enUna || vistos.has(dicho)) return [];
    if (anclas.some((a) => a.k === 'solo' && a.o === 'quien' && nor(a.dicho ?? '') === dicho)) return [];
    if (!x.fuera && x.personas.length > 1 && x.personas.some((p) => z.includes(p.partes.slice(0, 2).join(' ')))) return [];
    vistos.add(dicho);
    const opciones = [...x.personas].sort((a, b) => Number(b.como.includes(primero(b))) - Number(a.como.includes(primero(a)))).slice(0, 3)
      .map((p) => ({ o: 'quien', id: p.id, n: p.n, nombre: comoSeEscribe(p, equipo), dicho: x.dicho }));
    return [{ op: { o: 'duda', id: `q${x.i}`, c: opciones[0] }, opciones, ini: x.i, fin: x.i + x.l, v: { i: x.i, l: x.l } }];
  });
}
