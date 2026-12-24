// La respuesta de coordinación en la misma fila (M23 y M24, 23 dic): lo que
// todavía falta, o en qué va el pedido de más plazo. Una fila lleva un solo
// mensaje, y «Todavía falta» va primero.
import { Avatar } from './ui.jsx';
import { textoDelPedido } from './PedirPlazo.jsx';
import { cuandoConHora } from '../lib/revision.js';
import { IconMoverFecha } from '../lib/icons.js';
import './pedir-plazo.css';

export default function RespuestaDeTarea({ data, devuelta = null, pedido = null, fecha = null, hoy }) {
  if (devuelta) {
    const quien = (data?.responsables ?? []).find((r) => r.id === devuelta.por) ?? null;
    return (
      <span className="respuesta-tarea" data-tipo="falta">
        {quien && <Avatar resp={quien} />}
        <span className="respuesta-tarea-texto">
          <b>Todavía falta</b>{devuelta.texto ? `: ${devuelta.texto}` : ''} <time dateTime={devuelta.en}>{cuandoConHora(devuelta.en, hoy)}</time>
        </span>
      </span>
    );
  }
  if (!pedido) return null;
  return (
    <span className="respuesta-tarea" data-tipo="plazo">
      <IconMoverFecha aria-hidden="true" />
      <span className="respuesta-tarea-texto">{textoDelPedido(pedido, fecha)}</span>
    </span>
  );
}
