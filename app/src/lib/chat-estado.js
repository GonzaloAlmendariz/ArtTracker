// Chat que entiende el trabajo (tanda 9c): «/estado» pregunta cómo va un
// proyecto a quienes lo tienen a cargo. Responden con un botón (las mismas
// opciones del reporte del día) y una nota opcional; la respuesta queda en la
// bitácora del proyecto con su nombre y hora, y en el chat como mensaje que
// apunta a la pregunta: @[En avance](estado:<preguntaId>/avance).
// Lo usan el servidor y la app. Sin React.
import { partesDeMensaje, piezaComoTexto } from './chat-piezas.js';
import { AVANCE_LABEL } from './reporte-equipo.js';

export const COMANDO_ESTADO = /^\s*\/estado\b\s*/i;
export const MAX_NOTA_ESTADO = 500;
const lista = (v) => (Array.isArray(v) ? v : []);

export const OPCIONES_ESTADO = Object.freeze(['avance', 'trabada', 'nada'].map((id) => ({ id, etiqueta: AVANCE_LABEL[id] })));
export const etiquetaDeEstado = (id) => OPCIONES_ESTADO.find((o) => o.id === id)?.etiqueta ?? null;

export const esEstado = (texto) => COMANDO_ESTADO.test(String(texto ?? ''));

// De qué proyecto se pregunta: el «#proyecto» (o el de un #entregable) del
// mensaje, o el del canal.
export function proyectoDePregunta(texto, { canal = null } = {}) {
  const partes = partesDeMensaje(String(texto ?? '').replace(COMANDO_ESTADO, ''));
  const proyecto = partes.find((p) => p.tipo === 'pieza' && p.clase === 'proyecto')?.valor;
  const entregable = partes.find((p) => p.tipo === 'pieza' && p.clase === 'entregable')?.valor?.split('/')[0];
  return proyecto ?? entregable ?? (typeof canal === 'string' && canal.startsWith('p:') ? canal.slice(2) : null);
}

// La pregunta tal como se escribió, sin el comando ni el proyecto que solo dice
// de cuál se habla. Con una entrega sola, se pregunta por ella. Sin nada
// escrito, null.
export function preguntaEscrita(texto) {
  const partes = partesDeMensaje(String(texto ?? '').replace(COMANDO_ESTADO, ''))
    .filter((p) => p.tipo !== 'texto' || p.texto.trim());
  const esProyecto = (p) => p?.tipo === 'pieza' && p.clase === 'proyecto';
  if (esProyecto(partes[0])) partes.shift();
  if (esProyecto(partes.at(-1))) partes.pop();
  const [sola] = partes;
  if (partes.length === 1 && sola.tipo === 'pieza' && sola.clase === 'entregable') return `¿Cómo va ${sola.texto}?`;
  const escrita = partes.map((p) => p.texto ?? p.url ?? '').join('').replace(/\s+/g, ' ').replace(/^[\s,:.]+|[\s,:]+$/g, '');
  return /[\p{L}\p{N}]/u.test(escrita) ? escrita.replace(/\p{L}/u, (l) => l.toUpperCase()) : null;
}

// Quién puede responder: quienes tienen a cargo el proyecto; coordinación
// también, por si responde en su nombre.
export const aCargoDe = (proyecto) => lista(proyecto?.responsableIds).filter((id) => typeof id === 'string');
export const puedeResponder = (proyecto, { personaId = null, coordinacion = false } = {}) =>
  coordinacion || (Boolean(personaId) && aCargoDe(proyecto).includes(personaId));

// Validación de una respuesta: { opcion, nota } limpios o { error }.
export function respuestaValida({ opcion, nota } = {}) {
  if (!etiquetaDeEstado(opcion)) return { error: 'Elige cómo va: en avance, en espera o sin avance.' };
  const limpia = typeof nota === 'string' ? nota.replace(/\s+/g, ' ').trim() : '';
  if (limpia.length > MAX_NOTA_ESTADO) return { error: `La nota admite hasta ${MAX_NOTA_ESTADO} caracteres.` };
  return { opcion, nota: limpia };
}

// Lo que queda en la bitácora del proyecto. Empieza con «**Estado:**», que es lo
// que lee el «Último estado» del proyecto; el origen va al final.
export const notaDeBitacora = ({ opcion, nota }) =>
  `**Estado:** ${etiquetaDeEstado(opcion)}.${nota ? ` ${nota}` : ''} (respondido en el chat)`;

// Piezas que solo escribe el servidor tras validar (pendiente, propuesta,
// respuesta de estado): un mensaje común no puede traerlas.
const PIEZA_RESERVADA = /@\[[^\]]*\]\((?:estado|tarea|propuesta):[^)]*\)/;
export const traePiezaReservada = (texto) => typeof texto === 'string' && PIEZA_RESERVADA.test(texto);

// El mensaje de respuesta en el chat.
export const textoDeRespuesta = ({ opcion, nota, preguntaId }) =>
  `${piezaComoTexto('estado', `${preguntaId}/${opcion}`, etiquetaDeEstado(opcion))}${nota ? ` ${nota}` : ''}`;

// Las respuestas de una conversación, por pregunta: Map(preguntaId → [{ mensaje, opcion }]).
export function respuestasPorPregunta(mensajes) {
  const mapa = new Map();
  for (const m of lista(mensajes)) {
    if (m?.borradoEn) continue;
    const pieza = partesDeMensaje(m?.texto).find((p) => p.tipo === 'pieza' && p.clase === 'estado');
    if (!pieza) continue;
    const [preguntaId, opcion] = pieza.valor.split('/');
    if (!preguntaId || !etiquetaDeEstado(opcion)) continue;
    if (!mapa.has(preguntaId)) mapa.set(preguntaId, []);
    mapa.get(preguntaId).push({ mensaje: m, opcion });
  }
  return mapa;
}
