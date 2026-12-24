// Anotador inteligente: texto pegado o dictado (correo, acta de reunión,
// reporte del día) → operaciones del catálogo, con vista previa. No guarda
// nada: devuelve «esto voy a hacer» para que la persona marque y aplique con
// aplicarLote (o la API / el MCP).
//
// Por omisión usa las reglas de siempre (transcripcion.js + acordado.js), sin
// IA. Un proveedor de IA es opcional y va detrás de una interfaz: recibe el
// texto, el catálogo y un contexto reducido, y devuelve operaciones; todas
// pasan por la misma validación y lista blanca que las de las reglas.
//
// Lo que agrega sobre las reglas (casos reales de trabajo por correo):
//  - correo: quita cabeceras, citas y firma; el asunto sugiere el proyecto;
//  - fecha renegociada («el campo termina el 21 de agosto») → mover la fecha
//    de la actividad citada, con el motivo;
//  - conformidad del cliente («dio conformidad al cuestionario») → decisión
//    en la nota y el entregable como entregado;
//  - «quedamos en esperar X del cliente» sin actividad → insumo por recibir,
//    no una micro con nombre de frase.
import { fragmentosInline, referenciaComoTexto } from '../bitacora-format.js';
import { propuestasDeLaReunion } from '../acordado.js';
import { fechasDeTexto, lineasCandidatas, normalizar, notaDeReunionParticular, proyectoParecido } from '../transcripcion.js';
import { proyectoOperativo } from '../project-lifecycle.js';
import { addDays, fmtCorto } from '../domain.js';
import { CATALOGO, esPublica } from './catalogo.js';
import { aplicar, listarOperaciones, previsualizarLote } from './index.js';
import { contextoCompleto } from './reloj.js';

const lista = (v) => (Array.isArray(v) ? v : []);

// Conformidad del cliente a un entregable: se propone registrarla (sin
// marcar: nunca se da por hecha sola). Si aún no estaba entregado, primero
// se propone entregarlo y la conformidad va con esa propuesta.
export function propuestaDeConformidad(e, proyectoId, fecha, deDonde = '') {
  if (!e || e.noAplica || e.conformidad?.en) return null;
  const conformidad = { op: 'entregable.registrar_conformidad', args: { proyectoId, entregableId: e.id, fecha, ...(deDonde ? { nota: deDonde.slice(0, 300) } : {}) } };
  if (e.estado === 'entregado') {
    return { ...conformidad, proyectoId, confianza: 'media', razon: `El cliente dio conformidad a "${e.nombre}"` };
  }
  return {
    op: 'entregable.cambiar_estado', args: { proyectoId, entregableId: e.id, estado: 'entregado' }, proyectoId, confianza: 'media',
    razon: `El cliente dio conformidad a "${e.nombre}": se da por entregado`,
    acompana: [conformidad],
  };
}

// ── Correo ────────────────────────────────────────────────────────────────
const CABECERA = /^\s*(?:de|from|para|to|cc|cco|bcc|enviado(?: el)?|sent|fecha|date|asunto|subject|re|rv|fw|fwd)\s*:/i;
const FIRMA = /^\s*(?:--\s*$|saludos|cordiales saludos|atentamente|un abrazo|gracias[,!.]?\s*$|quedo atent[oa]|enviado desde mi)/i;
const CITA_INICIO = /^\s*(?:>|el .{3,80} escribi[oó]:|on .{3,80} wrote:|-{2,}\s*(?:mensaje (?:original|reenviado)|original message|forwarded message))/i;

// La fecha de la cabecera («Enviado el: jueves, 17 de diciembre de 2026»,
// «Fecha: 17/12/2026»), para leer «el lunes» o «mañana» desde el día en que
// se escribió el correo y no desde el día en que se pega.
const CABECERA_FECHA = /^\s*(?:enviado(?: el)?|sent|fecha|date)\s*:\s*(.+)$/i;
function fechaDeCabecera(lineas, hoy) {
  for (const linea of lineas) {
    const valor = linea.match(CABECERA_FECHA)?.[1];
    if (!valor) continue;
    const iso = valor.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    const leida = iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : fechasDeTexto(valor, hoy).find((f) => f.clase === 'fecha' && f.modo === 'reemplazar' && !/^hoy$/i.test(f.dicho.trim()))?.valor;
    // Un año escrito manda: si la lectura no lo conserva, no se usa.
    const anio = valor.match(/\b(19|20)\d{2}\b/)?.[0];
    if (leida && (!anio || leida.startsWith(anio))) return leida;
  }
  return null;
}

export function limpiarCorreo(texto = '', hoy = null) {
  const lineas = String(texto).replace(/\r\n?/g, '\n').split('\n');
  const asunto = lineas.map((l) => l.match(/^\s*(?:asunto|subject)\s*:\s*(.+)$/i)?.[1]).find(Boolean)?.replace(/^(?:\s*(?:re|rv|fw|fwd)\s*:\s*)+/i, '').trim() ?? null;
  const cuerpo = [];
  const cabeceras = [];
  // Las cabeceras van arriba: ya en el mensaje, "Fecha: 15 de enero" es parte de él.
  let arriba = true;
  for (const [i, linea] of lineas.entries()) {
    const conTexto = cuerpo.some((l) => l.trim());
    if (CITA_INICIO.test(linea) || (conTexto && FIRMA.test(linea))) break;
    // El correo anterior, como lo pega Outlook bajo la respuesta.
    if (conTexto && /^\s*(?:de|from)\s*:/i.test(linea) && lineas.slice(i + 1, i + 4).some((l) => CABECERA_FECHA.test(l))) break;
    if (CABECERA.test(linea) && arriba) { cabeceras.push(linea); continue; }
    if (!linea.trim() && i > 0 && !CABECERA.test(lineas.slice(i).find((l) => l.trim()) ?? '')) arriba = false;
    // "Saludos, equipo:" al empezar es un saludo, no la firma.
    if (!conTexto && FIRMA.test(linea) && linea.trim().length <= 40) continue;
    if (/^\s*(?:hola|estimad[oa]s?|buen(?:os|as) (?:d[ií]as|tardes|noches))\b.{0,40},?\s*$/i.test(linea)) continue;
    cuerpo.push(linea);
  }
  const enviado = hoy ? fechaDeCabecera(cabeceras, hoy) : null;
  return { asunto, cuerpo: cuerpo.join('\n').trim(), ...(enviado ? { enviado } : {}) };
}

// Un correo como nota de Escribir: su texto, el proyecto que dice el asunto y
// el día en que se envió, si es de los últimos dos meses.
export function correoComoNota(texto, { proyectos = [], hoy }) {
  const { asunto, cuerpo, enviado } = limpiarCorreo(texto, hoy);
  return {
    texto: cuerpo || String(texto).trim(),
    proyectoId: (asunto && proyectoParecido(asunto, proyectos)?.id) || null,
    fecha: enviado && enviado <= hoy && enviado >= addDays(hoy, -62) ? enviado : hoy,
  };
}

// ── Señales propias ───────────────────────────────────────────────────────
const CONFORMIDAD = /\b(?:dio (?:su |la )?conformidad|da (?:su |la )?conformidad|conformidad (?:del|de la) cliente|(?:esta|estamos|quedo|quedamos|qued[oó]) conformes?|aprob[oó]|aprobaron|dio (?:el|su) (?:visto bueno|ok)|dieron (?:el|su) (?:visto bueno|ok))\b/;
// "El cliente aún no aprobó el informe" dice lo contrario. Recibe el texto sin
// tildes ni mayúsculas.
const SIN_CONFORMIDAD = /\b(?:no|nadie|ni|sin que|falta que|si)\s+(?:(?:nos|lo|la|los|las|se|ha|han|el|cliente)\s+)*$/;
export function esConformidad(texto) {
  const hallada = CONFORMIDAD.exec(texto);
  return Boolean(hallada) && !SIN_CONFORMIDAD.test(texto.slice(0, hallada.index));
}
export const RENEGOCIA = /\b(?:termina|terminara|cierra|cerrara|se mueve|se movera|se pasa|pasa al|pasa para|se reprograma|reprogramad[oa]|se posterga|postergad[oa]|se extiende|extendemos|nueva fecha|nuevo plazo|se amplia|ampliamos|plazo hasta|se adelanta|adelantamos|queda para|quedo para)\b/;
const ESPERA_LIBRE = /(?<![\p{L}])\b(?:esperar|esperamos|esperando|a la espera de|estamos esperando|falta que nos (?:env[ií]en|manden|pasen))\s+(?:la |el |los |las |una |un )?(.+?)(?:\s+(?:de|del|de la)\s+([^,.;]+?))?(?:\s+hasta\b.*)?$/iu;

// Avance de campo por cuotas: «Lima Sur: 320 de 400 encuestas», «NSE C 85 %»,
// «cuota de mujeres cubierta». Se informa como señal (no cambia el plan).
const UNIDADES_CAMPO = '(?:encuestas?|entrevistas?|casos|cuestionarios|efectivas?|completad[oa]s|aplicad[oa]s|hogares|grupos? focales|focus|sesiones)';
const CUOTA_N_DE_M = new RegExp(`(\\d[\\d.,]*)\\s*(?:de|/)\\s*(\\d[\\d.,]*)\\s*${UNIDADES_CAMPO}?`, 'i');
const CUOTA_PORCENTAJE = /(\d{1,3}(?:[.,]\d+)?)\s*%/;
const PALABRAS_CAMPO = new RegExp(`${UNIDADES_CAMPO}|\\bcuotas?\\b|\\bcampo\\b|\\bmuestra\\b|\\bavance\\b`, 'i');
const CUOTA_CUBIERTA = /\bcuotas?\b[^.;]*\b(?:cubierta|completa|cerrada|lograda|cumplida)s?\b|\b(?:cubrimos|completamos|cerramos) (?:la |las )?cuotas?\b/i;
const numero = (t) => Number(String(t).replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'));

export function avanceDeCampo(texto = '') {
  const t = String(texto);
  if (!PALABRAS_CAMPO.test(t)) return null;
  const segmento = t.match(/^\s*(?:[-*]\s+)?([^:]{2,60}):/)?.[1]?.trim()
    ?? t.match(/\b[Ee]n (\p{Lu}[\p{L}\d ]{1,40}?)(?=[,:;.]|\s+(?:van|vamos|llevamos|hay|se)\b|$)/u)?.[1]?.trim()
    ?? t.match(/^\s*(?:[-*]\s+)?(\p{Lu}[\p{L}\d ]{0,30}?)\s+(?:vamos|llevamos|van|va|est[aá]|tiene|tenemos)\b/u)?.[1]?.trim()
    ?? t.match(/\bcuotas? de ([\p{L} ]{2,40}?)\s+(?:cubierta|completa|cerrada|lograda|cumplida)/iu)?.[1]?.trim() ?? null;
  const nDeM = t.match(CUOTA_N_DE_M);
  if (nDeM) {
    const hechas = numero(nDeM[1]);
    const meta = numero(nDeM[2]);
    if (meta > 0 && hechas <= meta * 1.5) return { segmento, hechas, meta, porcentaje: Math.round((hechas * 100) / meta) };
  }
  const pct = t.match(CUOTA_PORCENTAJE);
  if (pct) return { segmento, porcentaje: Math.round(numero(pct[1])) };
  if (CUOTA_CUBIERTA.test(t)) return { segmento, porcentaje: 100, cubierta: true };
  return null;
}

// Rondas y cierre de campo: «terminó la ronda 2», «arrancó la ronda 3»,
// «cerramos el campo».
// Solo verbos en pasado o presente perfecto: «termina el 21 de agosto» es
// una fecha del plan (o una renegociación), no un cierre.
const CIERRE_HECHO = '(?:termin(?:[oó]|amos|aron|ad[oa])|cerr(?:[oó]|amos|aron|ad[oa])|conclu(?:y[oó]|imos|yeron|id[oa])|finaliz(?:[oó]|amos|aron|ad[oa])|complet(?:[oó]|amos|aron|ad[oa]))(?![\\p{L}])';
const ARRANQUE_HECHO = '(?:arranc(?:[oó]|amos|aron|ad[oa])|inici(?:[oó]|amos|aron|ad[oa])|empez(?:[oó]|amos|aron|ad[oa])|comenz(?:[oó]|amos|aron|ad[oa])|abri(?:[oó]|mos|eron)|abiert[oa])(?![\\p{L}])';
const VERBO_RONDA = `(${CIERRE_HECHO}|${ARRANQUE_HECHO})`;
const RONDA = new RegExp(`\\b${VERBO_RONDA}\\s+(?:la |el )?(?:ronda|ola|medici[oó]n|oleada)\\s*(?:n[°º.]?\\s*)?(\\d{1,2})\\b|\\b(?:ronda|ola|oleada)\\s*(\\d{1,2})\\s+(?:ya\\s+)?(?:se\\s+)?(?:(?:ha|han|hemos)\\s+)?${VERBO_RONDA}`, 'iu');
const CAMPO_CERRADO = new RegExp(`\\b(?:(?:ya\\s+)?(?:se\\s+)?(?:(?:ha|han|hemos)\\s+)?${CIERRE_HECHO}\\s+(?:el\\s+)?(?:trabajo de\\s+)?campo|(?:el\\s+)?(?:trabajo de\\s+)?campo\\s+(?:ya\\s+)?(?:se\\s+)?(?:(?:ha|han)\\s+)?(?:qued[oó]\\s+)?${CIERRE_HECHO})`, 'iu');
const esCierre = (verbo) => /^(?:termin|cerr|conclu|finaliz|complet)/i.test(verbo);

function macroDeRonda(datos, proyectoId, n) {
  return (datos.macros ?? []).find((m) => m.proyectoId === proyectoId && m.estado !== 'hecha'
    && (m.ronda?.numero === n || new RegExp(`\\b(?:ronda|ola|oleada)\\s*${n}\\b`, 'i').test(m.nombre)));
}
function macroDeCampo(datos, proyectoId, fecha) {
  const abiertas = (datos.macros ?? []).filter((m) => m.proyectoId === proyectoId && m.estado !== 'hecha'
    && /\bcampo\b/i.test(m.nombre) && !/supervis|informe|reporte/i.test(m.nombre));
  return abiertas.find((m) => m.inicio <= fecha && fecha <= m.fin) ?? (abiertas.length === 1 ? abiertas[0] : null);
}

const referencias = (linea) => fragmentosInline(linea).filter((f) => f.tipo === 'referencia');
const plano = (linea) => fragmentosInline(String(linea).replace(/^\s*(?:[-*]\s+(?:\[[ xX]\]\s+)?|\*\*[^*]+:\*\*\s*)/, ''))
  .map((f) => f.texto).join('').replace(/\s+/g, ' ').trim();

const palabras = (t) => normalizar(t).split(/[^a-z0-9ñ]+/).filter((p) => p.length > 3);
function entregableNombrado(datos, proyectoId, texto) {
  const dichas = new Set(palabras(texto));
  let mejor = null;
  for (const e of lista(datos.proyectos.find((p) => p.id === proyectoId)?.entregables)) {
    const propias = palabras(e.nombre);
    const comunes = propias.filter((p) => dichas.has(p)).length;
    if (comunes >= Math.min(2, propias.length) && (!mejor || comunes > mejor.comunes)) mejor = { e, comunes };
  }
  return mejor?.e ?? null;
}

const capitalizar = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// ── Reglas: texto → propuestas ────────────────────────────────────────────
function propuestasPorReglas(datos, { texto, tipo, proyectoId, fecha, origenTitulo }, ctx) {
  const operativos = lista(datos.proyectos).filter(proyectoOperativo);
  const proyectoIds = proyectoId ? [proyectoId] : operativos.map((p) => p.id);
  const candidatas = lineasCandidatas(texto, datos, { proyectoIds, fechaReunion: fecha, reporte: tipo !== 'reunion' })
    .filter((c) => c.proyectoId);
  const sinProyecto = lineasCandidatas(texto, datos, { proyectoIds, fechaReunion: fecha, reporte: tipo !== 'reunion' })
    .filter((c) => !c.proyectoId).map((c) => c.original);

  const propuestas = [];
  const senales = [];
  const filasDelTexto = String(texto).split('\n');
  const porLinea = new Map(); // `${proyectoId}:${indiceEnNota}` → candidata
  const lineasDe = new Map();
  const motivo = `${origenTitulo} del ${fmtCorto(fecha)}`.slice(0, 180);

  for (const c of candidatas) {
    let linea = c.linea;
    const n = normalizar(c.original);
    // Conformidad del cliente: es una decisión, no un pendiente.
    if (esConformidad(n)) {
      const e = entregableNombrado(datos, c.proyectoId, c.original)
        ?? lista(c.entregables).map((id) => datos.proyectos.find((p) => p.id === c.proyectoId)?.entregables?.find((x) => x.id === id)).find(Boolean);
      linea = `**Decisión:** ${capitalizar(plano(linea))}${e ? ` ${referenciaComoTexto('entregable', e.id, e.nombre)}` : ''}`;
      senales.push({ tipo: 'conformidad', proyectoId: c.proyectoId, texto: c.original, entregableId: e?.id ?? null });
      const conformidad = propuestaDeConformidad(e, c.proyectoId, fecha, `${origenTitulo} del ${fmtCorto(fecha)}`);
      if (conformidad) propuestas.push({ ...conformidad, linea: c.original });
    }
    // Avance de campo por cuotas: señal para mostrar, sin tocar el plan.
    // La línea tal como se escribió: las reglas quitan «Lima Sur:» como tema.
    const cruda = filasDelTexto.find((f) => f.includes(c.original)) ?? c.original;
    const avance = avanceDeCampo(cruda);
    if (avance) senales.push({ tipo: 'avance_campo', proyectoId: c.proyectoId, texto: cruda.replace(/^\s*[-*]\s+/, '').trim(), ...avance });
    // Rondas: arranca → en curso; termina → hecha.
    const ronda = c.original.match(RONDA);
    if (ronda) {
      const n = Number(ronda[2] ?? ronda[3]);
      const verbo = ronda[1] ?? ronda[4];
      const macro = macroDeRonda(datos, c.proyectoId, n);
      if (macro && esCierre(verbo)) {
        propuestas.push({ op: 'actividad.marcar_hecha', args: { tipo: 'macro', id: macro.id }, linea: c.original, proyectoId: c.proyectoId, confianza: 'media', razon: `La ronda ${n} terminó` });
      } else if (macro && macro.estado === 'pendiente') {
        propuestas.push({ op: 'actividad.cambiar_estado', args: { tipo: 'macro', id: macro.id, estado: 'en_curso' }, linea: c.original, proyectoId: c.proyectoId, confianza: 'alta', razon: `Arrancó la ronda ${n}` });
      }
      if (!macro) senales.push({ tipo: 'ronda', proyectoId: c.proyectoId, texto: c.original, numero: n, cierre: esCierre(verbo) });
    }
    if (CAMPO_CERRADO.test(c.original)) {
      const campo = macroDeCampo(datos, c.proyectoId, fecha);
      if (campo) propuestas.push({ op: 'actividad.marcar_hecha', args: { tipo: 'macro', id: campo.id }, linea: c.original, proyectoId: c.proyectoId, confianza: 'media', razon: `Se cerró el campo: "${campo.nombre}"` });
    }
    const refs = referencias(linea);
    const actividades = refs.filter((r) => r.clase === 'macro' || r.clase === 'micro');
    const fechas = refs.filter((r) => r.clase === 'fecha').map((r) => r.valor);
    // Fecha renegociada de una actividad citada.
    if (actividades.length === 1 && fechas.length >= 1 && RENEGOCIA.test(n)) {
      const { clase, valor } = actividades[0];
      const act = (datos[clase === 'macro' ? 'macros' : 'micros'] ?? []).find((a) => a.id === valor);
      const nueva = fechas.at(-1);
      if (act && act.estado !== 'hecha') {
        const args = clase === 'micro'
          ? (act.fecha !== nueva ? { tipo: 'micro', id: act.id, fecha: nueva } : null)
          : (act.fin !== nueva ? { tipo: 'macro', id: act.id, ...(nueva < act.inicio ? { inicio: nueva } : {}), fin: nueva } : null);
        if (args) {
          propuestas.push({
            op: 'actividad.mover', args: { ...args, motivo: `Acordado en ${motivo}` },
            linea: c.original, proyectoId: c.proyectoId, confianza: 'alta',
            razon: `Nueva fecha para "${act.nombre}": ${fmtCorto(nueva)}`, marcaMover: `${clase}:${act.id}`,
          });
        }
      }
    }
    // Espera sin actividad citada → insumo por recibir.
    const espera = !actividades.length && plano(c.linea).replace(/[.;]+$/, '').match(ESPERA_LIBRE);
    if (espera && c.tipo !== 'insumo') {
      const que = capitalizar(espera[1].replace(/\s+(?:del?|de la)\s+cliente$/i, '').trim()).slice(0, 200);
      const de = espera[2] ? capitalizar(espera[2].trim()) : (/cliente/.test(n) ? 'Cliente' : '');
      propuestas.push({
        op: 'insumo.registrar', args: { proyectoId: c.proyectoId, nombre: que, ...(de ? { de } : {}), ...(fechas[0] ? { esperadoPara: fechas[0] } : {}) },
        linea: c.original, proyectoId: c.proyectoId, confianza: 'media',
        razon: 'Se espera algo de fuera del equipo', sinPlan: true,
      });
    }
    if (c.tipo === 'insumo') {
      propuestas.push({
        op: 'insumo.registrar', args: { proyectoId: c.proyectoId, nombre: capitalizar(plano(linea)).slice(0, 200), ...(fechas[0] ? { esperadoPara: fechas[0] } : {}) },
        linea: c.original, proyectoId: c.proyectoId, confianza: c.confianza, razon: 'Insumo por recibir', sinPlan: true,
      });
    }
    if (!lineasDe.has(c.proyectoId)) lineasDe.set(c.proyectoId, []);
    // Lo que ya se tradujo en una señal o propuesta propia no se vuelve micro.
    const propia = Boolean(espera && c.tipo !== 'insumo') || c.tipo === 'insumo' || Boolean(ronda) || CAMPO_CERRADO.test(c.original) || Boolean(avance);
    lineasDe.get(c.proyectoId).push({ linea, c, sinPlan: propia });
  }

  // La nota de cada proyecto, como la arma la app.
  const titulo = tipo === 'reporte' ? '' : origenTitulo;
  const notas = [...lineasDe.entries()].map(([pid, items]) => ({ proyectoId: pid, texto: notaDeReunionParticular(titulo, items.map((i) => i.linea)) }))
    .filter((n) => n.texto);
  const pedidoNota = tipo === 'reporte'
    ? notas.map((n) => ({ op: 'nota.registrar', args: { proyectoId: n.proyectoId, texto: n.texto, tipo: 'reporte', fecha } }))
    : (notas.length ? [{ op: 'reunion.registrar', args: { fecha, titulo: origenTitulo, notas, ...(tipo === 'correo' ? { fuente: texto.slice(0, 60000) } : {}) } }] : []);

  // Lo acordado que va al plan (las reglas de «Revisar lo acordado»).
  const sinPlan = new Set([...lineasDe.values()].flat().filter((i) => i.sinPlan).map((i) => normalizar(i.linea)));
  const moverYa = new Set(propuestas.filter((p) => p.marcaMover).map((p) => p.marcaMover));
  const notasConFecha = notas.map((n) => ({ ...n, fecha }));
  for (const p of propuestasDeLaReunion(datos, notasConFecha, ctx.hoy, fecha)) {
    const textoLinea = p.textoLinea ?? '';
    if (sinPlan.has(normalizar(textoLinea))) continue;
    const base = { linea: plano(textoLinea), proyectoId: p.proyectoId, origenLinea: p.linea };
    if (p.tipo === 'hecha') {
      propuestas.push({ ...base, op: 'actividad.marcar_hecha', args: { tipo: p.kind, id: p.actividadId, ...(p.responsableIds?.length ? { responsableIds: p.responsableIds } : {}) }, confianza: 'media', razon: 'La nota lo da por terminado' });
    } else if (p.tipo === 'mover') {
      if (moverYa.has(`${p.kind}:${p.actividadId}`)) continue;
      const args = p.kind === 'micro' ? { tipo: 'micro', id: p.actividadId, fecha: p.inicio } : { tipo: 'macro', id: p.actividadId, inicio: p.inicio, fin: p.fin };
      propuestas.push({ ...base, op: 'actividad.mover', args: { ...args, motivo: `Acordado en ${motivo}` }, confianza: 'alta', razon: 'Nueva fecha acordada' });
    } else {
      const responsableIds = p.responsableId ? [p.responsableId] : [];
      const crear = p.tipo === 'micro'
        ? { op: 'micro.crear', args: { macroId: p.macroId, nombre: p.nombre, fecha: p.fin, ...(responsableIds.length ? { responsableIds } : {}) } }
        : { op: 'macro.crear', args: { proyectoId: p.proyectoId, nombre: p.nombre, inicio: p.inicio, fin: p.fin, ...(p.etapaId ? { etapaId: p.etapaId } : {}), ...(responsableIds.length ? { responsableIds } : {}) } };
      propuestas.push({
        ...base, ...crear, confianza: p.sinFecha ? 'media' : 'alta',
        razon: p.sinFecha ? 'Acuerdo sin fecha dicha: se propone una' : 'Acuerdo con responsable o fecha',
        acompana: [
          // Lo acordado casi siempre deja un producto para revisar (dueño, 1 oct).
          { op: 'entregable.crear', args: { proyectoId: p.proyectoId, nombre: p.nombre, [p.tipo === 'micro' ? 'microId' : 'macroId']: '$propia', ...(responsableIds.length ? { responsableIds } : {}) } },
          ...(p.espera ? [{ op: 'espera.registrar', args: { tipo: p.tipo === 'micro' ? 'micro' : 'macro', id: '$propia', de: p.espera.de || 'Sin indicar', que: p.espera.que || p.nombre, ...(p.espera.hasta ? { hasta: p.espera.hasta } : {}) } }] : []),
        ],
      });
    }
  }
  // «El 22 de diciembre es martes, no lunes»: se dice junto a la nota, que es
  // donde queda escrita la fecha leída.
  const avisosFecha = [...new Set(candidatas.flatMap((c) => c.motivos ?? []).filter((m) => /revisa la fecha$/.test(m)))];
  return { pedidoNota, propuestas, senales, sinProyecto, avisosFecha };
}

// Arma la lista final: la nota primero; luego cada propuesta con su vista
// previa (sobre el estado que deja lo anterior). Lo que no pasa la validación
// queda en «descartadas» con el motivo, sin bloquear lo demás.
export function armar(datos, { pedidoNota, propuestas, senales = [], sinProyecto = [], avisosFecha = [] }, ctx) {
  const salida = [];
  const descartadas = [];
  let estado = datos;
  let indice = 0;
  const notasCreadas = new Map(); // proyectoId → entradaId (en la simulación)
  for (const pedido of pedidoNota) {
    const r = aplicar(estado, pedido, ctx);
    if (!r.ok) { descartadas.push({ ...pedido, errores: r.errores }); continue; }
    r.creados.filter((c) => c.coleccion === 'bitacora').forEach((c) => notasCreadas.set(c.proyectoId, { id: c.id, indice }));
    salida.push({ id: `p${indice}`, op: pedido.op, args: pedido.args, resumen: r.resumen, lineas: r.lineas, confianza: avisosFecha.length ? 'media' : 'alta', razon: avisosFecha.length ? avisosFecha.join(', ') : 'Registrar lo escrito como nota', marcada: true });
    estado = r.datos;
    indice += 1;
  }
  for (const p of propuestas) {
    const nota = notasCreadas.get(p.proyectoId);
    const conOrigen = nota && p.origenLinea != null && ['macro.crear', 'micro.crear'].includes(p.op)
      ? { ...p.args, origen: { entradaId: { $creado: nota.indice, coleccion: 'bitacora', proyectoId: p.proyectoId }, linea: p.origenLinea } }
      : p.args;
    const simulado = { ...p.args, ...(conOrigen.origen ? { origen: { entradaId: nota.id, linea: p.origenLinea } } : {}) };
    const r = aplicar(estado, { op: p.op, args: simulado }, ctx);
    if (!r.ok) { descartadas.push({ op: p.op, args: p.args, linea: p.linea, errores: r.errores }); continue; }
    const propia = r.id;
    const propiaIndice = indice;
    salida.push({ id: `p${indice}`, op: p.op, args: conOrigen, resumen: r.resumen, lineas: r.lineas, linea: p.linea, proyectoId: p.proyectoId, confianza: p.confianza, razon: p.razon, marcada: p.confianza === 'alta' });
    estado = r.datos;
    indice += 1;
    for (const extra of p.acompana ?? []) {
      const conPropia = (args) => Object.fromEntries(Object.entries(args).map(([k, v]) => [k, v === '$propia' ? propia : v]));
      const re = aplicar(estado, { op: extra.op, args: conPropia(extra.args) }, ctx);
      if (!re.ok) continue;
      const refArgs = Object.fromEntries(Object.entries(extra.args).map(([k, v]) => [k, v === '$propia' ? { $creado: propiaIndice } : v]));
      salida.push({ id: `p${indice}`, op: extra.op, args: refArgs, resumen: re.resumen, lineas: re.lineas, linea: p.linea, proyectoId: p.proyectoId, confianza: p.confianza, razon: `Acompaña a p${propiaIndice}`, depende: `p${propiaIndice}`, marcada: p.confianza === 'alta' });
      estado = re.datos;
      indice += 1;
    }
  }
  return { propuestas: salida, descartadas, senales, sinProyecto };
}

// Las operaciones marcadas, listas para aplicarLote / POST /lote. Si se
// desmarca una de la que dependen otras, también se quitan; las referencias
// { $creado } se renumeran.
export function operacionesMarcadas(propuestas, ids = null) {
  const elegidas = new Set(ids ?? propuestas.filter((p) => p.marcada).map((p) => p.id));
  const usadas = propuestas.filter((p) => elegidas.has(p.id) && (!p.depende || elegidas.has(p.depende)));
  const nuevoIndice = new Map(usadas.map((p, i) => [Number(p.id.slice(1)), i]));
  const renumerar = (v) => {
    if (Array.isArray(v)) return v.map(renumerar);
    if (!v || typeof v !== 'object') return v;
    if (Number.isInteger(v.$creado)) return nuevoIndice.has(v.$creado) ? { ...v, $creado: nuevoIndice.get(v.$creado) } : undefined;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, renumerar(x)]).filter(([, x]) => x !== undefined));
  };
  return usadas.map((p) => {
    const args = renumerar(p.args);
    // Si la nota de origen no se aplica, el acuerdo va al plan sin origen.
    if (args.origen && args.origen.entradaId === undefined) delete args.origen;
    return { op: p.op, args };
  });
}

// entrada: { texto, tipo: 'reunion'|'reporte'|'correo', proyectoId?, fecha?, titulo? }
export function anotar(datos, entrada = {}, ctxEntrada = {}) {
  const ctx = contextoCompleto({ canal: 'anotador', ...ctxEntrada });
  const tipo = ['reunion', 'reporte', 'correo'].includes(entrada.tipo) ? entrada.tipo : 'reunion';
  const fechaDada = /^\d{4}-\d{2}-\d{2}$/.test(entrada.fecha ?? '') ? entrada.fecha : null;
  let fecha = fechaDada ?? ctx.hoy;
  let texto = String(entrada.texto ?? '').slice(0, 60000);
  let proyectoId = entrada.proyectoId ?? null;
  let titulo = String(entrada.titulo ?? '').trim();
  if (tipo === 'correo') {
    const { asunto, cuerpo, enviado } = limpiarCorreo(texto, ctx.hoy);
    texto = cuerpo;
    // Un correo de los últimos dos meses se lee desde el día en que se envió.
    if (!fechaDada && enviado && enviado <= ctx.hoy && enviado >= addDays(ctx.hoy, -62)) fecha = enviado;
    if (!proyectoId && asunto) proyectoId = proyectoParecido(asunto, lista(datos.proyectos).filter(proyectoOperativo))?.id ?? null;
    titulo = titulo || (asunto ? `Correo: ${asunto}`.slice(0, 160) : 'Correo');
  }
  if (!texto.trim()) return { propuestas: [], descartadas: [], senales: [], sinProyecto: [] };
  const origenTitulo = titulo || (tipo === 'reporte' ? 'el reporte del día' : 'Reunión');
  const reglas = propuestasPorReglas(datos, { texto, tipo, proyectoId, fecha, origenTitulo }, ctx);
  return { tipo, fecha, ...(fecha !== (fechaDada ?? ctx.hoy) ? { desdeEnvio: true } : {}), ...armar(datos, reglas, ctx) };
}

// Con proveedor de IA (opcional). proveedor({ texto, tipo, fecha, catalogo,
// contexto }) → Promise<{ operaciones: [{ op, args, razon?, confianza? }] }>.
// Si falla o no hay proveedor, quedan las reglas. Las operaciones de la IA
// se agregan solo si son públicas y pasan la validación.
export async function anotarConProveedor(datos, entrada = {}, { proveedor = null, ctx = {} } = {}) {
  const base = anotar(datos, entrada, ctx);
  if (typeof proveedor !== 'function') return { ...base, proveedor: null };
  let respuesta;
  try {
    respuesta = await proveedor({
      texto: entrada.texto, tipo: base.tipo, fecha: base.fecha,
      catalogo: listarOperaciones(),
      contexto: {
        proyectos: lista(datos.proyectos).filter(proyectoOperativo).map((p) => ({ id: p.id, nombre: p.nombre, codigo: p.codigo })),
        equipo: lista(datos.responsables).filter((r) => r.estado !== 'retirado').map((r) => ({ id: r.id, nombre: r.nombre })),
        propuestasDeReglas: base.propuestas.map(({ op, args }) => ({ op, args })),
      },
    });
  } catch {
    return { ...base, proveedor: { ok: false } };
  }
  const extra = lista(respuesta?.operaciones).filter((o) => esPublica(CATALOGO[o?.op]));
  const ctxCompleto = contextoCompleto({ canal: 'anotador', ...ctx });
  const previas = operacionesMarcadas(base.propuestas, base.propuestas.map((p) => p.id));
  const agregadas = [];
  for (const o of extra) {
    const r = previsualizarLote(datos, [...previas, ...agregadas.map(({ op, args }) => ({ op, args })), { op: o.op, args: o.args }], ctxCompleto);
    if (!r.ok) { base.descartadas.push({ op: o.op, args: o.args, errores: r.errores, deIA: true }); continue; }
    agregadas.push({ op: o.op, args: o.args, resumen: r.resultados.at(-1).resumen, razon: o.razon ?? 'Propuesta de la IA', confianza: o.confianza === 'alta' ? 'alta' : 'media' });
  }
  const desde = base.propuestas.length;
  return {
    ...base,
    propuestas: [...base.propuestas, ...agregadas.map((a, i) => ({ id: `p${desde + i}`, ...a, deIA: true, marcada: false }))],
    proveedor: { ok: true },
  };
}
