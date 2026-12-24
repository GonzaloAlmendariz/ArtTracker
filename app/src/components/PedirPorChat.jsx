// Pedirle algo a una persona sin salir de donde se está: el mensaje sale ya
// escrito, se puede corregir y va a su conversación.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import { useChat } from '../modules/chat/chat-contexto.jsx';
import { piezaComoTexto } from '../lib/chat-piezas.js';

// La conversación con esa persona, si la tiene.
export function useCanalDe(personaId) {
  const ctx = useChat();
  const canal = personaId ? ctx?.estado?.personas?.find((p) => p.id === personaId)?.canal ?? null : null;
  return canal && ctx.chat ? { canal, chat: ctx.chat } : null;
}

export const textoDelPedido = ({ falta, tarea, proyecto }) => `Falta ${falta} para seguir con "${tarea}"${proyecto ? `, de ${proyecto}` : ''}.`;

export default function PedirPorChat({ persona, conversacion, inicial, onListo, onCancelar }) {
  const [texto, setTexto] = useState(inicial);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const enviar = async () => {
    if (!texto.trim()) { setError('El mensaje está vacío.'); return; }
    setOcupado(true);
    setError('');
    const r = await conversacion.chat.enviar(conversacion.canal, `${piezaComoTexto('persona', persona.id, persona.nombre)} ${texto.trim()}`, {});
    setOcupado(false);
    if (!r?.ok) { setError(r?.error || 'No se pudo enviar. Inténtalo otra vez.'); return; }
    onListo();
  };
  return (
    <div className="reporte-pedido" role="group" aria-label={`Mensaje a ${persona.nombre}`}>
      <TextArea label={`Mensaje a ${persona.nombre}`} value={texto} rows={2} maxLength={1000} onChange={setTexto} />
      {error && <p className="rutina-aviso" role="alert">{error}</p>}
      <div className="reporte-acciones">
        <Button label="Enviar mensaje" variant="primary" size="sm" isLoading={ocupado} isDisabled={ocupado} onClick={enviar} />
        <Button label="Cancelar" variant="ghost" size="sm" isDisabled={ocupado} onClick={onCancelar} />
      </div>
    </div>
  );
}
