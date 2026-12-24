// Quién hace una actividad, junto a su barra del cronograma: su avatar (el
// que dibujó en el chat o, si no tiene, sus iniciales sobre un tono propio) y
// su nombre corto. Reemplaza al «· Nombre» del 18 dic, que se leía como un
// adorno y no como una persona.
import { usePixelesDe } from '../../components/pixeles-de-persona.js';
import { DibujoPixeles } from '../chat/Avatar.jsx';
import { fmtCorto, hoyISO } from '../../lib/domain.js';
import { IconHecha } from '../../lib/icons.js';
import { tonoDePersona } from '../../lib/tono-persona.js';

function Cara({ persona }) {
  const px = usePixelesDe()(persona.id);
  return px
    ? <span className="gantt-persona-cara es-dibujo"><DibujoPixeles px={px} /></span>
    : <span className="gantt-persona-cara">{persona.iniciales}</span>;
}

// A quién se espera: su avatar antes de la barra, unido por una línea que se
// llena cuando termina lo suyo. Si el inicio de la barra queda fuera de la
// vista, el avatar se queda en el borde. Al tocarlo se abre el detalle.
export function EsperaA({ persona, antes, alAbrir }) {
  if (!persona) return null;
  const texto = `Espera a "${antes.nombre}", ${persona.nombre}. ${antes.hecha ? 'Terminada' : antes.fin < hoyISO() ? `${fmtCorto(antes.fin)}, sin terminar` : `Termina el ${fmtCorto(antes.fin)}`}`;
  return (
    <span className="gantt-espera-riel">
      <button type="button" className="gantt-espera-a" data-hecha={antes.hecha || undefined} style={{ '--persona-tono': tonoDePersona(persona.indice ?? 0) }}
        aria-label={texto} title={texto} onClick={(e) => alAbrir(e.currentTarget)}>
        <Cara persona={persona} />
        {antes.hecha && <IconHecha className="gantt-espera-a-visto" aria-hidden="true" />}
        <i aria-hidden="true" />
      </button>
    </span>
  );
}

export default function PersonaGantt({ persona }) {
  return (
    <span className="gantt-persona" style={{ '--persona-tono': tonoDePersona(persona.indice ?? 0) }}>
      <Cara persona={persona} />
      {persona.otras?.length === 1 && <span className="gantt-persona-otra" style={{ '--persona-tono': tonoDePersona(persona.otras[0].indice ?? 0) }}><Cara persona={persona.otras[0]} /></span>}
      <span className="gantt-persona-nombre">{persona.corto}</span>
    </span>
  );
}
