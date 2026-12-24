// Cómo va un proyecto para la reunión: su estado según el plan y qué respondió
// cada persona del equipo a la pregunta de la semana. Lo que alguien contó con
// dudas o trabado se lee en "Por conversar"; aquí se ve quién respondió y quién
// falta.
import { IconActual, IconAyuda, IconHecha, IconPausar, IconRiesgo } from '../lib/icons.js';
import { RESPUESTA_SEMANA_LABEL } from '../lib/pregunta-semanal.js';
import { Avatar } from './ui.jsx';
import './como-va.css';

const ICONO_DE_SALUD = { bien: IconHecha, atento: IconAyuda, riesgo: IconRiesgo, pausa: IconPausar };
const ICONO_DE_RESPUESTA = { bien: IconActual, dudas: IconAyuda, trabada: IconRiesgo };

export default function ComoVa({ salud, equipo, porId }) {
  const Icono = salud ? ICONO_DE_SALUD[salud.tono] : null;
  const personas = [...(equipo?.respuestas ?? []), ...(equipo?.faltan ?? []).map((personaId) => ({ personaId, estado: null }))]
    .map((r) => ({ ...r, persona: porId(r.personaId) })).filter((r) => r.persona)
    // Cada quien en su sitio: al llegar una respuesta solo cambia su marca.
    .sort((a, b) => a.persona.nombre.localeCompare(b.persona.nombre, 'es'));
  if (!salud && !personas.length) return null;
  return (
    <div className="cva">
      {salud && <span className="cva-estado" data-tono={salud.tono} title={salud.principal ?? undefined}><Icono aria-hidden="true" />{salud.texto}</span>}
      {personas.length > 0 && (
        <ul aria-label="Respuestas del equipo">
          {personas.map(({ persona, estado }) => {
            const dicho = `${persona.nombre}: ${estado ? RESPUESTA_SEMANA_LABEL[estado].toLocaleLowerCase('es') : 'sin responder'}`;
            const Marca = ICONO_DE_RESPUESTA[estado] ?? IconActual;
            return (
              <li key={persona.id} data-respuesta={estado ?? 'falta'}>
                <span className="sr-only">{dicho}</span>
                <span aria-hidden="true"><Avatar resp={persona} title={dicho} /><i><Marca /></i></span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
