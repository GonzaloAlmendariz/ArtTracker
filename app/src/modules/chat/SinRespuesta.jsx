// «Sin respuesta de Bruno, ayer»: la pregunta propia que nadie contestó en un día
// hábil (lib/chat-sin-respuesta.js). Va sobre la conversación, sin taparla. Tocarla
// lleva al mensaje; la equis la quita. Sale creciendo y se va igual.
import { useRef } from 'react';
import { IconCerrar, IconNovedadPregunta } from '../../lib/icons.js';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import { cuandoEnFraseDelChat, diaDeMensaje, hoyDelChat, nombreDeAutor } from '../../lib/chat.js';
import { sinMiNombre } from '../../lib/chat-para-mi.js';

export default function SinRespuesta({ pregunta, estado, onIr, onQuitar }) {
  const montado = useMontadoAlSalir(Boolean(pregunta), 220);
  const ultima = useRef(null);
  if (pregunta) ultima.current = pregunta;
  if (!montado || !ultima.current) return null;
  const p = ultima.current;
  const nombres = p.de.map((id) => nombreDeAutor({ autorId: id }, estado).split(/\s+/)[0]);
  const quienes = nombres.length > 2 ? `${nombres.length} personas` : nombres.join(' y ');
  return (
    <div className="chat-sin-respuesta" data-sale={pregunta ? undefined : ''} inert={pregunta ? undefined : true}>
      <div>
        <div className="chat-sin-respuesta-caja">
          <button type="button" className="chat-sin-respuesta-ir" onClick={() => onIr(p.id)}>
            <IconNovedadPregunta size={18} aria-hidden="true" />
            <span>
              <strong>Sin respuesta de {quienes}, {cuandoEnFraseDelChat(diaDeMensaje(p.en), hoyDelChat())}</strong>
              <span>{sinMiNombre(p.texto, p.de[0]).replace(/\s+/g, ' ')}</span>
            </span>
          </button>
          <button type="button" className="chat-accion" aria-label="Quitar" onClick={() => onQuitar(p.id)}><IconCerrar size={16} aria-hidden="true" /></button>
        </div>
      </div>
    </div>
  );
}
