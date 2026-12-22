// Decisiones — lectura pura de todo lo que se decidió en la
// cartera. La fuente de verdad es la nota: una línea «**Decisión:** …» escrita
// en cualquier nota de bitácora (con el «/» del editor), las entradas antiguas
// de tipo decisión y las resoluciones de las actas de la reunión de estatus que
// quedaron en sus eventos. Este módulo solo las junta y las ordena; no crea,
// corrige ni completa nada.
import { expandirSecciones, fragmentosInline, referenciaComoTexto, textoPlano } from './bitacora-format.js';
import { ESTADO_RESOLUCION_LABEL } from './committee-planning.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);

// La línea puede escribirse suelta o como viñeta; lo que cuenta es la etiqueta
// al inicio, en negrita (acta) o en texto libre («Decisión: …», dic 2026:
// «Escribir nota» guarda lo escrito tal cual, sin convertir nada).
const LINEA_DECISION = /^\s*(?:[-*]\s+|\d+[.)]\s+)?(?:\*\*Decisi[oó]n:\*\*|Decisi[oó]n:)(.*)$/;

// L8 (dic 2026): una línea «Decisión:» que nombra una macro, una micro o un
// entregable con `#` queda ligada a lo que cambia y se ve desde esa pieza.
export const esLineaDeDecision = (linea = '') => LINEA_DECISION.test(String(linea));
const CLASES_PLAN = new Set(['macro', 'micro', 'entregable']);
// Las piezas ligadas al final de la línea no son parte de la frase: el
// registro las muestra aparte, como «Cambia».
const PIEZAS_AL_FINAL = /(?:\s*@\[[^\]\n]*\]\((?:macro|micro|entregable):[^)\n]*\))+\s*$/;
const sinPiezasAlFinal = (texto = '') => String(texto).replace(PIEZAS_AL_FINAL, '');
const piezasDelPlan = (texto) => {
  const vistas = new Set();
  const salida = [];
  for (const f of fragmentosInline(texto)) {
    if (f.tipo !== 'referencia' || !CLASES_PLAN.has(f.clase) || !f.valor) continue;
    const k = `${f.clase}:${f.valor}`;
    if (vistas.has(k)) continue;
    vistas.add(k);
    salida.push({ clase: f.clase, id: f.valor, nombre: f.texto });
  }
  return salida;
};

// Lo que dice una línea sin su etiqueta ni separadores sueltos al borde.
const limpiar = (texto) => textoPlano(texto, { unaLinea: true })
  .trim()
  .replace(/^[\s—–,;:-]+|[\s—–,;:-]+$/g, '');

// D14: una entrada entera de tipo decisión se leía aplanada («… · • Asignada:
// … · ☐ Enviar…»). Se separa en su frase (los párrafos), sus puntos (las
// viñetas) y se dejan fuera las casillas: un compromiso no es la decisión.
function partesDeDecision(texto = '') {
  const frase = [];
  const puntos = [];
  for (const linea of String(texto).replace(/\r\n?/g, '\n').split('\n')) {
    const limpia = linea.trim();
    if (!limpia || /^[-*]\s+\[[ xX]\]/.test(limpia)) continue;
    const vineta = limpia.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (vineta) puntos.push(vineta[1]);
    else frase.push(limpia);
  }
  return { frase: frase.join(' '), puntos };
}

const referencias = (texto, clase) => [...new Set(fragmentosInline(texto)
  .filter((f) => f.tipo === 'referencia' && f.clase === clase)
  .map((f) => f.valor))];

// Líneas «Decisión:» de una nota, en el orden en que se escribieron.
export function lineasDeDecision(texto = '') {
  const salida = [];
  // Los ítems bajo «### Decisiones» cuentan igual que «Decisión:» suelta.
  expandirSecciones(texto).split('\n').forEach((linea, indice) => {
    const resto = linea.match(LINEA_DECISION)?.[1];
    if (!resto?.trim()) return;
    const textoLinea = limpiar(sinPiezasAlFinal(resto));
    if (!textoLinea) return;
    salida.push({
      indice,
      texto: textoLinea,
      responsableIds: referencias(resto, 'persona'),
      fechas: referencias(resto, 'fecha'),
      cambia: piezasDelPlan(resto),
    });
  });
  return salida;
}

// Fecha de cada sesión de reunión: la más temprana de sus notas, como la lee
// Reuniones, para que el origen diga el mismo día en los dos lugares. Una
// reunión particular también trae su título.
function fechasDeSesion(bitacora) {
  const fechas = new Map();
  const titulos = new Map();
  for (const entrada of bitacora) {
    if (!entrada?.reunionId || !entrada.fecha) continue;
    const actual = fechas.get(entrada.reunionId);
    if (!actual || entrada.fecha < actual) fechas.set(entrada.reunionId, entrada.fecha);
    const titulo = String(entrada.titulo ?? '').trim();
    if (titulo && !titulos.has(entrada.reunionId)) titulos.set(entrada.reunionId, titulo);
  }
  return { fechas, titulos };
}

const clave = (eventoId, itemId) => `${eventoId}::${itemId}`;

export function registroDeDecisiones(data, { proyectoId = null, responsableId = null, desde = null } = {}) {
  const bitacora = lista(data?.bitacora)
    .filter((entrada) => entrada && typeof entrada === 'object' && entrada.fecha)
    .slice()
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.id).localeCompare(String(a.id)));
  const { fechas: sesiones, titulos } = fechasDeSesion(bitacora);
  const items = [];

  // Entradas que el cierre de un acta proyectó a la bitácora: se leen junto a
  // su resolución para contarlas una sola vez y poder abrir la nota.
  const entradaDeResolucion = new Map();
  for (const entrada of bitacora) {
    const origen = entrada.origenComite;
    if (entrada.tipo === 'decision' && origen?.eventoId && origen?.itemId) {
      entradaDeResolucion.set(clave(origen.eventoId, origen.itemId), entrada);
    }
  }

  // 1. Actas cerradas de la reunión de estatus.
  const resolucionesLeidas = new Set();
  for (const evento of lista(data?.eventos)) {
    const origen = evento?.origenComite;
    const acta = origen?.acta;
    if (!acta?.cerradaEn) continue;
    const agenda = new Map(lista(origen.agenda).map((item) => [item.itemId, item]));
    for (const resolucion of lista(acta.resoluciones)) {
      const tema = agenda.get(resolucion?.itemId);
      const acuerdo = String(resolucion?.acuerdo ?? '').trim();
      if (!resolucion?.itemId || !acuerdo) continue;
      const k = clave(evento.id, resolucion.itemId);
      resolucionesLeidas.add(k);
      const entrada = entradaDeResolucion.get(k) ?? null;
      items.push({
        id: `acta:${evento.id}:${resolucion.itemId}`,
        fecha: acta.cerradaEn,
        proyectoId: tema?.proyectoId ?? entrada?.proyectoId ?? null,
        texto: acuerdo,
        tema: tema?.titulo ?? null,
        responsableIds: resolucion.responsableId ? [resolucion.responsableId] : [],
        autorId: null,
        fechas: resolucion.seguimientoFecha ? [resolucion.seguimientoFecha] : [],
        cambia: [],
        origen: 'acta',
        reunion: { tipo: 'estatus', id: evento.id, fecha: evento.fecha ?? acta.cerradaEn },
        entradaId: entrada?.id ?? null,
        seguimiento: {
          estado: resolucion.estado ?? null,
          estadoLabel: ESTADO_RESOLUCION_LABEL[resolucion.estado] ?? null,
          fecha: resolucion.seguimientoFecha ?? null,
          responsableId: resolucion.responsableId ?? null,
        },
      });
    }
  }

  for (const entrada of bitacora) {
    if (!entrada.texto) continue;
    // 2. Líneas «Decisión:» de cualquier nota. Si una entrada de tipo decisión
    // también las tiene, cuentan las líneas y no la entrada entera.
    const lineas = lineasDeDecision(entrada.texto);
    const reunion = entrada.reunionId
      ? {
        tipo: 'sesion',
        id: entrada.reunionId,
        fecha: sesiones.get(entrada.reunionId) ?? entrada.fecha,
        ...(titulos.has(entrada.reunionId) ? { titulo: titulos.get(entrada.reunionId) } : {}),
      }
      : null;
    for (const linea of lineas) {
      items.push({
        id: `nota:${entrada.id}:${linea.indice}`,
        fecha: entrada.fecha,
        proyectoId: entrada.proyectoId ?? null,
        texto: linea.texto,
        tema: null,
        responsableIds: linea.responsableIds,
        autorId: entrada.autorId ?? null,
        fechas: linea.fechas,
        cambia: linea.cambia,
        lineaIndice: linea.indice,
        origen: 'nota',
        reunion,
        entradaId: entrada.id,
        seguimiento: null,
      });
    }
    // Las que se escribieron como cualquier frase ("Decidimos ampliar la
    // muestra"): quedaron anotadas con la nota al guardarla.
    const dichas = lista(entrada.plan).filter((c) => c.que === 'decision' && c.nombre && !esLineaDeDecision(c.frase));
    dichas.forEach((dicha, indice) => {
      items.push({
        id: `nota:${entrada.id}:dicha-${indice}`,
        fecha: entrada.fecha,
        proyectoId: entrada.proyectoId ?? null,
        texto: limpiar(dicha.nombre),
        tema: null,
        responsableIds: [],
        autorId: entrada.autorId ?? null,
        fechas: [],
        cambia: [],
        origen: 'nota',
        reunion,
        entradaId: entrada.id,
        seguimiento: null,
      });
    });
    if (lineas.length || dichas.length || entrada.tipo !== 'decision') continue;

    // 3. Entradas de tipo decisión. Las que vienen de un acta ya leída se
    // cuentan en su resolución.
    const origen = entrada.origenComite;
    if (origen?.eventoId && resolucionesLeidas.has(clave(origen.eventoId, origen.itemId))) continue;
    const { frase, puntos } = partesDeDecision(entrada.texto);
    const propio = [frase, ...puntos].join('\n');
    const nombrados = referencias(propio, 'persona');
    const responsableIds = nombrados.length
      ? nombrados
      : entrada.seguimientoResponsableId ? [entrada.seguimientoResponsableId] : [];
    items.push({
      id: `bitacora:${entrada.id}`,
      fecha: entrada.fecha,
      proyectoId: entrada.proyectoId ?? null,
      texto: limpiar(sinPiezasAlFinal(frase || puntos[0] || entrada.texto)),
      puntos: (frase ? puntos : puntos.slice(1)).map(limpiar).filter(Boolean),
      tema: null,
      responsableIds,
      autorId: entrada.autorId ?? null,
      fechas: referencias(propio, 'fecha'),
      cambia: piezasDelPlan(entrada.texto),
      origen: 'bitacora',
      reunion: origen?.eventoId ? { tipo: 'estatus', id: origen.eventoId, fecha: null } : reunion,
      entradaId: entrada.id,
      seguimiento: entrada.seguimientoEstado || entrada.seguimientoFecha ? {
        estado: origen?.estado ?? entrada.seguimientoEstado ?? null,
        estadoLabel: ESTADO_RESOLUCION_LABEL[origen?.estado] ?? null,
        fecha: entrada.seguimientoFecha ?? null,
        responsableId: entrada.seguimientoResponsableId ?? null,
      } : null,
    });
  }

  // Orden estable: por fecha descendente; dentro del mismo día se conserva el
  // orden de lectura (actas, luego notas, en el orden en que se escribieron).
  return items
    .filter((item) => !proyectoId || item.proyectoId === proyectoId)
    .filter((item) => !responsableId || item.responsableIds.includes(responsableId))
    .filter((item) => !desde || String(item.fecha) >= desde)
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

// Para la ficha del proyecto: lo último que se decidió, ya ordenado.
export function ultimasDecisionesDeProyecto(data, proyectoId, { limite = 3 } = {}) {
  if (!proyectoId) return [];
  return registroDeDecisiones(data, { proyectoId }).slice(0, Math.max(0, limite));
}

// Cómo se nombra el origen en pantalla: «Reunión de estatus del 28 set»,
// «Reunión particular · Muestra con el cliente · 25 set», «Acta del 3 set»,
// «Nota del 12 ago». `fmt` formatea una fecha ISO.
export function origenDeDecision(item, fmt = (fecha) => fecha) {
  if (item?.origen === 'acta') return `Acta del ${fmt(item.fecha)}`;
  if (item?.reunion?.tipo === 'sesion' && item.reunion.titulo) {
    return `Reunión particular "${item.reunion.titulo}" del ${fmt(item.reunion.fecha ?? item.fecha)}`;
  }
  if (item?.reunion?.tipo === 'sesion') return `Reunión de estatus del ${fmt(item.reunion.fecha ?? item.fecha)}`;
  if (item?.reunion?.tipo === 'estatus') return `Reunión de estatus del ${fmt(item.reunion.fecha ?? item.fecha)}`;
  return `Nota del ${fmt(item?.fecha)}`;
}

// L8: las decisiones que cambian una pieza del plan, de la más reciente a la
// más antigua. `clase` es macro, micro o entregable.
export function decisionesQueCambian(data, { clase, id }) {
  if (!clase || !id) return [];
  return registroDeDecisiones(data)
    .filter((item) => (item.cambia ?? []).some((pieza) => pieza.clase === clase && pieza.id === id));
}

// En qué línea del texto guardado vive una decisión del registro: la línea
// «Decisión:» cuyo texto limpio coincide; si la decisión es una entrada
// entera de tipo decisión, su primera línea con contenido.
function lineaDeLaDecision(lineas, item) {
  if (item?.origen === 'nota') {
    const objetivo = String(item.texto ?? '');
    // El registro guarda en qué línea está la decisión: dos decisiones con el
    // mismo texto en una nota no se confunden. Se comprueba que siga ahí.
    if (Number.isInteger(item.lineaIndice)) {
      const expandida = expandirSecciones(lineas.join('\n')).split('\n')[item.lineaIndice];
      const resto = expandida?.match(LINEA_DECISION)?.[1];
      if (resto != null && limpiar(sinPiezasAlFinal(resto)) === objetivo) return item.lineaIndice;
    }
    const indice = lineas.findIndex((linea) => {
      const resto = linea.match(LINEA_DECISION)?.[1];
      return resto != null && limpiar(sinPiezasAlFinal(resto)) === objetivo;
    });
    if (indice >= 0) return indice;
    // Ítem bajo «### Decisiones»: la línea suelta que dice lo mismo.
    return lineas.findIndex((linea) => limpiar(sinPiezasAlFinal(linea.replace(/^\s*(?:[-*]\s+|\d+[.)]\s+)/, ''))) === objetivo);
  }
  if (item?.origen === 'bitacora') {
    // Al final de la frase (el último párrafo); si solo hay viñetas, en la
    // primera, que es la que el registro muestra como decisión.
    const esParrafo = (linea) => linea.trim() && !/^\s*(?:[-*•]|\d+[.)])\s+/.test(linea);
    const ultimoParrafo = lineas.findLastIndex(esParrafo);
    if (ultimoParrafo >= 0) return ultimoParrafo;
    return lineas.findIndex((linea) => linea.trim() && !/^\s*[-*]\s+\[[ xX]\]/.test(linea));
  }
  return -1;
}

// Liga (o desliga) una pieza del plan a una decisión escribiendo o quitando
// su referencia `#` al final de la línea. Devuelve el texto nuevo, o el mismo
// si no encontró la línea o ya estaba como se pide.
export function ligarPiezaADecision(texto = '', item, pieza, { quitar = false } = {}) {
  if (!pieza?.clase || !pieza?.id) return texto;
  const lineas = String(texto).replace(/\r\n?/g, '\n').split('\n');
  const indice = lineaDeLaDecision(lineas, item);
  if (indice < 0) return texto;
  const linea = lineas[indice];
  const ya = piezasDelPlan(item?.origen === 'bitacora' ? texto : linea)
    .some((p) => p.clase === pieza.clase && p.id === pieza.id);
  if (quitar) {
    const id = String(pieza.id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const token = new RegExp(`\\s*@\\[[^\\]\\n]*\\]\\(${pieza.clase}:${id}\\)`, 'g');
    // Una entrada entera de decisión liga piezas en cualquiera de sus líneas
    // (el registro las lee de todo el texto): se quitan de todas.
    const objetivos = item?.origen === 'bitacora' ? lineas.map((_, i) => i) : [indice];
    let cambio = false;
    for (const i of objetivos) {
      if (!piezasDelPlan(lineas[i]).some((p) => p.clase === pieza.clase && p.id === pieza.id)) continue;
      lineas[i] = lineas[i].replace(token, '').replace(/\s+$/, '');
      cambio = true;
    }
    if (!cambio) return texto;
  } else {
    if (ya) return texto;
    lineas[indice] = `${linea.replace(/\s+$/, '')} ${referenciaComoTexto(pieza.clase, pieza.id, pieza.nombre ?? pieza.id)}`;
  }
  return lineas.join('\n');
}
