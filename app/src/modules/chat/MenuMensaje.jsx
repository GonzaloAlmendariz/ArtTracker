// Las acciones de un mensaje en un solo menú: reacciones de un toque, la
// biblioteca de emojis, responder, guardar como observación, copiar y borrar.
// En la pantalla ancha se abre con «⋯» en la esquina del globo; en el celular,
// manteniendo presionado el mensaje, como en las apps de mensajes.
import { useEffect, useRef, useState } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import { IconCopiar, IconEditar, IconEliminar, IconMasAcciones, IconObservacion, IconReaccionar, IconResponder } from '../../lib/icons.js';
import { REACCIONES_RAPIDAS } from '../../lib/chat-reacciones.js';
import { PanelEmojis } from './SelectorEmoji.jsx';
import Emoji from './Emoji.jsx';

export const ESPERA_PRESIONAR = 500;
const MOVIMIENTO_MAXIMO = 10;

// Mantener presionado: abre el menú si el dedo se queda quieto un momento.
// Devuelve los manejadores para el globo y si se está presionando (para
// marcarlo mientras tanto).
export function usePresionLarga(alPresionar, activo = true) {
  const [presionando, setPresionando] = useState(false);
  const datos = useRef(null);
  const disparado = useRef(false);
  const cancelar = () => {
    if (datos.current) clearTimeout(datos.current.reloj);
    datos.current = null;
    setPresionando(false);
  };
  useEffect(() => cancelar, []);
  if (!activo) return { presionando: false, manejadores: {} };
  return {
    presionando,
    manejadores: {
      onTouchStart: (e) => {
        if (e.touches.length !== 1 || e.target.closest('button, a, input, textarea')) return;
        const t = e.touches[0];
        cancelar();
        disparado.current = false;
        setPresionando(true);
        datos.current = {
          x: t.clientX,
          y: t.clientY,
          reloj: setTimeout(() => {
            datos.current = null;
            disparado.current = true;
            setPresionando(false);
            alPresionar();
          }, ESPERA_PRESIONAR),
        };
      },
      onTouchMove: (e) => {
        const d = datos.current;
        const t = e.touches[0];
        if (d && t && Math.hypot(t.clientX - d.x, t.clientY - d.y) > MOVIMIENTO_MAXIMO) cancelar();
      },
      // Al soltar tras abrir el menú, el toque no sigue de largo: si no, el
      // «clic» de soltar lo cerraría al instante.
      onTouchEnd: (e) => {
        if (disparado.current && e.cancelable) e.preventDefault();
        disparado.current = false;
        cancelar();
      },
      onTouchCancel: cancelar,
      // Sin el menú del sistema (copiar, buscar) al mantener presionado.
      onContextMenu: (e) => { if (globalThis.matchMedia?.('(pointer: coarse)').matches) e.preventDefault(); },
    },
  };
}

export default function MenuMensaje({ abierto, onAbierto, propio, marcadas = [], onReaccionar, onResponder, onObservacion, onEditar, onCopiar, onBorrar }) {
  const [vista, setVista] = useState('menu');
  const montado = useMontadoAlSalir(abierto);
  // La vista vuelve al menú cuando el globo ya terminó de irse, no mientras sale.
  useEffect(() => { if (!montado) setVista('menu'); }, [montado]);
  const marcadasSet = new Set(marcadas);
  const hacer = (fn) => () => { onAbierto(false); fn?.(); };

  const contenido = vista === 'emojis'
    ? <PanelEmojis rapidas={false} marcadas={marcadas} onElegir={(e) => { onAbierto(false); onReaccionar(e); }} />
    : (
      <div className="chat-menu-msj">
        <div className="chat-menu-msj-reacciones" role="group" aria-label="Reaccionar">
          {REACCIONES_RAPIDAS.map((e) => (
            <button key={e} type="button" className="chat-emoji" aria-label={e} aria-pressed={marcadasSet.has(e)} onClick={hacer(() => onReaccionar(e))}><Emoji e={e} /></button>
          ))}
          <button type="button" className="chat-emoji chat-menu-msj-mas" aria-label="Más emojis" title="Más emojis" onClick={() => setVista('emojis')}>
            <IconReaccionar size={18} aria-hidden="true" />
          </button>
        </div>
        <ul className="chat-menu-msj-lista">
          <li><button type="button" onClick={hacer(onResponder)}><IconResponder size={16} aria-hidden="true" />Responder</button></li>
          {onEditar && <li><button type="button" onClick={hacer(onEditar)}><IconEditar size={16} aria-hidden="true" />Editar</button></li>}
          {onObservacion && <li><button type="button" onClick={hacer(onObservacion)}><IconObservacion size={16} aria-hidden="true" />Guardar como observación</button></li>}
          {onCopiar && <li><button type="button" onClick={hacer(onCopiar)}><IconCopiar size={16} aria-hidden="true" />Copiar texto</button></li>}
          {propio && <li><button type="button" data-peligro="" onClick={hacer(onBorrar)}><IconEliminar size={16} aria-hidden="true" />Borrar</button></li>}
        </ul>
      </div>
    );

  return (
    <span className="chat-globo-menu">
    <Popover
      isOpen={abierto}
      onOpenChange={onAbierto}
      placement="above"
      alignment={propio ? 'end' : 'start'}
      label="Acciones del mensaje"
      hasAutoFocus={!globalThis.matchMedia?.('(pointer: coarse)').matches}
      closeButtonLabel="Cerrar"
      className="chat-emojis-globo chat-menu-msj-globo"
      content={montado ? contenido : null}
    >
      <button type="button" className="chat-globo-mas" aria-label="Acciones del mensaje" title="Más acciones">
        <IconMasAcciones size={14} aria-hidden="true" />
      </button>
    </Popover>
    </span>
  );
}
