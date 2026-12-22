// Quién hace una actividad, junto a su barra del cronograma: su avatar (el
// que dibujó en el chat o, si no tiene, sus iniciales sobre un tono propio) y
// su nombre corto. Reemplaza al «· Nombre» del 18 dic, que se leía como un
// adorno y no como una persona.
import { usePixelesDe } from '../../components/pixeles-de-persona.js';
import { DibujoPixeles } from '../chat/Avatar.jsx';
import { tonoDePersona } from '../../lib/tono-persona.js';

export default function PersonaGantt({ persona }) {
  const px = usePixelesDe()(persona.id);
  return (
    <span className="gantt-persona" style={{ '--persona-tono': tonoDePersona(persona.indice ?? 0) }}>
      {px
        ? <span className="gantt-persona-cara es-dibujo"><DibujoPixeles px={px} /></span>
        : <span className="gantt-persona-cara">{persona.iniciales}</span>}
      <span className="gantt-persona-nombre">{persona.corto}</span>
    </span>
  );
}
