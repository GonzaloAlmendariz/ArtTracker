// Chat del equipo (versión 2): lógica pura de la pantalla (servicios/web/src/chat.js
// es el servidor). Sin React.

import { textoLegible } from './chat-piezas.js';

export const MAX_TEXTO_CHAT = 4000;

const lista = (v) => (Array.isArray(v) ? v : []);

// Envío optimista (18 dic, «cuando se envía un mensaje no hay una transición
// elegante»): el mensaje propio aparece al instante como provisional y, al
// llegar el del servidor, lo reemplaza sin volver a entrar (conserva la
// `claveLocal` del provisional, que es la clave con que se dibuja).
let contadorProvisional = 0;
export function mensajeProvisional({ canal, texto, yo = null, marca = null, respondeA = null, ahora = new Date() }) {
  contadorProvisional += 1;
  const id = `local-${ahora.getTime()}-${contadorProvisional}`;
  return {
    id,
    claveLocal: id,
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
export const claveDeMensaje = (m) => m?.claveLocal ?? m?.id;

// El reloj del servidor y el de la pantalla pueden diferir unos segundos.
const MARGEN_RELOJ = 60_000;
const mismoAutor = (a, b) => (a.autorId || b.autorId ? a.autorId === b.autorId : a.autorNombre === b.autorNombre);
const mismoTexto = (a, b) => String(a.texto ?? '').trim() === String(b.texto ?? '').trim();

// Pone los mensajes llegados en la lista; si uno es el que estaba como
// provisional (mismo autor y texto, o el `deId` indicado), ocupa su lugar con
// la misma clave. Así no hay duplicado ni segunda entrada aunque el mensaje
// llegue antes por el canal en vivo que por la respuesta del envío.
export function conciliarMensajes(actuales, nuevos, { deId = null } = {}) {
  let restantes = lista(actuales);
  const llegados = [];
  for (const m of lista(nuevos)) {
    if (!m?.id) continue;
    const ya = restantes.find((x) => x.id === m.id);
    // Aunque el real ya esté (lo trajo una recarga antes que la respuesta del
    // envío), el provisional que le corresponde se quita.
    // Sin `deId`, solo un mensaje nuevo en la lista, del mismo autor y texto, y
    // no anterior al provisional (un «ok» viejo no ocupa el lugar de uno nuevo).
    const local = restantes.find((x) => x.provisional && (x.id === deId
      || (!ya && mismoAutor(x, m) && mismoTexto(x, m) && Date.parse(m.en) >= Date.parse(x.en) - MARGEN_RELOJ)));
    if (local) {
      restantes = restantes.filter((x) => x !== local);
      llegados.push({ ...m, claveLocal: local.claveLocal });
    } else if (ya?.claveLocal) {
      llegados.push({ ...m, claveLocal: ya.claveLocal });
    } else {
      llegados.push(m);
    }
  }
  return mezclarMensajes(restantes, llegados);
}

// Quita un provisional (el envío falló).
export const quitarMensaje = (actuales, id) => lista(actuales).filter((m) => m.id !== id);

// Une mensajes por id (el más nuevo gana: un borrado reemplaza al original)
// y los ordena por fecha.
export function mezclarMensajes(actuales, nuevos) {
  const porId = new Map(lista(actuales).map((m) => [m.id, m]));
  for (const m of lista(nuevos)) {
    if (!m?.id) continue;
    // Conserva la clave de dibujo de un mensaje que empezó como provisional.
    const antes = porId.get(m.id);
    porId.set(m.id, antes?.claveLocal && !m.claveLocal ? { ...m, claveLocal: antes.claveLocal } : m);
  }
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

export const totalNoLeidos = (canales) => lista(canales).reduce((n, c) => n + (Number(c?.noLeidos) || 0), 0);

// Iniciales para el círculo de cada persona o canal («Diana Rivas» → «DR»).
export function iniciales(nombre) {
  const partes = String(nombre ?? '').trim().split(/\s+/).filter((p) => /\p{L}|\d/u.test(p));
  if (!partes.length) return '?';
  const primera = (p) => [...p.replace(/^[^\p{L}\d]+/u, '')][0] ?? '';
  return (primera(partes[0]) + (partes.length > 1 ? primera(partes.at(-1)) : '')).toUpperCase();
}

// La línea bajo el nombre en la lista: «Tú: …» o «Ana: …» y el texto en una línea.
export function vistaPrevia(canal, estado = {}) {
  const ultimo = canal?.ultimo;
  if (!ultimo) return canal?.tipo === 'directo' ? 'Escribe el primer mensaje' : 'Sin mensajes todavía';
  if (ultimo.borradoEn) return 'Mensaje borrado';
  const texto = textoLegible(ultimo.texto).replace(/\s+/g, ' ').trim();
  if (ultimo.aviso) return texto;
  const yo = estado.yo;
  const propio = Boolean(yo) && (ultimo.autorId ? ultimo.autorId === yo.personaId : !yo.personaId && ultimo.autorNombre === yo.nombre);
  if (propio) return `Tú: ${texto}`;
  if (canal.tipo === 'directo') return texto;
  return `${nombreDeAutor(ultimo, estado).split(/\s+/)[0]}: ${texto}`;
}

// Los canales como en un chat de teléfono: lo más reciente arriba; sin
// mensajes, General primero y luego por nombre.
// Primero los que tienen urgentes sin leer; luego el más reciente.
export function canalesRecientes(canales) {
  const peso = (c) => (c.tipo === 'general' ? 0 : c.tipo === 'proyecto' ? 1 : 2);
  const urgente = (c) => ((Number(c?.urgentes) || 0) > 0 ? 0 : 1);
  return [...lista(canales)].sort((a, b) => urgente(a) - urgente(b)
    || (b.ultimo?.en ?? '').localeCompare(a.ultimo?.en ?? '')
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
      && m.en.slice(0, 10) === previo.mensajes[0].en.slice(0, 10);
    if (seguido) previo.mensajes.push(m);
    else grupos.push({ clave, autorId: m.autorId ?? null, mensajes: [m] });
  }
  return grupos;
}

// El primer mensaje sin leer: contando desde el final los de otras personas
// (así los cuenta el servidor). Si hay más de los que se cargaron, el primero.
export function primeroSinLeer(mensajes, cuantos, esPropio = () => false) {
  let faltan = Number(cuantos) || 0;
  let primero = null;
  for (const m of [...lista(mensajes)].reverse()) {
    if (faltan <= 0) break;
    if (m.borradoEn || esPropio(m)) continue;
    primero = m.id;
    faltan -= 1;
  }
  return primero;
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

// Separador entre días dentro de la conversación: «Hoy», «Ayer», «lunes 14 dic.».
export function etiquetaDeDia(dia, hoy) {
  if (!dia) return '';
  if (dia === hoy) return 'Hoy';
  if (hoy && dia === ayerDe(hoy)) return 'Ayer';
  const texto = DIA_LARGO.format(new Date(`${dia}T12:00:00Z`)).replace(',', '');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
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
// en el grupo que lo lleva (conAviso) y, en el del chat, los mensajes sin
// leer. null si no hay nada que avisar.
export function avisoDeGrupo(grupo, { urgentes = null, noLeidosChat = 0 } = {}) {
  if (!grupo) return null;
  if (grupo.conAviso && urgentes?.total > 0) return { ...urgentes, que: 'para atender hoy' };
  if (grupo.id === 'chat' && noLeidosChat > 0) return { total: noLeidosChat, que: noLeidosChat === 1 ? 'mensaje sin leer' : 'mensajes sin leer' };
  return null;
}
// La cifra de la insignia: más de 99 se lee «99+».
export const cifraDeAviso = (total) => (total > 99 ? '99+' : String(total));
