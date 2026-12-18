// Quién hace una actividad, junto a su barra del cronograma: su avatar (el
// que dibujó en el chat o, si no tiene, sus iniciales sobre un tono propio) y
// su nombre corto. Reemplaza al «· Nombre» del 18 dic, que se leía como un
// adorno y no como una persona.
import { useChat } from '../chat/chat-contexto.jsx';
import { avatarValido } from '../../lib/avatar-pixeles.js';
import { DibujoPixeles } from '../chat/Avatar.jsx';

// Tono por persona según su lugar en el equipo: ocho tonos bien separados,
// así dos personas seguidas nunca comparten color.
const TONOS = [250, 150, 30, 300, 195, 75, 345, 110];
export const tonoDePersona = (indice) => TONOS[Math.max(0, indice) % TONOS.length];

export default function PersonaGantt({ persona }) {
  const px = useChat()?.estado?.avatares?.[persona.id];
  return (
    <span className="gantt-persona" style={{ '--persona-tono': tonoDePersona(persona.indice ?? 0) }}>
      {avatarValido(px)
        ? <span className="gantt-persona-cara es-dibujo"><DibujoPixeles px={px} /></span>
        : <span className="gantt-persona-cara">{persona.iniciales}</span>}
      <span className="gantt-persona-nombre">{persona.corto}</span>
    </span>
  );
}
