// El verbo dice qué paso de la actividad se hizo o toca: "la revisé" tras hablar
// de la base es su revisión, "se la envié a Rosa" es su envío y "los subsana
// mañana" es la subsanación. Se busca entre los pasos abiertos de la actividad
// de la que se venía hablando.
import { formas } from './verbos.js';
import { nor } from './palabras.js';

const FAMILIAS = [
  ['revision', ['revisar', 'validar']],
  ['envio', ['enviar', 'mandar', 'remitir']],
  ['entrega', ['entregar']],
  ['subsanacion|correccion|levantamiento', ['subsanar', 'corregir']],
  ['presentacion', ['presentar', 'exponer']],
].map(([nombre, verbos]) => ({ nombre: new RegExp(`^(?:${nombre})\\b`), verbos: new Set(verbos) }));
const familiaDe = (palabra) => { const f = formas(nor(palabra).replace(/(?<=r)l[oa]s?$/, '')); return FAMILIAS.find((x) => f.some((y) => x.verbos.has(y.v))) ?? null; };

const FRENA = /(?:^|\s)(?:no|ni|nunca|sin|falta|faltan|si|cuando|apenas|quizas?|tal ?vez|creo(?: que)?|parece(?: que)?|iba a|habia que|debe|debio|por|para)\s+(?:(?:se|me|nos|lo|la|los|las|le|les|ya)\s+)*$/;
// "Yo se la mando hoy" todavía no pasó; "Rosa la mando", sin tilde, sí.
const deAhora = (dicho, f, antes, conSujeto) => /o$/i.test(dicho) && f.some((y) => y.t === 'y') && !/\bya\s/.test(antes) && (/\byo\b/.test(antes) || !conSujeto);
const pasado = (dicho, f, antes = '', conSujeto = true) => !deAhora(dicho, f, antes, conSujeto) && (/(?:é|ó|aron|ieron)$/i.test(dicho) || f.some((y) => y.t === 'a' && !/[eé]$/i.test(dicho)) || f.some((y) => y.t === 'd') || (/[ai]mos$/i.test(dicho) && f.some((y) => y.t === 'x')));
const sujetoAntes = (capsulas, ini, i, texto) => capsulas.some((c) => c.k === 'per' && c.i >= ini && c.i < i && !/(?:^|\s)(?:a|de|con|para)\s+(?:la\s+|el\s+)?$/i.test(texto.slice(ini, c.i)));

// "Me lo mandas el 29" llega a quien escribe: no es el envío del plan.
const LLEGA = /(?:^|\s)(?:me|nos)\s+(?:(?:lo|la|los|las)\s+)?(?:mand|envi|pas|entreg|remit)/;

// Los pasos abiertos de esa familia en la actividad `t`, el más cercano primero.
function pasosDe(plan, familia, t, hoy, dif) {
  const macro = t.madre ?? t.id;
  const suyos = plan.t.filter((x) => x.madre === macro && familia.nombre.test(nor(x.n)));
  return { abiertos: suyos.filter((x) => !x.hecho).sort((a, b) => Math.abs(dif(a.b, hoy)) - Math.abs(dif(b.b, hoy))), hay: suyos.length > 0 };
}

const DE_LA_ACTIVIDAD = /^(?:borrador|revision|entrega|envio|subsanacion|correccion|version|presentacion|comentarios)\b/;
const cortesDe = (dicho) => {
  const cortes = [0];
  for (const m of dicho.matchAll(/\s+y\s+(?=(?:ya\s+)?(?:se|lo|la|los|las|me|le)\s)|,\s*(?:y\s+)?|[.;\n]/gi)) cortes.push(m.index + m[0].length);
  return [...cortes.map((c, i) => [c, cortes[i + 1] ?? dicho.length])].filter(([a, b]) => b > a);
};

// Lo hecho: [{ op, ini, fin, v, opciones }]. Con una sola opción que tocaba en
// estos días no hay nada que preguntar.
export function pasosHechos(texto, { ini: base, fin: tope, capsulas, lecturas, plan, hoy, dif }) {
  const salida = [];
  for (const [a, b] of cortesDe(texto.slice(base, tope))) {
    const ini = base + a + texto.slice(base + a, base + b).search(/\S|$/);
    const fin = base + b;
    const dicho = texto.slice(ini, fin);
    const suyas = capsulas.filter((c) => c.i >= ini && c.i < fin);
    if (suyas.some((c) => c.k === 'fec' && Number.isFinite(c.v) && c.v > hoy)) continue;
    for (const m of dicho.matchAll(/[a-záéíóúñ]{4,}/gi)) {
      const familia = familiaDe(m[0]);
      if (!familia || !pasado(m[0], formas(nor(m[0])), nor(dicho.slice(0, m.index)), sujetoAntes(capsulas, ini, ini + m.index, texto)) || FRENA.test(nor(dicho.slice(0, m.index)))) continue;
      const i = ini + m.index;
      const act = suyas.find((c) => c.k === 'act') ?? capsulas.filter((c) => c.k === 'act' && c.i < ini).at(-1);
      let t = act && plan.t.find((x) => x.id === act.v);
      // "Revisé lo de Rosa": lo que ella tiene a cargo y toca revisar en estos días.
      // "El cliente ya revisó la base": lo que hace alguien de fuera no es un paso del plan.
      const sujeto = suyas.find((c) => c.k === 'per' && c.i < i);
      if (sujeto && !plan.personas.some((p) => p.n === sujeto.v)) break;
      const suyo = suyas.find((c) => c.k === 'per' && /\blo\s+de\s+$/.test(nor(texto.slice(i, c.i))));
      if (suyo) {
        const suyos = plan.t.filter((x) => !x.hecho && x.madre && familia.nombre.test(nor(x.n)) && plan.t.find((y) => y.id === x.madre)?.rs.includes(suyo.v));
        t = suyos.sort((x, y) => Math.abs(dif(x.b, hoy)) - Math.abs(dif(y.b, hoy)))[0];
      }
      if (!t || lecturas.some((x) => x.op.o !== 'sobre' && x.ini < fin && ini < x.fin && !(x.fin <= i))) break;
      let { abiertos } = pasosDe(plan, familia, t, hoy, dif);
      // "Se revisó el índice del informe", con un paso que se llama así.
      if (!suyo && t.madre && act.i > i && !DE_LA_ACTIVIDAD.test(nor(t.n))) abiertos = t.hecho ? [] : [t];
      // "Se revisó el índice del informe": se hizo eso y no la revisión del informe.
      const parte = !suyo && act.i > i && nor(texto.slice(i + m[0].length, act.i)).match(/([a-zñ]{4,})\s+del?\s+(?:(?:el|la|los|las)\s+)?$/)?.[1];
      if (parte && !formas(parte).length) abiertos = plan.t.filter((x) => !x.hecho && x.madre === (t.madre ?? t.id) && nor(x.n).includes(parte));
      const cerca = abiertos.filter((x) => x.a <= hoy + 3);
      const cuales = (cerca.length ? cerca : abiertos).slice(0, 3);
      if (!cuales.length || salida.some((x) => x.op.t === cuales[0].id)) break;
      const fecha = suyas.find((c) => c.k === 'fec' && Number.isFinite(c.v));
      const op = { o: 'hecho', ...(fecha ? { v: fecha.v } : {}) };
      salida.push({ op: { ...op, t: cuales[0].id }, ini, fin, v: { i, l: m[0].length }, opciones: cuales.map((x) => ({ ...op, t: x.id })), obvio: !suyo && cuales.length === 1 && Math.abs(dif(cuales[0].b, hoy)) <= 1 });
      break;
    }
  }
  return salida;
}

// "Los reviso mañana": el paso del que habla el verbo, en lo último que se
// nombró. Devuelve qué le pasa a cada paso
// posible, el más probable primero.
export function pasosDelVerbo(x, { texto, capsulas, plan, hoy, dif }) {
  // Sin verbo leído ("Hoy se le envió a Rosa"), el que diga que ya pasó.
  const desde = x.v?.i ?? x.ini;
  const dichas = [...texto.slice(desde, x.fin).matchAll(/[a-záéíóúñ]{4,}/gi)].filter((m) => familiaDe(m[0]));
  const yaPaso = (m) => x.op.v <= hoy && pasado(m[0], formas(nor(m[0])), nor(texto.slice(x.ini, desde + m.index)), sujetoAntes(capsulas, x.ini, desde + m.index, texto));
  const palabra = x.v ? dichas.find((m) => (texto.slice(desde, desde + m.index).match(/[a-záéíóúñ]{4,}/gi) ?? []).length < 2) : dichas.find(yaPaso);
  // "Antes de mandarle el informe": eso solo sitúa lo que se cuenta.
  if (!palabra || LLEGA.test(nor(texto.slice(x.ini, x.fin))) || /\b(?:antes|despues|luego|previo)\s+(?:de|a)\s+$/.test(nor(texto.slice(x.ini, desde + palabra.index)))) return [];
  const familia = familiaDe(palabra[0]);
  // "Hoy se le envió" ya pasó: no es una fecha nueva.
  const paso = yaPaso(palabra);
  const act = capsulas.filter((c) => c.k === 'act' && c.i < x.fin).at(-1);
  const t = act && (paso || !/[.;\n]\s*\S/.test(texto.slice(act.i, x.ini))) && plan.t.find((y) => y.id === act.v);
  const { abiertos } = t ? pasosDe(plan, familia, t, hoy, dif) : { abiertos: [] };
  // Ya se había leído otro paso igual de claro ("la revisión del comunicador").
  const leido = plan.t.find((y) => y.id === x.op.t);
  if (leido?.madre && familia.nombre.test(nor(leido.n)) && !(abiertos.length === 1 && abiertos[0] === leido)) return [];
  return paso ? elDeEseDia(abiertos, x.op.v).map((y) => ({ o: 'hecho', t: y.id, v: x.op.v })) : conFecha(abiertos, x.op.v);
}

// El que ya tocaba ese día es del que se habla, y no cambia.
const elDeEseDia = (pasos, v) => (pasos.some((y) => y.b === v) ? pasos.filter((y) => y.b === v) : pasos);
const conFecha = (pasos, v) => elDeEseDia(pasos, v).map((y) => (y.b === v ? { o: 'sobre', t: y.id } : { o: 'fin', t: y.id, v }));

// "No entregó la matriz, se pospone al 28", y la matriz termina el 30: lo que se
// pospone es lo que tocaba antes de ese día. Los pasos abiertos, el último primero.
const POSPONE = new Set(['posponer', 'atrasar', 'retrasar', 'postergar', 'aplazar', 'demorar']);
export function pasoQueTocaba(x, { texto, plan }) {
  const t = plan.t.find((y) => y.id === x.op.t);
  if (!t || t.madre || !Number.isFinite(x.op.v) || x.op.v >= t.b) return [];
  const antes = Math.max(...['.', ';', '\n'].map((s) => texto.lastIndexOf(s, x.ini - 1)));
  const dicho = nor(texto.slice(antes + 1, x.fin));
  const pospone = [...dicho.matchAll(/[a-zñ]{5,}/g)].some((m) => formas(m[0]).some((f) => POSPONE.has(f.v)));
  if (!pospone && !/\brecien\b|\btenia[ns]?\s+(?:que|para)\b|\bno\s+(?:(?:me|nos|lo|la|los|las|ha|han)\s+)*(?:entreg|termin|acab|lleg|alcanz|tuvo|tiene|mand|pas)/.test(dicho)) return [];
  return plan.t.filter((y) => y.madre === t.id && !y.hecho && y.b < x.op.v).sort((a, b) => b.b - a.b).map((y) => ({ o: 'fin', t: y.id, v: x.op.v }));
}

// "Bruno los subsana para mañana", "corregir los formularios": el pendiente ya es un
// paso del plan. Devuelve qué le pasa a cada paso posible.
export function pasosDePendiente(x, { texto, capsulas, plan, hoy, dif }) {
  const verbo = x.op.q?.match(/^[A-Za-zñÑ]+/)?.[0];
  const familia = verbo && familiaDe(verbo);
  if (!familia || LLEGA.test(nor(texto.slice(x.ini, x.fin)))) return [];
  const act = capsulas.filter((c) => c.k === 'act' && c.i < x.fin).at(-1);
  const t = act && plan.t.find((y) => y.id === act.v);
  // Con más que decir ("Corregir los nombres de los formularios") es otra cosa.
  const quienes = new Set(capsulas.filter((c) => c.k === 'per' && c.i >= x.ini && c.i < x.fin).flatMap((c) => nor(texto.slice(c.i, c.i + c.l)).split(/\s+/)));
  const resto = (nor(x.op.q).replace(/^\S+\s*/, '').match(/[a-zñ0-9]+/g) ?? []).filter((w) => !quienes.has(w) && !/^(?:el|la|los|las|de|del|para|al?)$/.test(w));
  const { abiertos } = t ? pasosDe(plan, familia, t, hoy, dif) : { abiertos: [] };
  if (!abiertos.length || !resto.every((w) => nor(`${t.n} ${t.c} ${abiertos[0].n}`).includes(w))) return [];
  return Number.isFinite(x.op.v) ? conFecha(abiertos, x.op.v) : [{ o: 'sobre', t: abiertos[0].id }];
}
