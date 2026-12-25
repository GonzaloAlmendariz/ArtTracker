// Una entrega en la conversación: su nombre, la versión y cómo va, en una sola línea
// que se actualiza. Al tocarla se ven sus pasos del día con quién y a qué hora
// (lib/chat-entregas.js). Lo que se envió, con sus archivos, queda a la vista
// mientras sea lo último que pasó.
import { useState } from 'react';
import { MarcaEstado } from '../../components/Estado.jsx';
import { IconAbrir, IconDesplegar, IconEntregable } from '../../lib/icons.js';
import { horaDeMensaje, nombreDeAutor } from '../../lib/chat.js';
import { textoDePaso } from '../../lib/chat-entregas.js';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import { useIrA } from '../../app/ir-a.jsx';
import TextoMensaje from './TextoMensaje.jsx';
import Avatar from './Avatar.jsx';

const TONO = { enviada: 'espera', revision: 'revision', observaciones: 'por-vencer', visto_bueno: 'hecho', entregada: 'hecho' };
const version = (p) => (p.version ? `Versión ${p.version}` : null);

// `reaccionesDe(mensajeId)` dibuja las reacciones que recibió cada paso.
export default function LineaEntrega({ entrega, canal, estado, reaccionesDe, children }) {
  const [abierta, setAbierta] = useState(false);
  const montada = useMontadoAlSalir(abierta, 240);
  const irA = useIrA();
  const { pasos } = entrega;
  const ultimo = pasos.at(-1);
  const [proyectoId, entregableId] = entrega.id.split('/');
  // El último paso ya se dice en la línea: su detalle va debajo, cerrada o abierta.
  return (
    <div className="chat-entrega" data-abierta={abierta ? '' : undefined}>
      <div className="chat-entrega-fila">
        <button type="button" className="chat-entrega-cabeza" aria-expanded={abierta} onClick={() => setAbierta((a) => !a)}>
          <IconEntregable size={18} aria-hidden="true" />
          <span className="chat-entrega-nombre">
            <strong>{entrega.nombre}</strong>
            <span>{[version(ultimo), entrega.proyecto].filter(Boolean).join(', ')}</span>
          </span>
          <MarcaEstado tono={TONO[ultimo.paso] ?? 'pendiente'}>{textoDePaso(ultimo)}</MarcaEstado>
          <time className="tnum" dateTime={ultimo.en}>{horaDeMensaje(ultimo.en)}</time>
          <IconDesplegar className="chat-entrega-flecha" size={16} aria-hidden="true" />
        </button>
        {children}
      </div>
      {!abierta && ultimo.detalle && <div className="chat-entrega-detalle"><TextoMensaje texto={ultimo.detalle} canal={canal} mensaje={{ aviso: true }} /></div>}
      {montada && (
        <div className="chat-entrega-pasos" data-sale={abierta ? undefined : ''} inert={abierta ? undefined : true}>
          <div>
            <ol>
              {pasos.map((p) => {
                const quien = p.autorId || p.autorNombre ? nombreDeAutor(p, estado) : null;
                return (
                  <li key={p.mensaje}>
                    <span className="chat-entrega-quien" title={quien ?? undefined}>{quien && <Avatar nombre={quien} clave={p.autorId ?? null} tamano="mini" />}</span>
                    <span className="chat-entrega-paso">
                      <strong>{textoDePaso(p)}</strong>
                      <span>{[version(p), quien?.split(/\s+/)[0]].filter(Boolean).join(', ')}</span>
                    </span>
                    <time className="tnum" dateTime={p.en}>{horaDeMensaje(p.en)}</time>
                    {p.detalle && <div className="chat-entrega-detalle"><TextoMensaje texto={p.detalle} canal={canal} mensaje={{ aviso: true }} /></div>}
                    {p !== ultimo && reaccionesDe?.(p.mensaje)}
                  </li>
                );
              })}
            </ol>
            <button type="button" className="chat-entrega-abrir" onClick={() => irA(`/proyectos/${encodeURIComponent(proyectoId)}/insumos-entregables?entregable=${encodeURIComponent(entregableId)}`)}>
              Abrir la entrega<IconAbrir size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
