// Cómo se habla y cómo se dicta. El lector entiende frases ordenadas ("Andrés
// debe armar la plantilla"); al hablar se dice "ya, entonces que Andrés vaya
// armando la plantilla, ¿no?". Aquí se quitan las muletillas y se llevan los
// giros del habla a la forma que el lector conoce. El texto de la nota no se
// toca: de cada letra se recuerda de dónde salió.
import { VB } from './verbos.js';
import { DL, ME, NN } from './fechas-dichas.js';

const FECHA = `(?:(?:para|hasta|al)\\s+)?(?:(?:el\\s+)?(?:${DL}\\s+)?${NN}(?:\\s+de\\s+${ME})?\\b|(?:el\\s+)?${DL}\\b|hoy\\b|manana\\b)`.replace(/\((?!\?)/g, '(?:');
const INFINITIVO = '[a-zñ]{2,}(?:ar|er|ir)';
const GERUNDIO = '[a-zñ]+(?:ando|iendo|yendo)';
const PERSONA = '__quien__';

const infinitivoDe = (w, tiempos) => {
  const limpia = w.replace(/(?:me|nos|le|les|lo|la|los|las|se)$/, '');
  return [w, limpia].map((x) => (VB.get(x) ?? []).find((f) => tiempos.includes(f.t))?.v).find(Boolean) ?? null;
};
const deGerundio = (w) => infinitivoDe(w, 'g') ?? w.replace(/ando$/, 'ar').replace(/iendo$/, 'er');

const esTercera = (w) => (VB.get(w) ?? []).some((f) => f.t === 'p' && !f.n) && !VB.has(`${w}s`);
const deTu = (m, pro, w, antes) => (esTercera(w) ? `${antes}${pro ? (pro.startsWith('te') ? 'se ' : pro) : ''}${w}` : null);

// Con coma o sin ella: "o sea", "este…", "la verdad". Lo que puede querer decir
// algo ("listo", "ya", "nada") solo se quita entre pausas.
const MULETILLA = '(?:o\\s+sea(?:\\s+que)?|osea(?:\\s+que)?|la\\s+verdad(?:\\s+es)?(?:\\s+que)?|como\\s+que(?!\\s+(?:no|si)\\b)|en\\s+realidad|de\\s+hecho|basicamente|obviamente|justamente|e+h+|m{2,}|mmm|pues(?=\\s*[,.;?!]|\\s*$)|me\\s+entiendes|me\\s+explico|como\\s+te\\s+(?:digo|decia)|como\\s+les\\s+(?:digo|decia)|por\\s+si\\s+acaso|mientras\\s+tanto|por\\s+(?:su|mi)\\s+(?:lado|parte)|digamos(?!\\s+(?:para\\s+)?(?:el|al|la|hoy|manana|\\d)\\b))';
const AL_EMPEZAR = '(?:bueno|a\\s+ver|mira|miren|oye|oigan|lo\\s+que\\s+(?:pasa|sucede)\\s+es\\s+que|el\\s+(?:tema|asunto|problema)\\s+es\\s+que|la\\s+cosa\\s+es\\s+que|resulta\\s+que|sucede\\s+que|(?:te|les|le)\\s+(?:cuento|comento|aviso|informo)\\s+que|(?:agrega|anota|apunta|registra|pon)\\s+que(?=\\s))';
const ENTRE_PAUSAS = '(?:nada|este|ya|ya\\s+pues|ok|okey|okay|listo|perfecto|genial|claro|dale|si|entonces)';

// [lo que se dice, cómo lo lee el lector]. $1 conserva lo que se escribió.
const GIROS = [
  // Pegado al dictar o al teclear: "27de enero", "el27".
  [`(\\d)(?!\\s+de\\s)\\s?de?(?:\\s?e)?\\s+(?=${ME})`, '$1 de '],
  [/\bel(?=\d)/, 'el '],

  // ── Muletillas ──
  [`(?<=^|[\\n.;:!?]\\s*)${AL_EMPEZAR}\\s*,?\\s*`, ''],
  [`(?<=^|[\\n.;:!?,]\\s*)(?:y\\s+)?${ENTRE_PAUSAS}\\s*(?:,|\\.{3}|…)\\s*`, ''],
  [`\\s*,\\s*${MULETILLA}\\s*,?\\s*|\\s*${MULETILLA}\\s*,\\s*`, ', '],
  [`(?<=^|\\s)${MULETILLA}(?=\\s|$)\\s*`, ''],
  [/(?<!\b(?:en|de|para|a|con|por|que|es)\s)\beste\s+(?=(?:el|la|los|las|que|como|pero|entonces|un|una)\s)/, ''],
  [/(?<=^|[\n.;:!?]\s*)(?:,\s*)+/, ''],
  // "…, ¿no?" pide asentir, no es una pregunta.
  [/(?<!¿[^.?!\n]*)\s*(?:,\s*¿?|¿)\s*(?:no|no cierto|no es cierto|verdad|cierto|ya|si|ok|esta bien|de acuerdo|me explico|me entiendes)\s*\?\s*(?=(?:entonces|y|pero|porque|asi)\b)/, ', '],
  [/(?<!¿[^.?!\n]*)\s*(?:,\s*¿?|¿)\s*(?:no|no cierto|no es cierto|verdad|cierto|ya|si|ok|esta bien|de acuerdo|me explico|me entiendes)\s*\?/, '.'],
  [/(?<!\b(?:que|o|aun|todavia|si|ya|pero|y|creo)\s*)\s+no\s+(?=(?:entonces|pero|porque|asi que)\s)/, ', '],

  // ── Una fecha por otra ──
  [/\ba\s+mas\s+tardar\s*,?\s*/, ''],
  [/\bque\s+no\s+pase\s+del?\s+(?=\d|el\s|[a-z])/, 'termina el '],
  [`\\b(?:ya\\s+)?no\\s+(es|sera|sale|termina|cierra|acaba|empieza|arranca|queda|va|se\\s+entrega|entregamos|terminamos|cerramos|llega)\\s+${FECHA}\\s*,?\\s*(?:sino\\s+que|sino|si\\s+no|pero\\s+si|ahora\\s+es|ahora|es|sera|seria|mejor|pasa|va\\s+a\\s+ser)\\s+(?=(?:para|al?|el|hoy|manana|hasta)\\b)`, '$1 '],
  [`\\b(?:ya\\s+)?no\\s+(?:salio|sale|termino|cerro|llego|se\\s+pudo|pudo\\s+salir|va\\s+a\\s+salir)\\s+${FECHA}\\s*(?:,|pero|sino)\\s*(?=[a-zñ]+)`, ''],
  [`\\biban?\\s+a\\s+(?:salir|terminar|ser|estar|cerrar|acabar|entregarse|empezar)\\s+${FECHA}\\s*,?\\s*(?:pero\\s+)?(?:(?:al\\s+final|ahora|finalmente)\\s+)?`, ''],
  [`\\b(?:pero\\s+)?ahora\\s+(?:es|sera|seria|va|queda)\\s+(?=(?:para\\s+)?(?:el\\s|hoy|manana|${DL}))`, 'queda '],
  [`\\bse\\s+(?:hace|hara|realiza|realizara|lleva\\s+a\\s+cabo|da|dara)\\s+(?=${FECHA})`, 'sera '],
  [/\b(?:(?:les|nos|le|me)\s+)?(?:(?:va|van)\s+a\s+(?:tomar|demorar|durar)|toma|toman|demora|demoran|dura|duran|tomara|durara)\s+(?=hasta\s)/, 'termina '],
  [/\bse\s+van?\s+a\s+(atrasar|retrasar|demorar|adelantar|correr|mover|alargar|extender|complicar)\b/, (m) => `se ${m[1]}a${/van/.test(m[0]) ? 'n' : ''}`],

  // ── De tú, en la reunión: "Samuel, tú terminas la codificación el 22" ──
  [`\\b(${PERSONA})\\s*,?\\s*¿?\\s*(?:me\\s+|nos\\s+)?(?:puedes|podrias|puede|podria)\\s+(?:por\\s+favor\\s+)?(${INFINITIVO})(?:me|nos)?\\b([^?.\\n]*)\\?`, '$1 debe $2$3.'],
  [`\\b(${PERSONA})\\s*,?\\s*(?:tu\\s+)?(?:me\\s+|nos\\s+)?(te\\s+|lo\\s+|la\\s+|los\\s+|las\\s+)?([a-zñ]{3,})s\\b`, (m) => deTu(m, m[2], m[3], `$1 `)],
  [`(?<=\\b${PERSONA}\\b[^.;\\n]*\\by\\s+)(te\\s+|lo\\s+|la\\s+|los\\s+|las\\s+)?([a-zñ]{3,})s\\b`, (m) => deTu(m, m[1], m[2], '')],
  [`\\b(lo|la|los|las)\\s+([a-zñ]{2,})s\\s+tu\\s*,?\\s*(?=${PERSONA}\\b)`, (m) => (esTercera(m[2]) ? `$1 ${m[2]} ` : null)],

  // ── Lo que se espera o falta, dicho al revés ──
  [/(?<=^|[\n.;,]\s*)(?:(?:y|pero)\s+)?(?:todavia|aun)\s+no\s+(?:nos|me)\s+(?:mandan?|envian?|pasan?|dan?|entregan?|comparten?)\s+(?=(?:el|la|los|las|su|una?)\s)/, 'estamos esperando '],
  [/(?<=^|[\n.;,]\s*)(?:a\s+(?:la|las|los)|al)\s+[a-zñ]+(?:\s+[a-zñ]+){0,4}?\s+les?\s+faltan?\s+(?=(?:el|la|los|las|una?)\s)/, 'falta '],
  [`\\by\\s+(?:me|nos)\\s+(lo|la|los|las)\\s+(?:pasa|manda|envia|entrega|da)n?\\s+(?=${FECHA})`, ', $1 termina '],

  // "Suelen atrasarse" cuenta cómo es, no cambia nada.
  [`\\bsuelen?\\s+(?:tambien\\s+)?${INFINITIVO}(?:se)?\\b(?:\\s+tambien)?(?:\\s+${NN}\\s+(?:dias?|semanas?))?`, ''],

  [/\b(?:les?\s+(?:pongo|ponemos|doy|damos)|(?:pon|da|dar)le)\s+(?=hasta\s)/, 'termina '],
  // "Los de la agencia" es la agencia.
  [`\\b(?:los|la\\s+gente|el\\s+equipo)\\s+de\\s+(?:la\\s+)?(?=${PERSONA}\\b)`, ''],

  // ── Encargos ──
  [`(?:\\b(?:le\\s+(?:dije|digo|pedi|pido|encargue|comente|escribi)|dile|pidele|avisale)\\s+a\\s+)?(?:\\bque\\s+)?\\b(${PERSONA})\\s*,?\\s+(?:que\\s+)?vaya\\s+(?:a\\s+)?(${GERUNDIO})\\b`, (m) => `$1 debe ${deGerundio(m[2])}`],
  [`\\b(hay\\s+que|tiene\\s+que|tengo\\s+que|tenemos\\s+que|debe|va\\s+a|voy\\s+a|vamos\\s+a|toca)\\s+ir\\s+(${GERUNDIO})\\b`, (m) => `$1 ${deGerundio(m[2])}`],
  [`\\b(?:le\\s+(?:dije|digo|pedi|pido|encargue|comente|escribi)|dile|pidele|avisale|recuerdale|diganle)\\s+a\\s+(${PERSONA})\\s+que\\s+(?:(?:me|nos|le|les|se|lo|la|los|las)\\s+)?([a-zñ]+)\\b`, (m) => (infinitivoDe(m[2], 'sp') ? 'que $1 $2' : null)],
  [`\\b(?:recuerdale|encargale|le\\s+encargue)\\s+a\\s+(?=${PERSONA})`, 'pedirle a '],
  [`\\b(${PERSONA})\\s+(?:me\\s+|nos\\s+)?(?:quedo|quedaron|quedamos)\\s+en\\s+(?:que\\s+)?(?:(?:me|nos)\\s+)?(${INFINITIVO})(?:me|nos|le|les)?\\b`, '$1 debe $2'],
  [`\\b(${PERSONA})\\s+se\\s+(?:compromete|comprometen|comprometio|comprometieron|ofrecio|ofrece)\\s+a\\s+`, '$1 debe '],
  [`\\b(${PERSONA})\\s+se\\s+(?:va\\s+a\\s+encargar|encargo|esta\\s+encargando|hace\\s+cargo|hara\\s+cargo|va\\s+a\\s+hacer\\s+cargo|va\\s+a\\s+ocupar|ocupa)\\s+de(?=l?\\s)`, '$1 se encarga de'],
  [`\\b(?:agrega|anota|apunta|crea|registra|suma|pon)(?:me)?\\s+(?:una?\\s+|otra?\\s+)?(tarea|pendiente|encargo)\\b`, '$1'],
  [`\\b(?:(?:le\\s+)?(?:dale|damos|doy|den|denle|dar|darle|demos|demosle))\\s+a\\s+(${PERSONA})\\s+`, '$1 necesita '],
  [`\\b(?:hable|hablamos|converse|conversamos|me\\s+reuni|nos\\s+reunimos|estuve|coordine)\\s+con\\s+(${PERSONA})\\s*(?:,|:|\\by\\b)?\\s*(?=(?:me\\s+|nos\\s+|le\\s+|ya\\s+|se\\s+)*(?:necesita|pide|pidio|dice|dijo|quiere|va|termina|entrega|manda|empieza|responde|confirma)\\b)`, '$1 '],

  [`\\b(${PERSONA})\\s*,?\\s*(?:porfa|porfavor|por\\s+favor)\\s*,?\\s*(?=(?:el|la|los|las)\\s)`, '$1 necesito '],

  [`\\b(${PERSONA})\\s+(?:me|nos)\\s+debe\\s+(?=(?:el|la|los|las|una?)\\s)`, '$1 debe entregar '],
  [`(?:\\bque\\s+)?\\b(${PERSONA})\\s+(?:me|nos)\\s+tengan?\\s+(?:listo\\s+|lista\\s+)?(?=(?:el|la|los|las|una?)\\s)`, '$1 debe tener '],

  // ── Lo que me toca ──
  [`\\b(?:recuerdame|recuerdenme|recordarme|hazme\\s+acordar(?:\\s+de)?|que\\s+no\\s+se\\s+me\\s+(?:olvide|pase)|no\\s+me\\s+(?:puedo|debo)\\s+olvidar\\s+de|no\\s+olvidarme\\s+de|tengo\\s+pendiente)\\s+(?=${INFINITIVO})`, 'tengo que '],
  [`\\b(?:no\\s+(?:te\\s+|se\\s+|nos\\s+)?olvid(?:es|en|ar|arnos|arse|emos)|que\\s+no\\s+se\\s+(?:nos\\s+)?(?:olvide|pase)|acuerdate|acordarse|acordemonos)\\s+(?:de\\s+)?(?=${INFINITIVO})`, 'hay que '],
  [/\b(?:no\s+(?:te\s+|se\s+|nos\s+)?olvid(?:es|en|ar|arnos|arse|emos)|que\s+no\s+se\s+(?:nos\s+)?(?:olvide|pase)|acuerdate|acordarse|acordemonos)\s+de\s+(?=(?:el|la|los|las)\s)/, 'falta '],

  // ── "la entrega" no siempre es la entrega final ──
  [`\\b(la|lo|los|las)\\s+entrega(n?)\\s+(?=${PERSONA}\\b)`, '$1 termina$2 '],
  [`(?<=\\b${PERSONA}\\b[^.;\\n]*,\\s*)(la|lo|los|las)\\s+entrega(n?)\\s+(?=${FECHA})`, '$1 termina$2 '],
  // "Lo hace Andrés para el 20": con su fecha, es cuándo lo termina.
  [`\\b(la|lo|los|las)\\s+(?:hace|hara|va\\s+a\\s+hacer)\\s+(${PERSONA})\\s+(?=para\\s+(?:el\\s|hoy|manana))`, '$1 termina $2 '],
  // "…y yo lo reviso": lo hace el otro.
  [/\s*(?:,|\by\b)\s*(?:luego\s+|despues\s+)?yo\s+(?:solo\s+)?(?:lo|la|los|las)\s+(?:reviso|valido|apruebo|miro|corrijo)(?=\s*(?:[.;\n]|$))/, ''],
];

const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const compilados = new Map();
const reglas = (nombres) => {
  const clave = nombres.join('|');
  if (!compilados.has(clave)) {
    if (compilados.size > 60) compilados.clear();
    const quien = nombres.length ? `(?:${nombres.map(escapar).join('|')})` : '(?!)';
    compilados.set(clave, GIROS.map(([re, a]) => [new RegExp((re.source ?? re).replaceAll(PERSONA, quien), 'dg'), a]));
  }
  return compilados.get(clave);
};
// Sin ninguna de estas palabras la frase ya está como la lee el lector.
const PISTA = /\?|\dd|\d\s+d\s?e?\s|\bel\d|\b(?:o sea|osea|verdad|como|realidad|hecho|basicamente|obviamente|justamente|e+h+|m{2,}|pues|me|digamos|bueno|a ver|miren?|oye|oigan|es que|que|cuento|comento|aviso|informo|agrega|anota|apunta|registra|pon|crea|suma|nada|este|ya|ok|okey|okay|listo|perfecto|genial|claro|dale|si|entonces|no|iban?|ahora|se|dura|duran|toma|toman|demora|demoran|hasta|ir|dije|pedi|dile|pidele|avisale|recuerda[a-z]*|encarg[a-z]*|quedo|quedaron|quedamos|porfa|porfavor|favor|damos|doy|den[a-z]*|hable|hablamos|converse|conversamos|reuni[a-z]*|estuve|coordine|acord[a-z]*|acuerdate|hazme|tengo|entregan?|yo|suelen?|hace|hara|hacer|los de|gente|equipo|les?|ponle|mientras|parte|lado|acaso|todavia|aun|faltan?|tardar|tu|debe|tengan?|pued[a-z]+|podria[a-z]*|[a-zñ]{3,}s)\b/;

// Recibe el texto llano y de dónde salió cada letra (palabras.js). Devuelve lo
// mismo ya ordenado y `texto(a, b)`, lo que se escribió en ese tramo sin las
// muletillas y con los giros ya cambiados.
export function comoSeDice(llano, escrito, nombres = []) {
  let { z, m } = llano;
  // `puesta`: letra que puso un giro. `salto`: justo antes se quitó algo.
  let puesta = new Uint8Array(z.length + 1);
  let salto = new Uint8Array(z.length + 1);
  if (PISTA.test(z)) {
    for (const [re, a] of reglas(nombres)) {
      re.lastIndex = 0;
      let nz = '';
      const nm = [];
      const np = [];
      const ns = [];
      let u = 0;
      const pasar = (desde, hasta) => {
        for (let k = desde; k < hasta; k += 1) { nm.push(m[k]); np.push(puesta[k]); ns.push(salto[k]); }
        nz += z.slice(desde, hasta);
      };
      for (const q of z.matchAll(re)) {
        const molde = typeof a === 'function' ? a(q) : a;
        if (molde == null || !q[0]) continue;
        pasar(u, q.index);
        let cerca = q.index;
        let quitado = true;
        for (const parte of molde.split(/(\$\d)/)) {
          if (!parte) continue;
          if (/^\$\d$/.test(parte)) {
            const [i, j] = q.indices[+parte[1]] ?? [cerca, cerca];
            const n = nm.length;
            pasar(i, j);
            if (nm.length > n) ns[n] = 1;
            cerca = j;
          } else {
            for (const letra of parte) { nm.push(m[Math.min(cerca, q.index + q[0].length - 1)]); np.push(1); ns.push(0); nz += letra; }
          }
          quitado = false;
        }
        u = q.index + q[0].length;
        if (quitado || molde) salto[u] = 1;
      }
      if (!u) continue;
      pasar(u, z.length);
      nm.push(m[z.length]);
      np.push(0);
      ns.push(0);
      z = nz;
      m = nm;
      puesta = np;
      salto = ns;
    }
  }
  const texto = (a, b) => {
    let salida = '';
    for (let i = a; i < b;) {
      let j = i + 1;
      while (j < b && puesta[j] === puesta[i] && !salto[j]) j += 1;
      salida += puesta[i] ? z.slice(i, j) : escrito.slice(m[i], m[j - 1] + 1);
      i = j;
    }
    return salida;
  };
  return { z, m, texto };
}
