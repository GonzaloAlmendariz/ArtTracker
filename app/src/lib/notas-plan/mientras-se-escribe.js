// Qué se enseña de la nota mientras se escribe. Cada palabra se vuelve a leer, y a
// mitad de una frase lo leído cambia de una palabra a otra: "terminó el 15" es otra
// cosa que "terminó el 15 de enero". Mientras se teclea solo sale lo que ya se leyó
// igual dos palabras seguidas y nada de lo que estaba a la vista se va; en la pausa,
// o al cerrar la oración, se ve lo que la nota dice (dueño, 23 dic).

// Lo que quedó a medias: "inicia la", "pasa al", "el 15 de", "así que".
const COLGADA = /(?:^|\s)(?:el|la|los|las|un|una|unos|unas|lo|le|les|se|al?|del?|en|con|por|para|sin|y|e|o|u|ni|no|que|qué|así|asi|si|cuando|como|porque|pero|mi|mis|tu|tus|su|sus|este|esta|estos|estas|ya|muy|hasta|desde|entre|sobre|según|segun|yo|(?:atras|retras|adelant|corre)\p{L}*\s+\d+)\s*$/iu;
// "Listo el", "se atrasan 1": la palabra que viene puede cambiarlo todo.
const FALTA_UNA = /(?:^|\s)(?:el|la|los|las|al|del?|un|una|\d+)\s+$/iu;
const CERRADA = /[;!?\n]\s*$|(?<!\b[ap])\.\s+$|\p{L}{2}\.$/u;
export const oracionCerrada = (dicho) => CERRADA.test(dicho);
export const quedaColgada = (dicho) => COLGADA.test(dicho);

// "El campo se atrasa", a medio escribir: antes de decir cuánto no es un problema.
const SE_CORRE = /atras|retras|demor|tard|posp|poster|aplaz|extien/i;
const SIN_CUANTO = /^(?:\s+(?:hasta|para|al?|el|unos|unas))*(?:\s+(?!por)[\p{L}\d]+){0,2}\s*$/u;
const faltaDecirCuanto = (x, texto, cursor) => x.op.o === 'riesgo' && x.v && cursor >= x.v.i && cursor <= x.fin + 1
  && SE_CORRE.test(texto.slice(x.v.i, x.v.i + x.v.l)) && SIN_CUANTO.test(texto.slice(x.v.i + x.v.l, cursor));

const firma = ({ op, pid }) => JSON.stringify([pid, op.o, op.t ?? op.id, op.v, op.k, op.q, op.r, op.hora, op.igual, op.c]);
export const mismaLectura = (a, b) => a.ini === b.ini && firma(a) === firma(b);
const siempre = (x) => x.op.o === 'sobre' && !x.op.igual;
const incompleta = (x) => x.op.o === 'duda' || (x.op.o === 'pend' && (![].concat(x.op.r ?? []).length || !x.op.v));
const queDice = ({ op }) => (op.o === 'duda' ? op.c.o : op.o);
const sinNombre = (x) => x.op.o === 'pend' && !x.op.q;
const seCruzan = (a, b) => a.ini < b.fin && b.ini < a.fin;

// `cursor`: dónde se escribe, o null si no se está escribiendo. `asentada`: hubo
// una pausa.
// Devuelve la nota con las lecturas a la vista; `desde` guarda en qué palabra se
// leyó cada una por primera vez.
export function loQueSeVe(nota, antes, { cursor = null, asentada = true } = {}) {
  const { texto } = nota;
  const hastaAqui = cursor == null ? texto : texto.slice(0, cursor);
  const palabras = (hastaAqui.match(/\S+(?=\s)/g) ?? []).length;
  const desde = new Map(nota.lecturas.map((x) => { const f = `${x.ini}${firma(x)}`; return [f, antes?.desde.get(f) ?? palabras]; }));
  const completa = cursor == null || (asentada && !quedaColgada(hastaAqui));
  const sinCuanto = (x) => cursor != null && faltaDecirCuanto(x, texto, cursor);
  // Lo que ya estaba a la vista conserva su clave: no vuelve a entrar en la pantalla.
  const deja = (lecturas) => {
    const suya = new Map(lecturas.map((x) => [x, antes?.nota.lecturas.find((y) => mismaLectura(x, y))?.clave]));
    const tomadas = new Set([...suya.values()].filter(Boolean));
    const visibles = lecturas.filter((x) => cursor == null || !(sinNombre(x) || (x.sinEntender && !x.cerrada))).map((x) => ({ ...x, clave: suya.get(x) ?? (tomadas.has(x.clave) ? `${x.clave}_${x.ini}` : x.clave) })).map((x) => (sinCuanto(x) ? { ...x, op: { o: 'sobre', t: x.op.t } } : x));
    return { nota: { ...nota, lecturas: visibles, capsulas: nota.capsulas.filter((c) => c.k !== 'ver' || visibles.some((x) => x.v?.i === c.i)) }, desde };
  };
  if (completa || !antes) return deja(nota.lecturas);
  const deAntes = antes.nota.lecturas.filter((x) => !siempre(x));
  const firmes = nota.lecturas.filter((x) => siempre(x) || deAntes.some((y) => mismaLectura(x, y))
    || (!incompleta(x) && !FALTA_UNA.test(hastaAqui.slice(0, hastaAqui.search(/\S*$/))) && palabras > desde.get(`${x.ini}${firma(x)}`)));
  const dichas = firmes.filter((x) => !siempre(x));
  // Lo que estaba a la vista se queda mientras su frase siga escrita y nada la reemplace.
  const reemplaza = (y, x) => mismaLectura(x, y) || (y.op.id && y.op.id === x.op.id) || (seCruzan(x, y) && queDice(y) === queDice(x));
  const quedan = deAntes.filter((x) => texto.startsWith(antes.nota.texto.slice(x.ini, x.fin), x.ini) && !dichas.some((y) => reemplaza(y, x)));
  return deja([...firmes, ...quedan].sort((a, b) => a.ini - b.ini));
}
