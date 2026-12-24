// Lo que falta de la palabra o el nombre que se empezó a escribir: se muestra en
// gris delante del cursor y Tab lo acepta. También arma las frases que un toque escribe
// ("Terminamos la codificación.") y lo que se agrega al elegir responsable o
// fecha desde el plan.
import { sinAclaracion } from './actividades.js';
import { MESES } from './dias.js';
import { art, con, larga, may, min, nor, plural } from './palabras.js';
import { formas } from './verbos.js';

// Con menos letras por poner, se teclean antes de leerlas.
export const valeOfrecer = (resto) => resto.trim().length >= 3;
const LETRA = /[\p{L}\p{N}]/u;
// Lo que une dos palabras de un nombre va con la que sigue: "de encuestadores".
const PRIMERA = /^\s*\S+/;
const CON_SU_ENLACE = /^(?:(?:de|del|la|el|los|las|y|a|para|con|en|por)\s+)*\S+/;
const ENLACE = /\s(?:de|del|para|con|por|entre)\s+$/;
// "La codificación"; un nombre que ya es una acción va sin artículo.
export const conArticulo = (n) => (formas(nor(n).match(/^[a-zñ]+/)?.[0] ?? '').some((f) => f.t === 'i') ? min(n) : con(n));
const sinVerbo = (n) => n.replace(/^\S+(?:ar|er|ir)\s+/i, '').replace(/^(?:el|la|los|las)\s+/i, '');

export function crearCompletar({ hoy, lector }) {
  const { quienes } = lector;
  const enEspera = (p) => p.e.filter((e) => !e.fin);
  const pendientes = (p) => p.p.filter((e) => !e.fin);

  // Lo que falta de un nombre ya empezado: "Uli", "la matriz de equi". Una
  // actividad se reconoce por su artículo ("la primera semana" no son "los
  // primeros hallazgos"). Si puede ser más de una, solo hasta donde coinciden.
  // Se ofrece una palabra a la vez (dueño, 23 dic); con `tras`, Tab acaba de poner
  // una y la siguiente se ofrece sin teclear nada.
  function restoDelNombre(p, z, tras) {
    if (!/[a-zñ0-9]$/.test(z) && !ENLACE.test(z) && !(tras && /\s$/.test(z))) return '';
    const personas = quienes(p);
    const cosas = [...p.t.map((t) => t.n), ...enEspera(p).map((e) => e.n), ...pendientes(p).map((e) => e.n)].filter(Boolean).map(sinAclaracion);
    const inicio = Math.max(...['.', ',', ';', ':', '\n', '('].map((x) => z.lastIndexOf(x))) + 1;
    for (const m of [...z.slice(inicio).matchAll(/(?<![a-zñ0-9])[a-zñ0-9]/g)].slice(-8)) {
      const dicho = z.slice(inicio + m.index);
      const articulo = z.slice(inicio, inicio + m.index).match(/(?:^|\s)(el|la|los|las|del|al)\s+$/)?.[1];
      const suelta = !z.slice(inicio, inicio + m.index).trim();
      const cabe = (n) => suelta || (articulo && art(n) === articulo.replace(/^(?:del|al)$/, 'el'));
      const suyos = [...(dicho.length > 2 ? personas : []), ...(dicho.length > 3 ? cosas.filter(cabe) : [])].filter((n) => nor(n).startsWith(dicho));
      if (!suyos.length) continue;
      const restos = suyos.map((n) => n.slice(dicho.length));
      // Con la palabra ya completa no hay nada que terminar.
      if (/\S$/.test(dicho) && restos.some((r) => !LETRA.test(r[0] ?? ''))) return '';
      let k = 0;
      while (k < restos[0].length && restos.every((r) => nor(r[k] ?? '') === nor(restos[0][k]))) k += 1;
      // Nunca se queda a media palabra.
      while (k > 0 && restos.some((r) => LETRA.test(r[k] ?? '') && LETRA.test(r[k - 1]))) k -= 1;
      const resto = restos[0].slice(0, k).trimEnd().replace(/(?:\s+(?:de|del|la|el|los|las|y|a|para|con|en|por))+$/, '');
      return resto.length > 1 ? resto.match(tras ? CON_SU_ENLACE : PRIMERA)?.[0].replace(/[,.;:]$/, '') ?? '' : '';
    }
    return '';
  }

  // En gris va solo lo que termina la palabra o el nombre que ya se empezó: qué
  // pasó, cuántos días y para cuándo lo dice quien escribe (dueño, 23 dic).
  function sigue(p, linea, tras = false) {
    const z = nor(linea);
    const mes = z.match(/\d\s+de\s+([a-z]{2,})$/)?.[1];
    if (mes) {
      const cual = [0, 1, 2, 3].map((k) => MESES[(new Date(hoy * 864e5).getUTCMonth() + k) % 12]).filter((x) => x.startsWith(mes) && x !== mes);
      return cual.length === 1 ? cual[0].slice(mes.length) : '';
    }
    const medida = z.match(/\b(\d+|un|una|dos|tres|cuatro|cinco|seis)\s+([a-zñ]{2,})$/);
    if (medida) {
      const una = /^(?:1|un|una)$/.test(medida[1]);
      const cual = (una ? ['día', 'semana'] : ['días', 'semanas']).find((x) => nor(x).startsWith(medida[2]) && nor(x) !== medida[2]);
      if (cual) return cual.slice(medida[2].length);
    }
    return restoDelNombre(p, z, tras);
  }

  const listo = (e) => {
    const que = sinVerbo(e.n);
    const genero = /a/.test(art(que)[1]) || art(que) === 'la' ? 'a' : 'o';
    return `${plural(que) ? `Ya están list${genero}s` : `Ya está list${genero}`} ${con(que)}.`;
  };
  const llego = (e) => `${plural(e.n) ? 'Llegaron' : 'Llegó'} ${conArticulo(e.n)}.`;

  // "Terminamos la codificación."; si el nombre ya es una acción, "Ya está lista la guía."
  const terminada = (t) => (/^(?!ayer|lugar)[a-zñ]{3,}(?:ar|er|ir)\s/.test(nor(t.n)) && conArticulo(t.n) === min(t.n) ? listo(t) : `Terminamos ${conArticulo(t.n)}.`);

  // Lo más probable que toque anotar hoy, un toque cada una.
  function rapidas(p) {
    const actividad = p.t.find((t) => !t.hecho && !t.hito && !t.madre && t.a <= hoy + 6);
    const pendiente = pendientes(p)[0];
    const espera = enEspera(p)[0];
    return [
      ...(pendiente ? [{ clase: 'pend', texto: listo(pendiente) }] : []),
      ...(espera ? [{ clase: 'espera', texto: llego(espera) }] : []),
      ...(actividad ? [
        { clase: 'hecho', texto: terminada(actividad) },
        { clase: 'fin', texto: `${may(conArticulo(actividad.n))} se atrasa${plural(actividad.n) ? 'n' : ''} ` },
      ] : []),
    ].slice(0, 3);
  }

  return { sigue, listo, llego, terminada, rapidas };
}

// Lo que se agrega al texto al elegir desde el plan: [dónde, cuánto se
// reemplaza, texto]. `x` es la lectura de esa frase.
const finDeFrase = (texto, x) => x.ini + texto.slice(x.ini, x.fin).replace(/[\s.;]+$/, '').length;
export function conQuien(texto, x, nombre) {
  const anuncia = x.v && texto.slice(x.ini, x.v.i).match(/(?:hay que|nos falta|falta|toca|tenemos que)\s*$/i);
  if (anuncia && /^[a-záéíóúñ]+(?:ar|er|ir)\b/i.test(texto.slice(x.v.i))) return [x.v.i - anuncia[0].length, anuncia[0].length, `${nombre} debe `];
  const fin = finDeFrase(texto, x);
  const fecha = texto.slice(x.ini, fin).match(/,?\s+para\s+(?:el|hoy|mañana)\b[^,]*$/i);
  return [fecha ? x.ini + fecha.index : fin, 0, `, ${nombre}`];
}
export const conFecha = (texto, x, dia) => [finDeFrase(texto, x), 0, ` para el ${larga(dia)}`];
