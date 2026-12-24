// El reporte del día escrito en una frase (dueño, 24 dic): "terminé el ajuste,
// la supervisión va por la mitad, falta que Bruno mande el listado". Aquí se
// parte en pedazos, se ve de qué tarea de la hoja habla cada uno y qué dice de
// ella. No toca datos ni pantalla. Ante la duda no elige: una negación, un
// futuro o un "casi" nunca dejan una tarea completada, y si dos tareas calzan
// igual se pregunta.
import { may, nor } from './notas-plan/palabras.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const palabras = (n) => [...n.matchAll(/[a-zñ0-9]+/g)].map((m) => ({ w: m[0], i: m.index, fin: m.index + m[0].length }));

const VACIAS = new Set('a al ante con de del el en entre es esta este esto la las lo los me mi mis nos o para por que se si sin sobre su sus tu un una unas uno unos y ya muy mas hoy ayer todo toda todos todas'.split(' '));
const DE_ENLACE = /^(?:a|al|con|de|del|el|en|la|las|lo|los|mi|mis|su|sus|un|una|y|ya|hoy|tambien|ademas|pero|que)$/;

// ── Qué dice de la tarea ────────────────────────────────────────────────────
const NADA = /\b(?:no\s+(?:(?:lo|la|los|las|le|me|se|he|hemos|hubo|ha)\s+)*(?:pud\w*|avan\w*|alcan\w*|llegu\w*|llegamos|empez\w*|empec\w*|empiez\w*|toqu\w*|toc\w*|hice|hicimos|hecho|trabaj\w*|inici\w*)|sin\s+avances?|sin\s+empezar|sin\s+iniciar)\b/;
const A_MEDIAS = /\b(?:no\s+(?:\w+\s+){0,2}(?:termin|acab|complet|concl|list|cerr|entreg|envi)\w*|falta(?:n|ria)?\b|por\s+(?:terminar|acabar|completar|cerrar|enviar|entregar)|sin\s+(?:terminar|acabar|completar|cerrar)|casi|mitad|parte\s+de|(?:menos|salvo|excepto)\s+(?:el|la|los|las)|(?:primer|segund|tercer)[oa]?\s+(?:parte|bloque|version|mitad|avance)|parcial\w*|voy\s+a|va\s+a|vamos\s+a|(?!la\s)\w+\s+ma[ñn]ana|proxim\w+|para\s+el\s+(?:lunes|martes|miercoles|jueves|viernes|\d)|el\s+(?:lunes|martes|miercoles|jueves|viernes)|termin(?:o|are|amos\s+el|aremos|ara)\b|empec\w*\s+a|(?:queda|quedan)\s+(?:pendiente|por))/;
const LISTA = /\b(?:termin(?:e|ada|ado|adas|ados|amos|aron)|acab(?:e|ada|ado|adas|ados|amos)|complet(?:e|a|ada|ado|adas|ados|amos)|conclu(?:i|ida|ido|idas|idos|imos)|finalic\w*|finaliz(?:ada|ado|adas|ados|amos)|cerr(?:e|ada|ado|adas|ados|amos)|list[oa]s?|culmin(?:e|ada|ado|amos)|hech[oa]s?|se\s+(?:hizo|hicieron|realizo|realizaron)|100\s*%)(?![\wñ])/;
const ENVIO = /\b(?:envi(?:e|amos)|entregu(?:e)|entregamos|mand(?:e|amos)|sub(?:i|imos))\s+(?:ya\s+)?(?:(?:el|la|los|las|mi|mis)\s+)?/;
const EN_CURSO = /(?:\b(?:avanc?\w*|sig(?:o|ue|uen|uiendo)|segui\w*|v(?:a|an|oy|amos)|empec\w*|empez\w*|inici\w*|trabaj\w*|estuv\w*|estoy|estamos|continu\w*|en\s+(?:curso|avance|proceso|marcha|ello)|sin\s+novedad(?:es)?|casi|mitad|reviso|revise|revisamos|hice|hicimos|prepar\w*|corrij\w*|correg\w*|ajust(?:e|amos|ando)|complete|llev(?:o|amos)|\w{3,}(?:ando|iendo))\b|\d+\s*(?:%|de\s+\d+))/;

export function estadoDicho(texto, trasEnvio = false) {
  const n = nor(texto);
  if (NADA.test(n)) return 'nada';
  if (A_MEDIAS.test(n) || /^ma[ñn]ana\b/.test(n)) return 'avance';
  // "Terminé 40 encuestas de la supervisión" es una parte.
  if (/\b(?:termine|terminamos|acabe|complete|cerre)\s+(?:de\s+\w+\s+)?\d+\b/.test(n) || /\b(?!100)\d{1,2}\s*%/.test(n)) return 'avance';
  if (LISTA.test(n) || trasEnvio) return 'terminada';
  return EN_CURSO.test(n) ? 'avance' : null;
}

// ── Qué se espera, y de quién ───────────────────────────────────────────────
const DE_FUERA = 'cliente|contraparte|proveedor|proveedora|coordinacion|jefatura|imprenta|oficina|empresa|direccion|gerencia|campo|sistemas|municipalidad|ministerio';
const PASA = 'mand|envi|entreg|pas|compart|sub|remit|d(?=e\\b|en\\b)';
const RESPONDE = { confirm: 'confirmación', aprueb: 'aprobación', aprob: 'aprobación', revis: 'revisión', valid: 'validación', autori: 'autorización', firm: 'firma', respond: 'respuesta', contest: 'respuesta', defin: 'definición', corri: 'corrección', actuali: 'actualización' };
const raizDe = (verbo) => Object.keys(RESPONDE).find((r) => verbo.startsWith(r));

// "del cliente", "de Bruno" al final: { de, corte }.
function deQuien(texto, personas) {
  const n = nor(texto);
  const fuera = n.match(new RegExp(`\\s*\\b(?:de\\s+la|del|de)\\s+(${DE_FUERA})\\s*$`));
  if (fuera) return { de: texto.slice(fuera.index).trim().replace(/^del\s+/i, 'el ').replace(/^de\s+/i, ''), corte: fuera.index };
  for (const p of personas) {
    const nombre = nor(p.nombre);
    const corto = nombre.split(' ')[0];
    const m = n.match(new RegExp(`\\s*\\bde\\s+(?:${nombre}|${corto})\\s*$`));
    if (m) return { de: p.nombre, corte: m.index };
  }
  return null;
}
// Quién es: una persona del equipo o alguien de fuera.
function nombrado(texto, personas) {
  const n = nor(texto).trim().replace(/^(?:a|al|el|la)\s+/, '');
  const persona = personas.find((p) => nor(p.nombre) === n || nor(p.nombre).split(' ')[0] === n.split(' ')[0]);
  if (persona) return persona.nombre;
  return new RegExp(`^(?:${DE_FUERA})\\b`).test(n) ? texto.trim().replace(/^al\s+/i, 'el ').replace(/^a\s+/i, '') : null;
}
const limpio = (t) => t.trim().replace(/[\s,;.]+$/, '');
const conArticulo = (q) => q.replace(/^el\s+/i, 'del ').replace(/^(?=(?:la|los|las)\s)/i, 'de ');

// "Bruno mande el listado", "el cliente confirme la muestra".
function loDebe(texto, personas, modo) {
  const n = nor(texto);
  const verbo = modo === 'que'
    ? `(?:me\\s+|nos\\s+|lo\\s+|la\\s+|le\\s+)*((?:${PASA}|${Object.keys(RESPONDE).join('|')})\\w*)`
    : `(?:(?:aun|todavia)\\s+)?no\\s+(?:me\\s+|nos\\s+|lo\\s+|la\\s+)*(?:ha\\s+|han\\s+)?((?:${PASA}|${Object.keys(RESPONDE).join('|')})\\w*)`;
  const m = n.match(new RegExp(`^(.{2,40}?)\\s+${verbo}\\b\\s*(.*)$`));
  if (!m) return null;
  const quien = texto.slice(0, m[1].length);
  const de = nombrado(quien, personas) ?? (modo === 'que' ? quien.trim() : null);
  if (!de) return null;
  const objeto = limpio(texto.slice(m[0].length - m[3].length));
  const raiz = raizDe(m[2]);
  if (!raiz) return { que: objeto || 'su envío', de };
  return { que: objeto && RESPONDE[raiz] !== 'respuesta' ? `${RESPONDE[raiz]} ${conArticulo(objeto)}` : `la ${RESPONDE[raiz]}`, de };
}

const ESPERA = /\b(?:esper(?:o|a|an|amos|ando)\b|a\s+la\s+espera\s+de|en\s+espera\s+de|pendiente\s+de|depend(?:e|o|emos)\s+de|(?:trabad|detenid|parad|bloquead|frenad)[oa]s?\s+(?:por|hasta\s+tener)|sin\s+(?=respuesta\s+de))\s*/;
const PARADA = /\b(?:trabad|detenid|bloquead|frenad)[oa]s?\b|\ben\s+espera\b/;

// { que, de, i } con `i` donde empieza lo que se espera, o null.
export function esperaDicha(texto, personas = []) {
  const n = nor(texto);
  if (/\bya\s+(?:no\s+esper|lleg)/.test(n)) return null;
  const falta = n.match(/\bfaltan?\s+que\s+/);
  if (falta) {
    const e = loDebe(texto.slice(falta.index + falta[0].length), personas, 'que');
    return e ? { ...e, i: falta.index } : null;
  }
  const m = n.match(ESPERA);
  if (m) {
    const resto = texto.slice(m.index + m[0].length).replace(/^(?:a\s+)?que\s+/i, '');
    if (/^\w+(?:ar|er|ir)\b/.test(nor(resto))) return null; // "pendiente de revisar" es trabajo propio
    const e = loDebe(resto, personas, 'que');
    if (e && nombrado(e.de, personas)) return { ...e, i: m.index };
    const quien = nombrado(resto, personas);
    if (quien) return { que: 'la respuesta', de: quien, i: m.index };
    const suyo = deQuien(resto, personas);
    const que = limpio(suyo ? resto.slice(0, suyo.corte) : resto);
    return que ? { que, de: suyo?.de ?? null, i: m.index } : { que: null, de: null, i: m.index };
  }
  const no = loDebe(texto, personas, 'no');
  if (no) return { ...no, i: 0 };
  const cosa = n.match(/\bfaltan?\s+(?=(?:el|la|los|las|un|una)\s)/);
  if (cosa) {
    const resto = texto.slice(cosa.index + cosa[0].length);
    const suyo = deQuien(resto, personas);
    if (suyo && suyo.corte > 0) return { que: limpio(resto.slice(0, suyo.corte)), de: suyo.de, i: cosa.index };
  }
  const parada = n.match(PARADA);
  return parada ? { que: null, de: null, i: parada.index } : null;
}

const deAlguien = (de) => (/^el\s/i.test(de) ? `del ${de.slice(3)}` : `de ${de}`);
// "Falta el listado de Bruno" y, si lo que falta ya lleva un "de", con coma:
// "Falta el listado de zonas, de Bruno".
export const notaDeEspera = ({ que, de }) => (!que ? '' : de ? `Falta ${que}${que.split(/\s+/).length > 2 ? ',' : ''} ${deAlguien(de)}` : `Falta ${que}`);

// La nota guardada, otra vez en partes: lo avanzado, lo que falta (como rótulo y como se escribió) y de quién.
export function partesDeEspera(nota, personas = []) {
  const m = String(nota ?? '').match(/^(?:(.+?)\.\s+)?Falta\s+(.+)$/s);
  if (!m) return { avance: String(nota ?? ''), falta: null, que: null, persona: null };
  const falta = may(m[2].replace(/^(?:el|la|los|las)\s+/i, ''));
  const dicho = nor(m[2]);
  const persona = personas.find((p) => dicho.endsWith(` de ${nor(p.nombre)}`)) ?? null;
  const que = persona ? m[2].slice(0, -` de ${persona.nombre}`.length).replace(/,$/, '') : m[2];
  return { avance: m[1] ?? '', falta, que, persona };
}

// ── De qué tarea habla ──────────────────────────────────────────────────────
const QUIEN_HACE = /dor(?:a|as|es)?$/;
function seParecen(a, b) {
  if (a === b) return true;
  // "Encuestas" no nombra la capacitación de encuestadores.
  if (QUIEN_HACE.test(a) !== QUIEN_HACE.test(b)) return false;
  if (a.length < 5 || b.length < 5) return a.length > 2 && b.length > 2 && (`${a}s` === b || `${b}s` === a || `${a}es` === b || `${b}es` === a);
  let k = 0;
  while (k < a.length && a[k] === b[k]) k += 1;
  return k >= 5 && k >= Math.min(a.length, b.length) - 3;
}
const conPeso = (nombre) => palabras(nor(nombre ?? '')).map((p) => p.w).filter((w) => w.length > 2 && !VACIAS.has(w));
// Una palabra que dicen casi todos los proyectos no distingue ninguno.
const DE_TODOS = new Set('estudio estudios encuesta encuestas proyecto programa servicio general evaluacion linea datos campo base informe'.split(' '));

function proyectosDichos(n, proyectos) {
  const dichas = palabras(n).map((p) => p.w);
  const propias = proyectos.map((p) => ({ id: p.id, w: conPeso(p.nombre).filter((w) => w.length > 3 && !DE_TODOS.has(w)) }));
  return new Map(propias.map((p) => [p.id, p.w.filter((w) => dichas.includes(w) && propias.every((q) => q === p || !q.w.includes(w)))]).filter(([, w]) => w.length));
}

// Las tareas que mejor calzan con el pedazo, y las palabras con que se nombran.
export function tareasDichas(texto, tareas, proyectos = []) {
  const n = nor(texto);
  const dichas = palabras(n).filter((p) => p.w.length > 2 && !VACIAS.has(p.w));
  const deProyecto = proyectosDichos(n, proyectos);
  const puntajes = tareas.map((t) => {
    const suyas = conPeso(t.titulo);
    const calzan = dichas.filter((d) => suyas.some((w) => seParecen(w, d.w)));
    // "Revisé…" al empezar es lo que se hizo, no el nombre de la tarea.
    const puntos = calzan.reduce((s, d) => s + (/^(?:ya\s+|hoy\s+)?$/.test(n.slice(0, d.i)) && /[ei]$/.test(d.w) && !suyas.includes(d.w) ? 0.4 : 1), 0);
    const suyo = puntos >= 0.9 && deProyecto.get(t.proyectoId);
    return suyo ? { t, puntos: puntos + 0.6, calzan: dichas.filter((d) => calzan.includes(d) || suyo.includes(d.w)) } : { t, puntos, calzan };
  });
  const mejor = Math.max(0, ...puntajes.map((p) => p.puntos));
  if (mejor >= 0.9) return puntajes.filter((p) => p.puntos === mejor);
  return tareas.filter((t) => deProyecto.has(t.proyectoId)).map((t) => ({ t, puntos: 0.6, calzan: dichas.filter((d) => deProyecto.get(t.proyectoId).includes(d.w)), soloProyecto: true }));
}

// ── Partir la frase ─────────────────────────────────────────────────────────
const AYUDA = /^(?:hoy\s+|tambien\s+|ademas\s+)*(?:ayude|apoye|acompane|ayudamos|apoyamos|di\s+apoyo|estuve\s+(?:ayudando|apoyando))\b/;
const HICE = /^(?:hoy\s+|tambien\s+|ademas\s+|ya\s+)*(?:(?:hice|hicimos|tuve|tuvimos|estuve|fui|puse|di|vi|asisti|participe|converse|coordine|coordinamos|llame|escribi|prepare|revise|revisamos|arme|elabore|redacte|corregi|actualice|termine|terminamos|avance|envie|entregue|mande|subi|capacite|visite|organice|investigue|trabaje|cerre|complete|busque|ordene|atendi|resolvi|lei|grabe|probe|sigo|empece)\b|(?:tuve|hubo)\s+reunion|reunion\s+con\b)/;

// Lo que sigue hablando de lo anterior empieza por su estado; "supervisión sin
// novedades" empieza por otra cosa.
const SIGUE = /^(?:(?:me|nos|se|le|les|lo|la|los|las|ya|solo|aun|todavia|tambien|asi|que)\s+)*(?:falta\w*|qued\w+|v(?:a|an|oy|amos)|sig\w+|segui\w*|est(?:a|an|oy|uvo)|no|sin|casi|con|en|por|para|al|hasta|aunque|porque|termin\w+|complet\w+|avanc?\w*|empec\w*|envi\w+|entreg\w+|mand\w+|sub\w+|revis\w+|corr\w+|actualic\w+|hice|fue|fueron|son|hay|hubo|tiene|manana|ma[ñn]ana|\d+)\b/;

function cortes(texto) {
  const salida = [];
  let ini = 0;
  let oracion = 0;
  const cerrar = (fin, sigue, nueva) => { salida.push({ ini, fin, oracion }); ini = sigue; if (nueva) oracion += 1; };
  for (const m of texto.matchAll(/[.;!](?=\s|$)|\n|,(?=\s)|\s(?=(?:y|e|ni|pero|aunque)\s)/giu)) {
    // "a las 5 p. m." no termina una oración.
    if (m[0] === '.' && /(?:^|[\s.])\p{L}$/u.test(texto.slice(0, m.index))) continue;
    cerrar(m.index, m.index + m[0].length, /[.;!\n]/.test(m[0]));
  }
  salida.push({ ini, fin: texto.length, oracion });
  return salida.map((p) => {
    const crudo = texto.slice(p.ini, p.fin);
    const quita = crudo.match(/^[\s\-•*]*(?:(?:y|e|ni|pero|aunque)\s+)?/iu)[0].length;
    return { ...p, ini: p.ini + quita, fin: p.ini + crudo.trimEnd().length };
  }).filter((p) => p.fin > p.ini && /[\p{L}\d]/u.test(texto.slice(p.ini, p.fin)));
}

const mejorDe = (calces) => (calces[0]?.soloProyecto && calces.length > 1 ? null : calces.length === 1 ? calces[0].t.clave : null);
const conEnvio = (texto, calces) => {
  const m = nor(texto).match(ENVIO);
  return Boolean(m) && calces.some((c) => c.calzan.some((d) => d.i === m.index + m[0].length));
};

// Los pedazos con sentido propio. "Revisé 40, 12 con errores" es uno solo; en
// "terminé la limpieza y la codificación" lo segundo es otra tarea terminada.
function pedazos(texto, ctx) {
  const salida = [];
  for (const c of cortes(texto)) {
    const t = texto.slice(c.ini, c.fin);
    const calces = tareasDichas(t, ctx.tareas, ctx.proyectos);
    const espera = esperaDicha(t, ctx.personas);
    const p = { ...c, texto: t, calces, espera, estado: estadoDicho(t, conEnvio(t, calces)) };
    const previo = salida.at(-1);
    const n = nor(t);
    const solo = espera || p.estado || AYUDA.test(n) || HICE.test(n);
    if (previo && previo.oracion === c.oracion && !solo) {
      const otra = mejorDe(calces);
      if (!otra || !calces[0].calzan.length || otra === mejorDe(previo.calces) || !previo.estado || !mejorDe(previo.calces)) {
        const junto = texto.slice(previo.ini, c.fin);
        const suyos = tareasDichas(junto, ctx.tareas, ctx.proyectos);
        Object.assign(previo, { fin: c.fin, texto: junto, espera: esperaDicha(junto, ctx.personas), calces: suyos, estado: estadoDicho(junto, conEnvio(junto, suyos)) });
        continue;
      }
      p.estado = previo.estado;
    }
    salida.push(p);
  }
  return salida;
}

// Lo que se dijo aparte del nombre de la tarea: "La supervisión va por la
// mitad" deja "Por la mitad"; "terminé el ajuste", nada.
const SOLO_ESTADO = /^(?:(?:ya|quedo|quedaron|esta|estan|va|van|sigue|siguen|en|bien|muy|termine|terminamos|terminad[oa]s?|complet[oa]s?|completad[oa]s?|complete|list[oa]s?|hech[oa]s?|cerrad[oa]s?|cerre|acabad[oa]s?|acabe|avance|avanzamos|avanzando|avanzo|curso|proceso|sigo|seguimos|con|el|la|los|las|de|del|mi|hoy|a|al|envie|entregue|mande|subi|trabaje|empece|no|sin|pude|trabajando|estuve|estoy)\s*)*$/;
function notaDelPedazo(texto, calzan) {
  const n = nor(texto);
  if (!calzan.length) return SOLO_ESTADO.test(n.replace(/[^a-zñ0-9% ]/g, ' ')) ? '' : may(limpio(texto));
  const desde = calzan[0].i;
  // El nombre llega hasta donde siguen sus palabras.
  let hasta = calzan[0].fin;
  for (const d of calzan) if (palabras(n.slice(hasta, d.i)).every((p) => VACIAS.has(p.w))) hasta = d.fin;
  const antes = n.slice(0, desde).replace(/[^a-zñ0-9% ]/g, ' ');
  const cola = limpio(texto.slice(hasta).replace(/^[\s:,–-]+/, ''));
  const alInicio = palabras(antes).every((p) => DE_ENLACE.test(p.w));
  if (!SOLO_ESTADO.test(antes)) return may(limpio(texto));
  if (SOLO_ESTADO.test(nor(cola).replace(/[^a-zñ0-9% ]/g, ' '))) return '';
  if (alInicio) return may(cola.replace(/^(?:ya\s+)?(?:va|van|vamos|voy|sigue|siguen|está|esta|están|estan|quedó|quedo)\s+/i, ''));
  return may(limpio(texto));
}

const juntarNotas = (...notas) => notas.filter(Boolean).reduce((s, x) => (s ? `${s.replace(/[.\s]+$/, '')}. ${x}` : x), '');
const PESO = { nada: 0, avance: 1, terminada: 2, trabada: 3 };

// "Ayudé a Hugo con el piloto": la actividad de Hugo, si se reconoce una sola.
function otroTrabajo(p, { otras, personas, proyectos }) {
  const n = nor(p.texto);
  const deProyecto = [...proyectosDichos(n, proyectos).keys()];
  const suelto = { nota: may(limpio(p.texto)), proyectoId: deProyecto.length === 1 ? deProyecto[0] : null };
  if (!AYUDA.test(n)) return suelto;
  const m = n.match(/\b(?:ayude|apoye|acompane|ayudamos|apoyamos|ayudando|apoyando|apoyo)\s+a\s+(.+?)\s+(?:con|en|a)\s+(.+)$/);
  if (!m) return suelto;
  const desde = n.lastIndexOf(m[2]);
  const persona = personas.find((x) => x.nombre === nombrado(m[1], personas));
  if (!persona) return suelto;
  const calces = tareasDichas(p.texto.slice(desde), otras, []);
  const suyas = calces.length > 1 ? calces.filter((c) => lista(c.t.responsableIds).includes(persona.id)) : calces;
  if (suyas.length !== 1) return { ...suelto, nota: `Apoyo a ${persona.nombre} con ${limpio(p.texto.slice(desde))}` };
  return { nota: `${suyas[0].t.titulo}: apoyo a ${persona.nombre}`, proyectoId: suyas[0].t.proyectoId ?? null };
}

// La pregunta, con sus palabras: "¿Qué base quedó lista?".
function preguntaDe(p, calces) {
  const comun = !calces[0].soloProyecto && calces[0].calzan.find((d) => calces.every((c) => c.calzan.some((x) => x.i === d.i)));
  if (!comun) return `¿A qué tarea corresponde "${limpio(p.texto)}"?`;
  const antes = palabras(nor(p.texto).slice(0, comun.i));
  const resto = limpio(p.texto.slice(comun.i));
  return antes.every((x) => DE_ENLACE.test(x.w)) && resto.length < 48 ? `¿Qué ${resto}?` : `¿Qué ${p.texto.slice(comun.i, comun.fin)}?`;
}

export const SOLO_NOTA = 'nota';
const MAX_OPCIONES = 6;

// tareas: las de la hoja ({ clave, titulo, proyectoId, propuesta }).
// otras: actividades del plan que no están en su hoja ({ titulo, proyectoId, responsableIds }).
// elegidos: lo contestado, por el texto del pedazo.
// { marcas, respuestas: Map(clave -> { avance, nota }), extras, dudas, notas }
export function leerReporteEnFrase(texto, { tareas = [], proyectos = [], personas = [], otras = [], elegidos = {} } = {}) {
  const ctx = { tareas, proyectos, personas, otras };
  const marcas = [];
  const respuestas = new Map();
  const extras = [];
  const dudas = [];
  const notas = [];
  let actual = null; // { clave, oracion } de lo último que se nombró
  const marcar = (p, tipo) => marcas.push({ ini: p.ini, fin: p.fin, tipo });
  const responder = (p, clave, avance, nota) => {
    const previa = respuestas.get(clave);
    // "Lo envié, pero falta corregir los gráficos": todavía no termina.
    const corrige = avance === 'avance' && previa?.avance === 'terminada' && A_MEDIAS.test(nor(p.texto));
    respuestas.set(clave, {
      avance: !corrige && previa?.avance && (!avance || PESO[previa.avance] > PESO[avance]) ? previa.avance : avance ?? null,
      nota: juntarNotas(previa?.nota, nota),
    });
    actual = { clave, oracion: p.oracion };
    marcar(p, avance === 'trabada' ? 'espera' : 'tarea');
  };
  // Primero la que ya tiene algo registrado hoy.
  const conAlgo = (a, b) => Number(Boolean(b.propuesta)) - Number(Boolean(a.propuesta));
  // Lo que puede estar en espera: lo ya terminado no, y primero lo que no tiene respuesta.
  const puedenEsperar = () => tareas.filter((t) => (respuestas.get(t.clave)?.avance ?? t.propuesta?.avance) !== 'terminada').sort((a, b) => conAlgo(b, a));
  const preguntar = (p, opciones, pregunta) => {
    const orden = opciones.slice(0, MAX_OPCIONES);
    dudas.push({ texto: p.texto, pregunta, opciones: orden.map((t) => ({ clave: t.clave, titulo: t.titulo, proyectoId: t.proyectoId ?? null })) });
    marcar(p, 'duda');
  };
  const anotar = (p) => { notas.push(may(limpio(p.texto))); marcar(p, 'nota'); };

  for (const p of pedazos(texto, ctx)) {
    const n = nor(p.texto);
    // Lo contestado vale aunque el pedazo se siga escribiendo.
    const elegida = Object.entries(elegidos).find(([dicho]) => p.texto.startsWith(dicho))?.[1] ?? null;
    if (elegida === SOLO_NOTA) { anotar(p); continue; }
    if (p.espera) {
      const delante = p.texto.slice(0, p.espera.i);
      const calces = tareasDichas(delante, tareas, proyectos);
      // "Falta el listado para la supervisión": la tarea va después de "para".
      const [, que, resto] = (!calces.length && p.espera.que?.match(/^(.+?),?\s+para\s+(.+)$/i)) || [];
      const paraEsta = resto ? mejorDe(tareasDichas(resto, tareas, [])) : null;
      const espera = paraEsta ? { ...p.espera, que } : p.espera;
      const previa = actual && respuestas.get(actual.clave);
      const clave = elegida ?? mejorDe(calces) ?? paraEsta ?? (!calces.length && previa && (previa.avance !== 'terminada' || actual.oracion === p.oracion) ? actual.clave : null);
      if (clave) {
        // Lo ya terminado sigue terminado: lo que falta va como nota.
        const terminada = respuestas.get(clave)?.avance === 'terminada';
        const antes = calces.length ? notaDelPedazo(limpio(delante), calces[0].calzan) : '';
        responder(p, clave, terminada ? 'terminada' : 'trabada', juntarNotas(antes, notaDeEspera(espera)));
        if (terminada) marcas.at(-1).tipo = 'tarea';
      } else if (calces.length || puedenEsperar().length) preguntar(p, calces.length ? calces.map((c) => c.t).sort(conAlgo) : puedenEsperar(), p.espera.que ? `¿Qué tarea espera ${p.espera.que}?` : '¿Qué tarea está en espera?');
      else anotar(p);
      continue;
    }
    if (AYUDA.test(n) && !elegida) { extras.push({ texto: p.texto, ini: p.ini, fin: p.fin, ...otroTrabajo(p, ctx) }); marcar(p, 'extra'); continue; }
    const clave = elegida ?? mejorDe(p.calces);
    if (clave) {
      const calzan = p.calces.find((c) => c.t.clave === clave)?.calzan ?? [];
      responder(p, clave, p.estado, notaDelPedazo(p.texto, calzan));
      continue;
    }
    const conObjeto = !SOLO_ESTADO.test(n.replace(/[^a-zñ0-9% ]/g, ' ')) && palabras(n).length > 2;
    const hizo = HICE.test(n) && conObjeto;
    if (p.calces.length > 1 && !(hizo && p.calces[0].soloProyecto)) { preguntar(p, p.calces.map((c) => c.t).sort(conAlgo), preguntaDe(p, p.calces)); continue; }
    // "Mañana lo termino" sigue hablando de lo anterior.
    if (actual && p.estado && /\b(?:lo|la|los|las)\s+\w+/.test(n)) { responder(p, actual.clave, p.estado, notaDelPedazo(p.texto, [])); continue; }
    if (hizo) { extras.push({ texto: p.texto, ini: p.ini, fin: p.fin, ...otroTrabajo(p, ctx) }); marcar(p, 'extra'); continue; }
    if (actual && actual.oracion === p.oracion && SIGUE.test(n)) { responder(p, actual.clave, p.estado, notaDelPedazo(p.texto, [])); continue; }
    anotar(p);
  }
  return { marcas, respuestas, extras, dudas, notas };
}
