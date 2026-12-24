// Quién escribe y cómo se envía un mensaje de un entregable: en la conversación
// o debajo de una observación. En la vista del equipo va por el servidor, con la
// persona de la sesión; para coordinación, por el documento.
import { comentarEntregable } from './conversacion-entregable.js';
import { esVistaDelEquipo } from './como-equipo.js';
import { autorDeSesion } from './mutators.js';
import { useStoreOpcional } from './store.jsx';
import { usePersonaDelEquipo } from '../components/AccionesDelEquipo.jsx';

export function useMensajeDeEntregable({ proyectoId, entregable, mutate = null, perfilId = null, soloLectura = false }) {
  const store = useStoreOpcional();
  // Con servidor, la persona de la sesión (nunca el perfil, que es un ajuste
  // compartido del documento); sin servidor, el perfil local.
  const autorId = autorDeSesion() ?? (store?.leerDrive ? null : perfilId);
  const accion = store?.accionDelEquipo ?? null;
  const personaId = usePersonaDelEquipo(store?.data, { entregable });
  const delEquipo = Boolean(accion) && esVistaDelEquipo(store?.data) && Boolean(personaId) && !soloLectura;
  const puedeEscribir = delEquipo || (Boolean(mutate) && !soloLectura && !store?.soloLectura);
  // null si se guardó; si no, por qué.
  const enviar = async (texto, observacionId = null) => {
    if (delEquipo) {
      const args = { proyectoId, entregableId: entregable.id, texto, ...(observacionId ? { observacionId } : {}) };
      const r = await accion([{ op: 'entregable.comentar', args }], { personaId });
      return r?.ok ? null : r?.error || 'No se pudo enviar. Vuelve a intentarlo.';
    }
    mutate(comentarEntregable({ proyectoId, entregableId: entregable.id, texto, autorId, observacionId }));
    return null;
  };
  return { autorId, delEquipo, puedeEscribir, enviar };
}
