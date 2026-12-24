// Lo que toca hacer hoy con un entregable, para el inicio de su detalle (dueño,
// 23 dic 2026: una sola acción principal; el cambio manual de estado va en el
// menú de tres puntos). Lectura pura: la pantalla pone los botones.
import { faltaParaEnviar } from './antes-de-enviar.js';
import { entregableCerrado, feriadosSet, fmtCorto, responsablesDeEntregable } from './domain.js';
import { CLASES_ENTREGABLE, cicloDe, diaEnFrase, fechaRevision } from './revision.js';

const lista = (valor) => (Array.isArray(valor) ? valor : []);
const REVISION = new Set(['listo', 'revision', 'comentarios']);

export const porRevisar = (entregable) => ['listo', 'revision'].includes(cicloDe(entregable).fase);

// { clave, titulo, detalle }: `enviar` (va al cliente y ya tiene el visto bueno),
// `para_quien` (con visto bueno, sin decir si va al cliente), `entregar`
// (llegó su día o es de quien coordina) o `esperar` (la prepara el equipo). En
// revisión lo dice el panel, y uno cerrado no pide nada.
export function loQueToca(data, proyecto, entregable, hoy) {
  const { fase } = cicloDe(entregable);
  if (entregableCerrado(entregable) || REVISION.has(fase)) return null;
  if (fase === 'visto_bueno') {
    // Lo interno ya terminó. Si nadie dijo para quién es, se pregunta.
    return CLASES_ENTREGABLE.includes(entregable.clase)
      ? { clave: 'enviar', titulo: 'Enviar al cliente', detalle: 'Ya tiene el visto bueno' }
      : { clave: 'para_quien', titulo: '¿Va al cliente?', detalle: 'Ya tiene el visto bueno' };
  }
  const mio = data?.ajustes?.miResponsableId ?? null;
  const equipo = responsablesDeEntregable(entregable).filter((id) => id !== mio)
    .map((id) => lista(data?.responsables).find((r) => r.id === id)?.nombre).filter(Boolean);
  const falta = faltaParaEnviar(data, proyecto.id, entregable);
  const llego = Boolean(entregable.fecha) && !entregable.porDefinir && hoy >= entregable.fecha;
  if (!falta.length && (llego || !equipo.length)) {
    return { clave: 'entregar', titulo: llego ? '¿Ya se entregó?' : 'Preparar la entrega', detalle: null };
  }
  const desde = entregable.porDefinir ? null : fechaRevision(entregable, feriadosSet(data));
  return {
    clave: 'esperar',
    titulo: 'Esperar la versión 1',
    detalle: [
      equipo.length ? `La ${equipo.length > 1 ? 'preparan' : 'prepara'} ${equipo.join(' y ')}` : null,
      desde && desde >= hoy ? `revisión prevista ${diaEnFrase(desde, hoy).startsWith('el ') ? `el ${fmtCorto(desde)}` : `para ${diaEnFrase(desde, hoy)}`}` : null,
    ].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()) || null,
  };
}

// El que sigue por revisar, para ir con un toque sin perder el de ahora.
export const siguientePorRevisar = (entregables, actualId) => lista(entregables)
  .find((e) => e.id !== actualId && porRevisar(e)) ?? null;
