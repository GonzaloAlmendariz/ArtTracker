// Clasificador de líneas de una nota (U1 del plan de notas, 29 sep 2026).
//
// El dueño redacta en prosa con chips («@Ulises finalizar bitácora de campo
// para el $2 oct»), sin casillas ni etiquetas en negrita, que es lo único que el
// resto de la app sabe leer. Este lector propone qué es cada línea para que,
// al registrar la reunión, el dueño confirme y la app agregue la marca que ya
// entiende (casilla, «Esperando», «Reunión acordada», «Tema para reunión»).
// Solo lee: no cambia el texto ni decide por el dueño.
//
// Tipos: compromiso · esperando · evento · tema · rol · pasado · detalle · ninguno.
import { ACCIONES_POR_DEFECTO, fragmentosInline, grupoDeAccion, leerCierre, seccionDeEncabezado } from './bitacora-format.js';
import { ENVIADO, FUTURO, PENDIENTE, normalizar } from './transcripcion.js';

// Lo que ya tiene forma para la app no se vuelve a proponer.
const CASILLA = /^\s*[-*]\s+\[[ xX]\]/;
const VINETA = /^\s*(?:[-*]|\d+[.)])\s+(?!\[)/;
const ETIQUETADA = /^\s*(?:[-*]\s+)?\*\*[^*\n]+:\*\*/;
const ESTRUCTURA = /^\s*(?:#{1,6}\s|>|---\s*$)/;

// Esperar a un tercero: «a la espera de su respuesta», «esperando que confirme».
const ESPERA = /\b(?:a la espera|en espera de|esperando|pendiente(?:s)? de (?:su |la )?(?:respuesta|confirmacion|aprobacion)|a que (?:nos )?(?:responda|confirme|apruebe|envie)|que (?:nos )?confirme)\b/;
// Hechos ya ocurridos, dichos en tercera persona («Renzo envió el reporte»).
const PASADO = /\b(?:envio|entrego|mando|realizo|hizo|termino|culmino|presento|reviso|compartio|se realizo|se hizo|se reviso|se presento|ya (?:se )?\w+(?:o|aron))\b/;
// Una hora dicha a mano: «3pm», «15:00», «a las 3», «10 am».
const HORA = /\b(?:a las\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?|hrs?|h)\b|\ba las\s+(\d{1,2})(?:[:.](\d{2}))?\b/;
const HORA_CON_MINUTOS = /\b([01]?\d|2[0-3]):([0-5]\d)\b/;
const EVENTO = /\b(?:reunion|llamada|taller|retroalimentacion|capacitacion|presentacion|sesion|visita|exposicion|videollamada)\b/;
// Algo para decir en otra reunión: «en la reunión intersemanal del 12 oct mencionarles…».
const OTRA_REUNION = /\b(?:en|para) (?:la|el) (?:proxim[ao] |siguiente )?(?:reunion|intersemanal|comite|sesion)\b/;
const MENCION = /\b(?:mencion\w*|coment\w*|plante\w*|pregunt\w*|propon\w*|toc\w*|conversar\w*)\b/;
// Empezar la línea con un infinitivo de conversación («Preguntarle a Sabina…»).
const INICIO_CONVERSAR = /^(?:preguntar\w*|mencionar\w*|plantear\w*|comentar\w*|consultar\w*)\b/;

export function horaDeTexto(texto = '') {
  const plano = normalizar(texto);
  // "15:00" es una hora aunque no diga "a las".
  const m = plano.match(HORA) ?? plano.match(HORA_CON_MINUTOS);
  if (!m) return null;
  // "Reunión de 2 h" dice cuánto dura, no a qué hora es.
  if (/^hr?s?$/.test(m[3] ?? '') && !m[2] && Number(m[1]) < 8 && !m[0].startsWith('a las')) return null;
  let horas = Number(m[1] ?? m[4]);
  const minutos = Number(m[2] ?? m[5] ?? 0);
  const sufijo = (m[3] ?? '').replace(/[\s.]/g, '');
  if (sufijo.startsWith('p') && horas < 12) horas += 12;
  if (sufijo.startsWith('a') && horas === 12) horas = 0;
  // «a las 3» sin am/pm en horario de oficina es de la tarde.
  if ((!sufijo && m[4]) || /^hr?s?$/.test(sufijo)) { if (horas >= 1 && horas <= 7) horas += 12; }
  if (horas > 23 || minutos > 59) return null;
  return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}

function leerLinea(linea, acciones) {
  const fragmentos = fragmentosInline(linea);
  const refs = fragmentos.filter((f) => f.tipo === 'referencia');
  const de = (clase) => refs.filter((f) => f.clase === clase);
  const plano = fragmentos.map((f) => f.texto).join('').replace(/^\s*(?:[-*]|\d+[.)])\s+/, '').replace(/\s+/g, ' ').trim();
  const accion = de('accion')[0] ?? null;
  return {
    plano,
    n: normalizar(plano),
    personas: [...new Set(de('persona').map((f) => f.valor))],
    fechas: de('fecha').map((f) => f.valor.slice(0, 10)),
    plazo: de('plazo')[0]?.valor ?? null,
    citas: refs.filter((f) => ['entregable', 'macro', 'micro'].includes(f.clase)).map((f) => ({ clase: f.clase, valor: f.valor, texto: f.texto })),
    accion: accion ? { valor: accion.valor, efecto: grupoDeAccion(accion.valor, acciones) } : null,
    cerrada: de('estado').some((f) => leerCierre(f.valor)),
    empiezaConPersona: /^\s*(?:[-*]\s+)?@\[[^\]]+\]\(persona:/.test(linea),
  };
}

// El efecto de un verbo escrito sin chip al inicio de la línea («Evaluar el
// riesgo…»): si coincide con un verbo de la lista, cuenta como si fuera chip.
function efectoDeInicio(n, acciones) {
  const primera = n.split(' ')[0] ?? '';
  const accion = acciones.find((a) => primera.startsWith(normalizar(a.etiqueta).slice(0, Math.max(4, normalizar(a.etiqueta).length - 2))));
  return accion ? { valor: accion.valor, efecto: accion.grupo } : null;
}

function tipoDeLinea(l, acciones) {
  const tieneFecha = l.fechas.length > 0 || Boolean(l.plazo);
  const obligacion = PENDIENTE.test(l.n) || FUTURO.test(l.plano);
  const accion = l.accion ?? efectoDeInicio(l.n, acciones);
  // 1 · Lo que se espera de otros va primero: «ya se envió… a la espera de su respuesta».
  if (ESPERA.test(l.n) || accion?.efecto === 'esperar') return { tipo: 'esperando', accion };
  // 2 · Un evento con hora.
  const hora = horaDeTexto(l.plano);
  if (tieneFecha && hora && EVENTO.test(l.n)) return { tipo: 'evento', accion, hora };
  // 3 · El chip de acción manda.
  if (l.accion) {
    if (l.accion.efecto === 'conversar') return { tipo: 'tema', accion };
    if (l.accion.efecto === 'coordinar') return { tipo: 'rol', accion };
    return { tipo: 'compromiso', accion };
  }
  // 4 · Un tema para otra reunión.
  if (OTRA_REUNION.test(l.n) && MENCION.test(l.n)) return { tipo: 'tema', accion };
  // 5 · Un hecho ya ocurrido (sin intención de futuro) no es una tarea.
  if ((ENVIADO.test(l.n) || PASADO.test(l.n)) && !obligacion) return { tipo: 'pasado', accion };
  // 6 · Un compromiso: alguien, y una fecha o una obligación; o la línea empieza
  // con la persona («@Gonzalo en el próximo correo…», la costumbre del dueño).
  if (l.personas.length && (tieneFecha || obligacion || l.empiezaConPersona || accion)) {
    if (!obligacion && !tieneFecha && INICIO_CONVERSAR.test(l.n)) return { tipo: 'tema', accion };
    return { tipo: 'compromiso', accion };
  }
  if (INICIO_CONVERSAR.test(l.n)) return { tipo: 'tema', accion };
  if (accion && (tieneFecha || obligacion)) return { tipo: accion.efecto === 'conversar' ? 'tema' : 'compromiso', accion };
  return { tipo: 'ninguno', accion };
}

// Recorre la nota línea por línea. `indice` es el número de línea en el texto
// tal como está guardado, para poder marcarla después sin tocar las demás.
export function clasificarLineasDeNota(texto = '', { acciones = ACCIONES_POR_DEFECTO } = {}) {
  const lineas = String(texto ?? '').replace(/\r\n?/g, '\n').split('\n');
  const salida = [];
  let anterior = null;
  // Dentro de una sección de la nota («### Decisiones», «### Pendientes»…) cada
  // ítem ya tiene su tipo: no se vuelve a proponer.
  let enSeccion = false;
  lineas.forEach((linea, indice) => {
    if (/^\s*#{1,6}\s/.test(linea)) enSeccion = Boolean(seccionDeEncabezado(linea));
    else if (/^\s*---\s*$/.test(linea)) enSeccion = false;
    if (enSeccion) return;
    // Una línea en blanco no corta: las viñetas suelen ir separadas de su tarea.
    if (!linea.trim()) return;
    // Una casilla ya es un compromiso: sus viñetas siguen siendo su detalle.
    if (CASILLA.test(linea)) { anterior = { tipo: 'compromiso', indice }; return; }
    if (/^\s*(?:[-*]\s+)?\*\*Tema para reuni[oó]n:\*\*/.test(linea)) { anterior = { tipo: 'tema', indice }; return; }
    if (ETIQUETADA.test(linea) || ESTRUCTURA.test(linea)) { anterior = null; return; }
    const l = leerLinea(linea, acciones);
    if (l.cerrada || !l.plano) return;
    // Las viñetas bajo un compromiso, un tema o algo esperado son su detalle
    // («Preparar un correo a Fanny» y, debajo, lo que dirá el correo).
    const esVineta = VINETA.test(linea);
    if (esVineta && anterior && ['compromiso', 'tema', 'esperando'].includes(anterior.tipo) && !l.fechas.length) {
      salida.push({ indice, tipo: 'detalle', de: anterior.indice, texto: l.plano, personas: l.personas, fechas: l.fechas, hora: null, citas: l.citas, accion: null });
      return;
    }
    const { tipo, accion, hora = null } = tipoDeLinea(l, acciones);
    const item = { indice, tipo, texto: l.plano, personas: l.personas, fechas: l.fechas, plazo: l.plazo, hora, citas: l.citas, accion };
    salida.push(item);
    if (!esVineta) anterior = item;
  });
  return salida;
}
