// Lo que puede seguir en la frase, según el plan: se muestra en gris delante
// del cursor y Tab lo acepta. También arma las frases que un toque escribe
// ("Terminamos la codificación.") y lo que se agrega al elegir responsable o
// fecha desde el plan.
import { crearCalendario, MESES } from './dias.js';
import { art, con, larga, may, min, nor, plural } from './palabras.js';
import { formas } from './verbos.js';

const INFINITIVO = '(?!ayer|lugar)[a-zñ]{3,}(?:ar|er|ir)(?:lo|la|los|las|le|les)?\\b';
const OBLIGA = '(?:deben?|tienen? que|van? a|quedan? en|se encargan? de|le toca)';
const COMIENZOS = ['Se decidió ', 'Terminamos ', 'Falta ', 'Hay que ', 'Ya está listo '];
const FINALES = ['necesita', 'termina el', 'se atrasa', 'semana', 'responde por'];

// "La codificación"; un nombre que ya es una acción va sin artículo.
const conArticulo = (n) => (formas(nor(n).match(/^[a-zñ]+/)?.[0] ?? '').some((f) => f.t === 'i') ? min(n) : con(n));
const sinVerbo = (n) => n.replace(/^\S+(?:ar|er|ir)\s+/i, '').replace(/^(?:el|la|los|las)\s+/i, '');
const escapar = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function crearCompletar({ hoy, esHabil, lector, equipo }) {
  const { mas, sig } = crearCalendario(esHabil);
  const { acts, fechas, quienes } = lector;
  const nuestros = equipo.map((x) => (typeof x === 'string' ? x : x.n));
  const enEspera = (p) => p.e.filter((e) => !e.fin);
  const pendientes = (p) => p.p.filter((e) => !e.fin);
  const dicho = (n) => larga(sig(n));

  function trasEspacio(p, linea) {
    const z = nor(linea);
    if (!z.trim()) return '';
    const abiertas = p.t.filter((t) => !t.hecho && !t.madre && !t.hito);
    const enCurso = abiertas.find((t) => t.a <= hoy) ?? abiertas[0] ?? p.t.find((t) => !t.hecho);
    if (!enCurso) return '';
    const comienzo = z.length > 2 && COMIENZOS.find((x) => x.length > z.length && nor(x).startsWith(z) && nor(x).trim() !== z);
    if (comienzo) return comienzo.slice(z.length);

    const mes = z.match(/\d\s+de\s+([a-z]+)$/)?.[1];
    if (mes) {
      const cerca = [0, 1, 2, 3].map((k) => MESES[(new Date(hoy * 864e5).getUTCMonth() + k) % 12]);
      const cual = cerca.find((x) => x.startsWith(mes) && x !== mes);
      return cual ? cual.slice(mes.length) : '';
    }
    // "2 d", "una se": días o semanas.
    const medida = z.match(/\b(\d+|un|una|dos|tres|cuatro|cinco|seis)\s+([a-zñ]+)$/);
    if (medida) {
      const una = /^(?:1|un|una)$/.test(medida[1]);
      const cual = (medida[1] === 'una' ? ['semana'] : una ? ['día', 'semana'] : ['días', 'semanas']).find((x) => nor(x).startsWith(medida[2]) && nor(x) !== medida[2]);
      return cual ? cual.slice(medida[2].length) : '';
    }
    // El porqué es de quien escribe: ahí solo se terminan los nombres.
    const porque = /\b(?:porque|ya que|debido a|por)\s[^.;]*$/.test(z);
    // "El campo se atra": lo que le pasa a una actividad.
    const pasa = !porque && z.match(/\bse ([a-zñ]{2,})$/)?.[1];
    if (pasa) {
      const varias = plural(acts(z, p).at(-1)?.t.c ?? '');
      const cual = (varias ? ['atrasan', 'adelantan', 'mantienen'] : ['atrasa', 'adelanta', 'mantiene']).find((x) => x.startsWith(pasa) && x !== pasa);
      return cual ? cual.slice(pasa.length) : '';
    }
    const palabra = z.match(/(?:^|[\s@#])([a-zñ]{2,})$/)?.[1];
    if (palabra) {
      const nombres = [...quienes(p), ...p.t.filter((t) => !t.madre).map((t) => min(t.c)), ...enEspera(p).map((e) => min(e.n))];
      const cual = [...(palabra.length > 2 ? nombres : []), ...(!porque && (palabra.length > 2 || palabra === 'se') ? FINALES : [])].find((x) => nor(x).startsWith(palabra) && x.length - palabra.length > 1);
      return cual ? cual.slice(palabra.length) : '';
    }
    if (!/\s$/.test(linea) || porque) return '';

    const y = z.trimEnd();
    const ultima = y.split(/\s+/).at(-1);
    const persona = quienes(p).find((n) => y === nor(n) || y === `@${nor(n)}`);
    const nombrada = acts(z, p).filter((h) => !h.t.hecho).at(-1);
    const actividad = nombrada?.t;
    if (persona && nuestros.includes(persona)) {
      const suya = p.t.find((t) => t.r === persona && !t.hecho && !t.hito && !t.madre);
      return suya && suya.a <= hoy + 40 ? `necesita 2 días más para ${conArticulo(suya.c)}` : 'debe ';
    }
    if (persona) {
      const e = enEspera(p).find((x) => x.de === persona);
      return e ? `mandó ${conArticulo(e.n)}` : 'no responde por ';
    }
    if (/necesitan?$/.test(y)) {
      const quien = quienes(p).find((n) => z.includes(nor(n)));
      return `2 días más para ${conArticulo((p.t.find((t) => t.r === quien && !t.hecho && !t.madre) ?? enCurso).c)}`;
    }
    if (/\b(\d+|un|una|dos|tres|cuatro|cinco)\s+(dia|semana)s?$/.test(y) && /necesit/.test(z)) return `más para ${conArticulo((actividad ?? enCurso).c)}`;
    if (/\b(mas|antes)$/.test(y) && !actividad) return `para ${conArticulo(enCurso.c)}`;
    if (/se (atrasan?|adelantan?)$/.test(y)) return '2 días';
    if (/\b(terminan?|pasan?|quedan?) (el|al|para el)$/.test(y) && actividad) return dicho(mas(Math.max(actividad.b, hoy), 2));
    const esperado = enEspera(p)[0];
    if (/^(ya )?(llego|llegaron|nos llego)$/.test(y) && esperado) return conArticulo(esperado.n);
    if (/^(terminamos|ya esta listo|se termino)$/.test(y)) {
      const pendiente = /listo/.test(y) && pendientes(p)[0];
      return pendiente ? con(sinVerbo(pendiente.n)) : conArticulo(enCurso.c);
    }
    if (/^falta$/.test(y) && p.fuera[0]) return `la respuesta de ${p.fuera[0]}`;
    // "La codificación": lo más común es decir cuándo termina.
    if (nombrada && /^(?:la|el|los|las)?\s*$/.test(z.slice(0, nombrada.i)) && z.slice(nombrada.i + nombrada.l).trim() === '') {
      return `${plural(actividad.c) ? 'terminan' : 'termina'} el ${dicho(mas(Math.max(actividad.b, hoy), 2))}`;
    }
    const encargo = nuestros.length && new RegExp(`(?:${nuestros.map((n) => escapar(nor(n))).join('|')})\\s+(?:${OBLIGA}\\s+)?${INFINITIVO}(?:\\s+\\S+){2,}$`);
    if (encargo && encargo.test(y) && !fechas(z).length && !/^(el|la|los|las|de|para|a|en|con|y)$/.test(ultima)) return 'para el ';
    return '';
  }

  // Después de una palabra completa no hace falta teclear el espacio.
  function sigue(p, linea) {
    const directa = trasEspacio(p, linea);
    if (directa || !/[a-záéíóúñ]$/i.test(linea)) return directa;
    const tras = trasEspacio(p, `${linea} `);
    return tras && !/^para el /.test(tras) ? ` ${tras}` : '';
  }

  const listo = (e) => {
    const que = sinVerbo(e.n);
    const genero = /a/.test(art(que)[1]) || art(que) === 'la' ? 'a' : 'o';
    return `${plural(que) ? `Ya están list${genero}s` : `Ya está list${genero}`} ${con(que)}.`;
  };
  const llego = (e) => `${plural(e.n) ? 'Llegaron' : 'Llegó'} ${conArticulo(e.n)}.`;

  // "Terminamos la codificación."; si el nombre ya es una acción, "Ya está lista la guía."
  const terminada = (t) => (/^(?!ayer|lugar)[a-zñ]{3,}(?:ar|er|ir)\s/.test(nor(t.c)) && conArticulo(t.c) === min(t.c) ? listo({ n: t.c }) : `Terminamos ${conArticulo(t.c)}.`);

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
        { clase: 'fin', texto: `${may(conArticulo(actividad.c))} se atrasa${plural(actividad.c) ? 'n' : ''} ` },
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
