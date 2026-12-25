// Frases ya terminadas que nombran una actividad y de las que no se leyó qué le
// pasa. Se dice que no quedó claro y se ofrecen respuestas para escoger (dueño,
// 23 dic: "debe aclarar que no se entendió bien de forma elegante y dar
// sugerencias para escoger"). Mientras no se conteste, el plan no cambia.
import { dia } from './dias.js';
import { nor } from './palabras.js';

const SUGERENCIAS = 2;
// Quien ya dijo tres veces que era un comentario no quiere más preguntas.
const BASTA = 3;
const FRASE = /[^.;!?\n]+(?:\.(?=\S)[^.;!?\n]*)*(?:[.;!?]+|\n|$)/g;
const DE_PASO = new Set('de del la el los las al en y a con por para que se un una lo le les su sus ya es son fue muy mas pero tambien hoy'.split(' '));
const PROBLEMA = /(?:^|\s)(?:problemas?|falla[ns]?|fallo|fallaron|errore?s?|complica[a-z]*|dificult[a-z]*|preocupa[a-z]*|rechaz[a-z]*|incomplet[oa]s?|mal|malas|cayo|cayeron|no (?:alcanza[a-z]*|cuadra[a-z]*|funciona[a-z]*|responde[a-z]*|hay|llega[a-z]*|avanza[a-z]*))(?=[\s,.;]|$)/;
// "Cuando termine el campo…", "las tablas se quedan donde están" y "sin avance" no cambian nada.
const NADA_PASA = /(?:^|\s)(?:sin\s+avances?|en\s+espera)(?=[\s,.:;]|$)|^\s*(?:y\s+)?(?:cuando|si|mientras|apenas)\s|(?:^|\s)(?:sigu?en?|qued(?:a|an|o|aron)|mantienen?|van?)\s+(?:igual|donde|como|con\s+(?:su|la)s?\s+(?:misma\s+)?fechas?)(?=[\s,.;]|$)/;
const EMPIEZA = /(?:^|\s)(?:empiez|empez|arranc|inici|comenz|comienz|desde\s)/;
// "La empresa de campo" es una empresa, no la actividad.
const DE_ALGO = /[\p{L}]{3,}\s+de\s+$/iu;
// "Se envió el 22": el 22 que pasó, no el que viene.
const YA_PASO = /(?:^|\s)(?:(?:se|ya|l[aeo]s?|nos|me)\s+)+(?:envi|mand|entreg|present|compart|revis|valid|aprob|complet|cerr|acab|termin|cul?min)(?:o|e|io|amos|imos|aron|ieron)(?=[\s,.;]|$)|(?:^|\s)(?:fue|fueron)\s+(?:envi|mand|entreg|present|aprob)ad[oa]s?/;
// "Vamos por la mitad" cuenta cómo va; no cambia nada si ya empezó.
const A_MEDIAS = /(?:^|\s)(?:(?:por|en|a)\s+(?:la\s+)?mitad|a\s+medio\s+camino)(?=[\s,.;]|$)/;
const NIEGA = /(?:^|\s)(?:no|ni|nunca|tampoco)\s/;
const ATRASA = /(?:atras|retras|demor|alarg|extend|tard|mas\b)/;
const ADELANTA = /(?:adelant|acort|recort|antes\b|menos\b)/;

const elQuePaso = (v, hoy) => { const d = dia(v).getUTCDate(); let n = hoy; while (dia(n).getUTCDate() !== d) n -= 1; return n; };
const diasDe = (c) => (c.v?.sem ? c.v.n * 5 : c.v?.n);

function sugerenciasDe(t, dicho, suyas, { hoy, plan }) {
  const yaPaso = YA_PASO.test(dicho);
  const fechas = suyas.filter((c) => c.k === 'fec' && Number.isFinite(c.v)).map((c) => (yaPaso && c.f?.sinMes && c.v > hoy ? elQuePaso(c.f.v0, hoy) : c.v));
  const dura = suyas.find((c) => c.k === 'dur' && Number.isFinite(diasDe(c)));
  const salida = [];
  const suma = (op) => { if (!salida.some((o) => o.o === op.o && o.v === op.v && o.k === op.k)) salida.push({ t: t.id, ...op }); };
  const ultima = fechas.at(-1);
  if (ultima > hoy) {
    const ini = () => { if (t.a > hoy && ultima !== t.a) suma({ o: 'ini', v: ultima }); };
    if (EMPIEZA.test(dicho)) ini();
    if (ultima !== t.b) suma({ o: 'fin', v: ultima });
    ini();
  } else if (ultima != null) suma({ o: 'hecho', v: ultima });
  else if (dura) {
    const k = diasDe(dura);
    if (!ADELANTA.test(dicho) || ATRASA.test(dicho)) suma({ o: 'mover', k });
    if (!ATRASA.test(dicho)) suma({ o: 'mover', k: -k });
  }
  // "La supervisión la toma Bruno".
  const quien = suyas.filter((c) => c.k === 'per' && plan.personas.some((p) => p.n === c.v) && !t.rs.includes(c.v)).at(-1)?.v;
  if (!salida.length && quien) suma({ o: 'resp', r: [quien] });
  if (PROBLEMA.test(dicho)) suma({ o: 'riesgo' });
  const seguras = salida.length;
  suma({ o: 'hecho', v: hoy });
  if (!t.empezo && t.a >= hoy && t.a <= hoy + 10) suma({ o: 'ini', v: hoy });
  return { opciones: salida.slice(0, Math.max(SUGERENCIAS, seguras)), conPista: seguras > 0 && (!NIEGA.test(dicho) || salida[0].o === 'riesgo') };
}

// [{ op, opciones, ini, fin, cerrada, sinEntender }] o, si ya se contestó, su
// lectura. `lecturas`: lo que la nota ya dijo.
export function loQueNoSeEntendio(texto, { ini, fin, capsulas, lecturas, plan, hoy, anclas }) {
  const salida = [];
  const comentarios = anclas.filter((a) => a.k === 'solo' && a.o === 'comentario' && !a.linea).length;
  for (const m of texto.slice(ini, fin).matchAll(FRASE)) {
    const desde = ini + m.index + m[0].search(/\S|$/);
    const hasta = ini + m.index + m[0].trimEnd().length;
    if (hasta <= desde || /\?/.test(m[0])) continue;
    const suyas = capsulas.filter((c) => c.i >= desde && c.i < hasta);
    const t = suyas.filter((c) => c.k === 'act' && !DE_ALGO.test(texto.slice(desde, c.i))).map((c) => plan.t.find((y) => y.id === c.v)).find((y) => y && !y.hecho && !y.conHora);
    if (!t || lecturas.some((x) => (x.op.o !== 'sobre' || x.op.igual || x.obvio) && x.ini < hasta && desde < x.fin)) continue;
    const suya = anclas.find((a) => a.i >= desde && a.i < hasta && (a.sinEntender || (a.k === 'solo' && a.o === 'comentario')));
    const lugar = { ini: desde, fin: hasta };
    if (suya?.k === 'solo') continue;
    if (suya) { salida.push({ ...lugar, op: { o: suya.o, t: suya.t, ...(Number.isFinite(suya.v) ? { v: suya.v } : {}), ...(Number.isFinite(suya.k2) ? { k: suya.k2 } : {}), ...(suya.r ? { r: suya.r } : {}) }, elegida: true }); continue; }
    if (comentarios >= BASTA) continue;
    const letras = [...texto.slice(desde, hasta)];
    for (const c of suyas.filter((x) => x.k === 'act' || x.k === 'cab')) for (let k = c.i - desde; k < Math.min(letras.length, c.i - desde + c.l); k += 1) letras[k] = ' ';
    const dicho = ` ${nor(letras.join(''))} `;
    const conSuDia = YA_PASO.test(dicho) && suyas.some((c) => c.k === 'fec');
    if ((!conSuDia && (dicho.match(/[a-zñ0-9]{2,}/g) ?? []).filter((w) => !DE_PASO.has(w)).length < 2) || NADA_PASA.test(dicho)) continue;
    if (A_MEDIAS.test(dicho) && (t.empezo || t.a <= hoy)) continue;
    const { opciones, conPista } = sugerenciasDe(t, dicho, suyas, { hoy, plan });
    // "El campo sigue con Bruno", que ya lo lleva.
    if (!conPista && /(?:^|\s)sigu?en?\s+con\s/.test(dicho) && suyas.some((c) => c.k === 'per' && t.rs.includes(c.v))) continue;
    // "186 encuestas efectivas" es un dato.
    if (!conPista && /\d/.test(dicho) && !suyas.some((c) => c.k === 'fec' || c.k === 'dur')) continue;
    const comentario = { o: 'comentario', t: t.id };
    // Sin ninguna pista, Tab deja la frase como está.
    const todas = [...(conPista ? [] : [comentario]), ...opciones, { o: 'otra-fecha', t: t.id }, ...(conPista ? [comentario] : [])];
    salida.push({ ...lugar, op: { o: 'duda', t: t.id, c: todas[0] }, opciones: todas, sinEntender: true });
  }
  return salida;
}
