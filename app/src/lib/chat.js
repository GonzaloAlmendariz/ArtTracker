// Chat del equipo (versión 2): lógica pura de la pantalla (servicios/web/src/chat.js
// es el servidor). Sin React.

import { textoLegible } from './chat-piezas.js';
import { sinMiNombre, textoDeFaltan } from './chat-para-mi.js';
import { nuevaClaveDeEnvio } from './chat-cola.js';

export const MAX_TEXTO_CHAT = 4000;

const lista = (v) => (Array.isArray(v) ? v : []);

// Envío optimista (18 dic, «cuando se envía un mensaje no hay una transición
// elegante»): el mensaje propio aparece al instante como provisional y, al
// llegar el del servidor, ocupa su lugar sin volver a entrar. Los dos llevan la
// misma clave de envío (lib/chat-cola.js).
export function mensajeProvisional({ id = nuevaClaveDeEnvio(), canal, texto, yo = null, marca = null, respondeA = null, ahora = new Date() }) {
  return {
    id,
    provisional: true,
    canal,
    en: ahora.toISOString(),
    ...(yo?.personaId ? { autorId: yo.personaId } : {}),
    ...(yo?.nombre ? { autorNombre: yo.nombre } : {}),
    texto,
    ...(marca ? { marca } : {}),
    ...(marca === 'urgente' ? { urgente: true } : {}),
    ...(respondeA ? { respondeA } : {}),
  };
}

// La clave estable con que se dibuja un mensaje (y con que se decide si es nuevo).
export const claveDeMensaje = (m) => m?.envio ?? m?.id;

// Los del servidor más los que faltan enviar, sin repetir el que ya llegó.
export function conPendientes(mensajes, pendientes) {
  const llegados = new Set(lista(mensajes).map((m) => m.envio).filter(Boolean));
  return mezclarMensajes(mensajes, lista(pendientes).filter((m) => !llegados.has(m.id)));
}

// Une mensajes por id (el más nuevo gana: un borrado reemplaza al original)
// y los ordena por fecha.
export function mezclarMensajes(actuales, nuevos) {
  const porId = new Map(lista(actuales).map((m) => [m.id, m]));
  for (const m of lista(nuevos)) if (m?.id) porId.set(m.id, m);
  return [...porId.values()].sort((a, b) => a.en.localeCompare(b.en) || a.id.localeCompare(b.id));
}

// Los canales en tres grupos: General, Proyectos y Directos (sin grupos vacíos).
export function agruparCanales(canales) {
  const grupos = [
    { id: 'general', titulo: 'Equipo', canales: lista(canales).filter((c) => c.tipo === 'general') },
    { id: 'proyecto', titulo: 'Proyectos', canales: lista(canales).filter((c) => c.tipo === 'proyecto') },
    { id: 'directo', titulo: 'Mensajes directos', canales: lista(canales).filter((c) => c.tipo === 'directo') },
  ];
  return grupos.filter((g) => g.canales.length);
}

// Quién escribió: la persona por su id, «Tú» si es la sesión, o el nombre guardado.
export function nombreDeAutor(mensaje, { yo = null, personas = [] } = {}) {
  if (mensaje?.autorId) {
    if (yo?.personaId === mensaje.autorId) return yo.nombre ?? 'Tú';
    return lista(personas).find((p) => p.id === mensaje.autorId)?.nombre ?? 'Alguien del equipo';
  }
  return mensaje?.autorNombre ?? 'Coordinación';
}

// Iniciales para el círculo de cada persona o canal («Diana Rivas» → «DR»).
export function iniciales(nombre) {
  const partes = String(nombre ?? '').trim().split(/\s+/).filter((p) => /\p{L}|\d/u.test(p));
  if (!partes.length) return '?';
  const primera = (p) => [...p.replace(/^[^\p{L}\d]+/u, '')][0] ?? '';
  return (primera(partes[0]) + (partes.length > 1 ? primera(partes.at(-1)) : '')).toUpperCase();
}

// La línea bajo el nombre en la lista: «Tú: …» o «Ana: …» y el texto en una línea.
export function vistaPrevia(canal, estado = {}) {
  // Con algo para quien lee, se muestra ese mensaje y no el último.
  const ultimo = canal?.paraMi && canal.mio ? canal.mio : canal?.ultimo;
  if (!ultimo) return canal?.tipo === 'directo' ? 'Escribe el primer mensaje' : 'Sin mensajes todavía';
  if (ultimo.borradoEn) return 'Mensaje borrado';
  if (ultimo === canal.mio && ultimo.faltan) {
    return textoDeFaltan(ultimo.faltan.map((id) => nombreDeAutor({ autorId: id }, estado).split(/\s+/)[0]));
  }
  const texto = sinMiNombre(ultimo.texto, estado.yo?.personaId).replace(/\s+/g, ' ').trim();
  if (ultimo.aviso) return texto;
  const yo = estado.yo;
  const propio = Boolean(yo) && (ultimo.autorId ? ultimo.autorId === yo.personaId : !yo.personaId && ultimo.autorNombre === yo.nombre);
  if (propio) return `Tú: ${texto}`;
  if (canal.tipo === 'directo') return texto;
  return `${nombreDeAutor(ultimo, estado).split(/\s+/)[0]}: ${texto}`;
}

// La hora del mensaje que muestra la fila (vistaPrevia).
export const cuandoDeCanal = (c) => (c?.paraMi && c.mio?.en) || (c?.ultimo?.en ?? '');

// Los canales como en un chat de teléfono: lo más reciente arriba; sin
// mensajes, General primero y luego por nombre.
// Primero los que tienen algo para quien lee, luego los que tienen urgentes sin
// leer y luego el más reciente.
export function canalesRecientes(canales) {
  const peso = (c) => (c.tipo === 'general' ? 0 : c.tipo === 'proyecto' ? 1 : 2);
  const urgente = (c) => ((Number(c?.urgentes) || 0) > 0 ? 0 : 1);
  const paraMi = (c) => (Number(c?.paraMi) > 0 ? 0 : 1);
  return [...lista(canales)].sort((a, b) => paraMi(a) - paraMi(b) || urgente(a) - urgente(b)
    || cuandoDeCanal(b).localeCompare(cuandoDeCanal(a))
    || peso(a) - peso(b) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
}

// Mensajes seguidos de la misma persona en pocos minutos van juntos: el
// nombre y la hora se muestran una vez por grupo.
// `corte`: el id donde empieza lo que no se había leído; ahí siempre empieza
// un grupo, para que la línea «Sin leer» caiga entre dos.
export function agruparMensajes(mensajes, { minutos = 5, corte = null } = {}) {
  const grupos = [];
  for (const m of lista(mensajes)) {
    // Un aviso del trabajo va solo, como línea del canal.
    if (m.aviso) { grupos.push({ clave: `aviso:${m.id}`, autorId: m.autorId ?? null, aviso: true, mensajes: [m] }); continue; }
    const clave = m.autorId ?? `n:${m.autorNombre ?? ''}`;
    const previo = grupos.at(-1);
    const seguido = previo && previo.clave === clave && m.id !== corte
      && Date.parse(m.en) - Date.parse(previo.mensajes.at(-1).en) <= minutos * 60000
      && diaLocal(m.en) === diaLocal(previo.mensajes[0].en);
    if (seguido) previo.mensajes.push(m);
    else grupos.push({ clave, autorId: m.autorId ?? null, mensajes: [m] });
  }
  return grupos;
}

// El primer mensaje de otra persona después de `hasta`, lo último leído. Si ese
// lugar todavía no se cargó (`hayMas`), null: la línea no va donde no es.
export function primeroSinLeer(mensajes, hasta, { esPropio = () => false, hayMas = false } = {}) {
  if (!hasta) return null;
  const todos = lista(mensajes);
  const corte = Date.parse(hasta);
  if (hayMas && !(Date.parse(todos[0]?.en) <= corte)) return null;
  return todos.find((m) => Date.parse(m.en) > corte && !m.borradoEn && !esPropio(m))?.id ?? null;
}

// Buscar en la lista: las conversaciones y las personas a las que aún no se
// escribe, por nombre, sin tildes ni mayúsculas.
export function buscarConversaciones(consulta, { canales = [], personas = [] } = {}) {
  const plano = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const aguja = plano(consulta);
  const va = (nombre) => !aguja || ` ${plano(nombre)}`.includes(` ${aguja}`) || (aguja.length > 2 && plano(nombre).includes(aguja));
  return {
    canales: lista(canales).filter((c) => va(c.nombre)),
    personas: lista(personas).filter((p) => p.canal && !lista(canales).some((c) => c.id === p.canal) && va(p.nombre)),
  };
}

// Fechas del chat, como en un chat de teléfono. El día es el de quien mira.
const diaLocal = (iso) => {
  const d = new Date(iso ?? '');
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const ayerDe = (hoy) => {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};
const HORA = new Intl.DateTimeFormat('es-PE', { hour: 'numeric', minute: '2-digit' });
const DIA_LARGO = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
const DIA_CORTO = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export const horaDeMensaje = (iso) => {
  const d = new Date(iso ?? '');
  return Number.isNaN(d.getTime()) ? '' : HORA.format(d);
};
export const diaDeMensaje = diaLocal;
// El día de hoy del chat cambia a medianoche, como sus mensajes, y no a las
// 6:00 a. m. como el día de trabajo.
export const hoyDelChat = () => diaLocal(new Date().toISOString());

// Separador entre días dentro de la conversación: «Hoy», «Ayer», «lunes 14 dic.».
export function etiquetaDeDia(dia, hoy) {
  if (!dia) return '';
  if (dia === hoy) return 'Hoy';
  if (hoy && dia === ayerDe(hoy)) return 'Ayer';
  const texto = DIA_LARGO.format(new Date(`${dia}T12:00:00Z`)).replace(',', '');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// El día dentro de una frase: "hoy", "ayer", "el 22 dic".
export function cuandoEnFraseDelChat(dia, hoy) {
  if (dia === hoy) return 'hoy';
  if (hoy && dia === ayerDe(hoy)) return 'ayer';
  return `el ${DIA_CORTO.format(new Date(`${dia}T12:00:00Z`)).replace('.', '')}`;
}

// Hora en la lista de conversaciones: la hora si es de hoy, «Ayer» o la fecha.
export function cuandoEnLista(iso, hoy) {
  const dia = diaLocal(iso);
  if (!dia) return '';
  if (dia === hoy) return horaDeMensaje(iso);
  if (hoy && dia === ayerDe(hoy)) return 'Ayer';
  return DIA_CORTO.format(new Date(`${dia}T12:00:00Z`));
}

// Aviso de un grupo del riel o de la barra del teléfono: lo urgente del equipo
// en el grupo que lo lleva (conAviso) y, en el del chat, los mensajes para quien
// lee (lib/chat-para-mi.js). null si no hay nada que avisar.
export function avisoDeGrupo(grupo, { urgentes = null, paraMiChat = 0 } = {}) {
  if (!grupo) return null;
  if (grupo.conAviso && urgentes?.total > 0) return { ...urgentes, que: 'para atender hoy' };
  if (grupo.id === 'chat' && paraMiChat > 0) return { total: paraMiChat, que: paraMiChat === 1 ? 'mensaje para ti' : 'mensajes para ti' };
  return null;
}
// La cifra de la insignia: más de 99 se lee «99+».
export const cifraDeAviso = (total) => (total > 99 ? '99+' : String(total));
