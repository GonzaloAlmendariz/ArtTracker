// Días y horario de trabajo (tanda 6). `EditorJornada` edita una jornada (los
// días como botones que se marcan, y la hora de entrada y de salida); sirve
// para la jornada del espacio, en Ajustes, y para la de cada persona, en su
// ficha. Un plazo que cae en un día que la persona no trabaja se marca al
// crearlo (lib/jornada.js).
import { Switch } from '@astryxdesign/core/Switch';
import SelectorHora from './SelectorHora.jsx';
import { DIAS_INICIAL, ORDEN_DIAS, guardarJornadaPersona, jornadaDe, jornadaDelEspacio, textoJornada } from '../lib/jornada.js';
import { DIAS_LARGOS } from '../lib/selector-fecha.js';
import './jornada.css';

export function EditorJornada({ jornada, onCambio, etiqueta = 'Días de trabajo' }) {
  const alternar = (dia) => {
    const dias = jornada.dias.includes(dia) ? jornada.dias.filter((d) => d !== dia) : [...jornada.dias, dia];
    onCambio({ ...jornada, dias });
  };
  return (
    <div className="jornada-editor">
      <div className="jornada-dias" role="group" aria-label={etiqueta}>
        {ORDEN_DIAS.map((dia) => (
          <button key={dia} type="button" className="jornada-dia" aria-pressed={jornada.dias.includes(dia)}
            aria-label={DIAS_LARGOS[dia]} title={DIAS_LARGOS[dia]} onClick={() => alternar(dia)}>
            {DIAS_INICIAL[dia]}
          </button>
        ))}
      </div>
      <div className="jornada-horas">
        <span className="jornada-hora"><span>Entra</span>
          <SelectorHora etiqueta="Hora de entrada" valor={jornada.inicio} onCambio={(inicio) => inicio && onCambio({ ...jornada, inicio })} />
        </span>
        <span className="jornada-hora"><span>Sale</span>
          <SelectorHora etiqueta="Hora de salida" valor={jornada.fin} min={jornada.inicio}
            onCambio={(fin) => fin && onCambio({ ...jornada, fin })} />
        </span>
      </div>
    </div>
  );
}

// En la ficha de una persona: usa la jornada del equipo o la suya.
export default function JornadaPersona({ data, mutate, persona }) {
  const jornada = jornadaDe(data, persona.id);
  const delEquipo = jornadaDelEspacio(data);
  return (
    <fieldset className="jornada-persona">
      <legend>Días y horario</legend>
      <Switch
        label="Tiene su propio horario"
        value={jornada.propia}
        onChange={(propia) => mutate(guardarJornadaPersona(persona.id, propia ? delEquipo : null))}
      />
      {jornada.propia
        ? <EditorJornada jornada={jornada} etiqueta={`Días que trabaja ${persona.nombre}`}
            onCambio={(siguiente) => mutate(guardarJornadaPersona(persona.id, siguiente))} />
        : <p className="jornada-texto">Como el equipo: {textoJornada(delEquipo).replace(/^./, (c) => c.toLowerCase())}.</p>}
      <p className="jornada-nota">Un plazo suyo que caiga en un día que no trabaja se marca al crearlo.</p>
    </fieldset>
  );
}
