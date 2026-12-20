// El avatar que cada persona dibujó en el chat, para usarlo en toda la app
// (dueño, 20 dic: «los avatares van a definir todo»): árbol, calendario,
// cronograma, Hoy. Quien entra como coordinación guarda su dibujo con la clave
// «coordinacion»; si eligió quién es en el equipo (ajustes.miResponsableId),
// ese dibujo es el de su persona.
import { useCallback } from 'react';
import { useChat } from '../modules/chat/chat-contexto.jsx';
import { useStoreOpcional } from '../lib/store.jsx';
import { avatarValido, DUENO_COORDINACION } from '../lib/avatar-pixeles.js';

export function pixelesDePersona(avatares, id, miResponsableId = null) {
  if (!avatares || !id) return null;
  const propio = avatares[id];
  if (avatarValido(propio)) return propio;
  const coordinacion = id === miResponsableId ? avatares[DUENO_COORDINACION] : null;
  return avatarValido(coordinacion) ? coordinacion : null;
}

/** Devuelve (idDePersona) → píxeles del avatar o null. */
export function usePixelesDe() {
  const estado = useChat()?.estado;
  const avatares = estado?.avatares;
  // «Mi perfil» o, si no está elegido, la persona del dueño que reconoce el servidor.
  const mio = useStoreOpcional()?.data?.ajustes?.miResponsableId || estado?.duenoPersonaId || null;
  return useCallback((id) => pixelesDePersona(avatares, id, mio), [avatares, mio]);
}
