// Chat del equipo (versión 2): lógica pura de la pantalla (servicios/web/src/chat.js
// es el servidor). Sin React.

import { textoLegible } from './chat-piezas.js';

export const MAX_TEXTO_CHAT = 4000;

const lista = (v) => (Array.isArray(v) ? v : []);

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
  const yo = estado.yo;
  const propio = Boolean(yo) && (ultimo.autorId ? ultimo.autorId === yo.personaId : !yo.personaId && ultimo.autorNombre === yo.nombre);
  if (propio) return `Tú: ${texto}`;
  if (canal.tipo === 'directo') return texto;
  return `${nombreDeAutor(ultimo, estado).split(/\s+/)[0]}: ${texto}`;
}

// Los canales como en un chat de teléfono: lo más reciente arriba; sin
// mensajes, General primero y luego por nombre.
export function canalesRecientes(canales) {
  const peso = (c) => (c.tipo === 'general' ? 0 : c.tipo === 'proyecto' ? 1 : 2);
  return [...lista(canales)].sort((a, b) => (b.ultimo?.en ?? '').localeCompare(a.ultimo?.en ?? '')
    || peso(a) - peso(b) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
}

// Mensajes seguidos de la misma persona en pocos minutos van juntos: el
// nombre y la hora se muestran una vez por grupo.
export function agruparMensajes(mensajes, { minutos = 5 } = {}) {
  const grupos = [];
  for (const m of lista(mensajes)) {
    const clave = m.autorId ?? `n:${m.autorNombre ?? ''}`;
    const previo = grupos.at(-1);
    const seguido = previo && previo.clave === clave
      && Date.parse(m.en) - Date.parse(previo.mensajes.at(-1).en) <= minutos * 60000
      && m.en.slice(0, 10) === previo.mensajes[0].en.slice(0, 10);
    if (seguido) previo.mensajes.push(m);
    else grupos.push({ clave, autorId: m.autorId ?? null, mensajes: [m] });
  }
  return grupos;
}

// Ventanas de chat abiertas abajo en la pantalla ancha (como en Messenger
// web): la última abierta queda a la derecha; si no caben, se cierra la más
// antigua. Cada una puede quedar plegada en su barra de título.
export function abrirVentana(ventanas, canal, { maximo = 3 } = {}) {
  const resto = lista(ventanas).filter((v) => v.canal !== canal);
  const nuevas = [...resto, { canal, plegada: false }];
  return nuevas.slice(Math.max(0, nuevas.length - Math.max(1, maximo)));
}
export const plegarVentana = (ventanas, canal, plegada = true) =>
  lista(ventanas).map((v) => (v.canal === canal ? { ...v, plegada } : v));
export const cerrarVentana = (ventanas, canal) => lista(ventanas).filter((v) => v.canal !== canal);
export const recortarVentanas = (ventanas, maximo) => lista(ventanas).slice(Math.max(0, lista(ventanas).length - Math.max(0, maximo)));
