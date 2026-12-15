// Chat del equipo (versión 2): lógica pura de la pantalla (servicios/web/src/chat.js
// es el servidor). Sin React.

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
