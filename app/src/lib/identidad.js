// Quién es quien llama: une la sesión del servidor (un correo, venga de un
// enlace personal, de Access o del modo local) con la persona del equipo
// (`datos.responsables`). Puro: lo usan el Worker y la app.
//
// Persona: { id, nombre, estado ('retirado' = fuera del equipo), correo? }.
// El correo se compara recortado y en minúsculas, aunque la app ya lo guarde
// así, para no depender de cómo llegó.

import { normalizarCorreo } from './domain.js';

export { normalizarCorreo };

const activas = (datos) => (Array.isArray(datos?.responsables) ? datos.responsables : [])
  .filter((p) => p && p.estado !== 'retirado');

// Persona activa cuyo correo coincide, o null. Sin correo no hay coincidencia.
export function personaPorCorreo(datos, correo) {
  const buscado = normalizarCorreo(correo);
  if (!buscado) return null;
  return activas(datos).find((p) => normalizarCorreo(p.correo) === buscado) ?? null;
}

// Persona activa por id, o null.
export function personaPorId(datos, id) {
  if (!id) return null;
  return activas(datos).find((p) => p.id === id) ?? null;
}

// usuario: { correo, editor, personaId? } (personaId cuando la sesión es un
// enlace atado a una persona). Devuelve { correo, editor, personaId, nombre }.
// Un enlace atado a una persona la prefiere al correo: si la persona cambia de
// correo, el enlace sigue siendo suyo. Una persona retirada no firma nada.
// El correo que sale es el de la persona si se unió; si no, el de la sesión
// tal como llegó (recortado), que en un enlace sin correo es su nombre.
export function quienEs(datos, usuario) {
  const correo = typeof usuario?.correo === 'string' && usuario.correo.trim() ? usuario.correo.trim() : null;
  // Atado a una persona: solo esa persona. Si está retirada o ya no existe,
  // la sesión queda sin persona (nunca cae al correo, que podría ser de otro).
  const atado = typeof usuario?.personaId === 'string' && usuario.personaId;
  const persona = atado ? personaPorId(datos, usuario.personaId) : personaPorCorreo(datos, correo);
  return {
    correo: normalizarCorreo(persona?.correo) || correo,
    editor: usuario?.editor === true,
    personaId: persona?.id ?? null,
    nombre: persona?.nombre ?? null,
  };
}
