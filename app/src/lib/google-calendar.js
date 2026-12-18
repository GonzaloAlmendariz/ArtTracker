// Reuniones en Google Calendar y Meet (18 dic 2026).
//
// Dos caminos:
//   · En la web con Google Calendar conectado (Ajustes › Accesos), el
//     servidor crea el evento con los invitados y, si se pide, un enlace de
//     Meet; Google envía las invitaciones (servicios/web/src/calendario-google.js).
//   · Sin conexión (o en la app de escritorio), «Abrir en Google Calendar»
//     abre el evento ya lleno con los invitados; al guardarlo, Google pregunta
//     si envía las invitaciones.
//
// El evento guarda lo que quedó en Google en `google`:
//   { eventoId, enlace, invitados: [correo], conMeet, enviadaEl }
import { normalizarCorreo, ZONA_HORARIA } from './domain.js';

export const EN_LA_NUBE = import.meta.env?.VITE_BACKEND === 'nube';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const CORREO = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;
export const correoValido = (correo) => CORREO.test(String(correo ?? '').trim());

// Correos escritos a mano («Otros invitados»): separados por coma, punto y
// coma, espacio o salto de línea. Devuelve los válidos y los que no lo son.
export function leerCorreos(texto) {
  const validos = [];
  const invalidos = [];
  for (const parte of String(texto ?? '').split(/[\s,;]+/)) {
    const limpio = parte.replace(/^<|>$/g, '').trim();
    if (!limpio) continue;
    if (correoValido(limpio)) {
      const correo = normalizarCorreo(limpio);
      if (!validos.includes(correo)) validos.push(correo);
    } else invalidos.push(limpio);
  }
  return { validos, invalidos };
}

// A quién se invita: las personas del equipo elegidas que tienen correo, más
// los correos escritos a mano. Las que no tienen correo se devuelven aparte
// para avisarlo.
export function invitadosDeReunion(data, { responsableIds = [], otros = [] } = {}) {
  const personas = lista(data?.responsables);
  const correos = [];
  const sinCorreo = [];
  for (const id of lista(responsableIds)) {
    const persona = personas.find((item) => item.id === id);
    if (!persona) continue;
    const correo = persona.correo && correoValido(persona.correo) ? normalizarCorreo(persona.correo) : null;
    if (correo) { if (!correos.includes(correo)) correos.push(correo); } else sinCorreo.push(persona);
  }
  for (const correo of lista(otros)) {
    const limpio = normalizarCorreo(correo);
    if (limpio && correoValido(limpio) && !correos.includes(limpio)) correos.push(limpio);
  }
  return { correos, sinCorreo };
}

const compacta = (fecha) => String(fecha).replaceAll('-', '');
const diaSiguiente = (fecha) => {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

// Enlace que abre Google Calendar con el evento ya lleno. No necesita cuenta
// conectada: la persona revisa, pulsa Guardar y Google envía las invitaciones.
export function enlaceNuevoEnGoogleCalendar(evento, { invitados = [] } = {}) {
  if (!evento?.fecha) return null;
  const conHora = /^\d{2}:\d{2}$/.test(evento.horaInicio ?? '') && /^\d{2}:\d{2}$/.test(evento.horaFin ?? '') && evento.horaFin > evento.horaInicio;
  const fechas = conHora
    ? `${compacta(evento.fecha)}T${evento.horaInicio.replace(':', '')}00/${compacta(evento.fecha)}T${evento.horaFin.replace(':', '')}00`
    : `${compacta(evento.fecha)}/${compacta(diaSiguiente(evento.fecha))}`;
  const url = new URL('https://calendar.google.com/calendar/render');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', String(evento.titulo ?? '').trim() || 'Reunión');
  url.searchParams.set('dates', fechas);
  if (conHora) url.searchParams.set('ctz', ZONA_HORARIA);
  const enlace = String(evento.enlace ?? '').trim();
  const detalle = [String(evento.descripcion ?? '').trim(), enlace && `Videollamada: ${enlace}`].filter(Boolean).join('\n\n');
  if (detalle) url.searchParams.set('details', detalle.slice(0, 1500));
  const lugar = enlace || String(evento.ubicacion ?? '').trim();
  if (lugar) url.searchParams.set('location', lugar);
  const correos = lista(invitados).filter(correoValido);
  if (correos.length) url.searchParams.set('add', correos.join(','));
  return url.href;
}

// ---- Servidor (solo en la web) -----------------------------------------

async function pedir(ruta, cuerpo) {
  const respuesta = await fetch(ruta, {
    method: cuerpo === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
  });
  let datos = null;
  try { datos = await respuesta.json(); } catch { /* sin cuerpo */ }
  if (!respuesta.ok) {
    const error = new Error(datos?.error || `El servidor respondió ${respuesta.status}.`);
    error.codigo = datos?.codigo ?? null;
    error.estado = respuesta.status;
    throw error;
  }
  return datos;
}

// { puedeConectar, conectado, cuenta? }; fuera de la web, nada.
export async function estadoGoogleCalendar() {
  if (!EN_LA_NUBE || typeof fetch !== 'function') return { puedeConectar: false, conectado: false };
  try {
    return await pedir('/api/calendario');
  } catch {
    return { puedeConectar: false, conectado: false };
  }
}

export const conectarGoogleCalendar = () => pedir('/api/calendario/conectar', {});
export const desconectarGoogleCalendar = () => pedir('/api/calendario/desconectar', {});

// Crea o actualiza el evento en Google y devuelve lo que se guarda en `google`.
export async function enviarAGoogleCalendar(evento, { invitados = [], crearMeet = false, googleId = null } = {}) {
  const r = await pedir('/api/calendario/eventos', {
    evento: {
      id: evento.id ?? null, titulo: evento.titulo, fecha: evento.fecha, horaInicio: evento.horaInicio ?? '',
      horaFin: evento.horaFin ?? '', descripcion: evento.descripcion ?? '', enlace: evento.enlace ?? '', ubicacion: evento.ubicacion ?? '',
    },
    invitados,
    crearMeet,
    ...(googleId ? { googleId } : {}),
  });
  return {
    eventoId: r.googleId,
    enlace: r.enlaceGoogle ?? null,
    invitados: lista(r.invitados),
    conMeet: Boolean(r.conMeet ?? r.enlaceMeet),
    enviadaEl: new Date().toISOString(),
    enlaceMeet: r.enlaceMeet ?? null,
  };
}

export const cancelarEnGoogleCalendar = (googleId) => pedir('/api/calendario/eventos/cancelar', { googleId });

// Lo que se guarda en el evento (sin el enlace de Meet, que va en `enlace`).
export function marcaGoogle({ eventoId, enlace, invitados, conMeet, enviadaEl }) {
  return { eventoId, enlace, invitados, conMeet, enviadaEl };
}
