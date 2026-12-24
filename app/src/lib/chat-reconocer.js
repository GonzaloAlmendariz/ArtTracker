// Escribir de corrido en el chat (23 dic 2026): sin «@», «#» ni «$», lo que se
// acaba de escribir puede ser una persona, una fecha o una entrega. No se
// cambia nada solo: se ofrece junto al cuadro y se acepta con Tab (o con un
// toque en el teléfono), como en Notas. Seguir escribiendo lo deja como texto.
// Sin React.
import { fmtCorto } from './domain.js';
import { fechaCompleta, sugerenciasDeFecha } from './fechas-naturales.js';
import { normalizar } from './piezas-de-corrido.js';
import { rangosDePiezas } from './chat-piezas.js';

const lista = (v) => (Array.isArray(v) ? v : []);
const MAX_PALABRAS = 7;
const LETRA = /[\p{L}\p{N}]/u;
// Días dichos por su nombre: la fecha se escribe al lado para que no cambie de
// sentido al leer el mensaje otro día («viernes 25 dic»).
const POR_NOMBRE = /^(hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)$/;
const CORTAS = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'en', 'y', 'e', 'a', 'al', 'con', 'para', 'por', 'que', 'su', 'mi']);

const cerrada = (e) => ['entregado', 'aprobado'].includes(e?.estado) || e?.noAplica;
const palabras = (frase) => normalizar(frase).split(' ').filter(Boolean);
const deContenido = (frase) => palabras(frase).filter((p) => !CORTAS.has(p));

function personaDe(frase, personas) {
  const aguja = normalizar(frase);
  if (aguja.length < 3) return null;
  const entero = personas.filter((p) => normalizar(p.nombre) === aguja);
  const deNombre = entero.length ? entero : aguja.includes(' ') ? [] : personas.filter((p) => palabras(p.nombre)[0] === aguja);
  if (deNombre.length !== 1) return null;
  const p = deNombre[0];
  return { clase: 'persona', valor: p.id, etiqueta: entero.length ? p.nombre : p.nombre.trim().split(/\s+/)[0], completa: p.nombre };
}

// Un número al final puede estar a medias ("el 2" camino a "el 28"): la fecha se
// ofrece cuando ya se cerró con un espacio o tras una pausa (`cerrado`).
function fechaDe(frase, hoy, cerrado) {
  if (!cerrado && /\d$/.test(frase)) return null;
  const aguja = normalizar(frase);
  const soloDia = /^el (\d{1,2})$/.test(aguja);
  const f = soloDia ? sugerenciasDeFecha(aguja, hoy)[0] : /\d/.test(aguja) || POR_NOMBRE.test(aguja) ? fechaCompleta(aguja, hoy) : null;
  if (!f || f.valor < hoy || /^en /.test(aguja)) return null;
  const etiqueta = POR_NOMBRE.test(aguja) ? `${frase} ${fmtCorto(f.valor)}` : f.etiqueta;
  return { clase: 'fecha', valor: f.valor, etiqueta, completa: etiqueta, ...(soloDia ? { corre: 3 } : {}) };
}

// Una entrega: su nombre entero o el comienzo de palabras que nombra una sola.
// Una sola palabra común ("el campo", "la base") no basta: hacen falta dos de
// su nombre, o el nombre entero.
function entregaDe(frase, proyectos, proyectoId) {
  const aguja = normalizar(frase);
  const contenido = deContenido(frase);
  if (!contenido.length || CORTAS.has(palabras(frase)[0]) || CORTAS.has(palabras(frase).at(-1))) return null;
  const todas = proyectos.flatMap((p) => lista(p.entregables)
    .filter((e) => e?.id && e?.nombre && !cerrada(e)).map((e) => ({ p, e, nombre: normalizar(e.nombre) })));
  const buscar = (deEste) => {
    const donde = todas.filter((x) => (x.p.id === proyectoId) === deEste);
    const exactas = donde.filter((x) => x.nombre === aguja);
    if (exactas.length) return exactas.length === 1 && aguja.length >= 4 ? exactas[0] : null;
    const parecidas = contenido.length >= 2 ? donde.filter((x) => ` ${x.nombre} `.includes(` ${aguja} `)) : [];
    return parecidas.length === 1 ? parecidas[0] : null;
  };
  const x = (proyectoId && buscar(true)) || buscar(false);
  if (!x) return null;
  return { clase: 'entregable', valor: `${x.p.id}/${x.e.id}`, etiqueta: x.e.nombre, completa: x.e.nombre, proyectoId: x.p.id };
}

// Lo que está justo antes del cursor, o null. Devuelve { desde, hasta, opcion }
// con la misma forma que espera ponerPieza.
export function reconocer(texto, cursor, { personas = [], proyectos = [], piezas = [], hoy, proyectoId = null, yo = null, enPausa = false } = {}) {
  const escrito = String(texto ?? '');
  if (LETRA.test(escrito[cursor] ?? '')) return null;
  const antes = escrito.slice(0, cursor).replace(/ $/, '');
  if (!antes || !LETRA.test(antes.at(-1))) return null;
  const hasta = antes.length;
  const cerrado = enPausa || hasta < cursor;
  const puestas = rangosDePiezas(escrito, piezas);
  const tope = Math.max(0, ...puestas.filter((r) => r.desde < hasta).map((r) => r.hasta));
  if (tope >= hasta) return null;
  const dichas = new Set(puestas.map((r) => /\]\([a-z]+:([^)]+)\)/.exec(r.pieza.token ?? '')?.[1]).filter(Boolean));
  const inicios = [];
  for (const m of antes.matchAll(/[^\s¿¡("'.,;:!?]+/g)) if (m.index >= tope) inicios.push(m.index);
  const vigentes = lista(proyectos).filter((p) => p?.id && !p.archivado);
  const gente = lista(personas).filter((p) => p?.id && p?.nombre && p.id !== yo);
  // De la frase más larga a la más corta: «Informe final» antes que «final».
  for (const desde of inicios.slice(-MAX_PALABRAS)) {
    const frase = antes.slice(desde);
    if (/[\n@#$/]/.test(frase) && !/^\d/.test(frase)) continue;
    const opcion = personaDe(frase, gente) ?? fechaDe(frase, hoy, cerrado) ?? entregaDe(frase, vigentes, proyectoId);
    if (!opcion || dichas.has(opcion.valor)) continue;
    const { corre = 0, ...o } = opcion;
    return { desde: desde + corre, hasta: cursor, opcion: o };
  }
  return null;
}
