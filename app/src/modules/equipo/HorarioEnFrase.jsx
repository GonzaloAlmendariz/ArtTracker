// Un horario distinto en una línea (25 dic 2026): "Hugo con exámenes del 11 al 15
// de enero". Debajo sale lo leído; lo que falta se pregunta y nada se guarda
// hasta "Guardar". El gris termina la palabra: Tab, o tocarlo, lo acepta.
import { useMemo, useRef, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { Capsula } from '../../components/Piezas.jsx';
import { feriadosSet, hoyISO } from '../../lib/domain.js';
import { leerHorario, registrosDeFrase, restoDePalabra, semanaDeFrase, textoDeDias } from '../../lib/horario-en-frase.js';
import { IconAlerta, IconCalendario } from '../../lib/icons.js';
import * as mut from '../../lib/mutators.js';
import { useMontadoAlSalir } from '../../lib/use-montado-al-salir.js';
import { iconoDeAusencia } from './piezas-equipo.jsx';
import './horario-en-frase.css';

const textoDeHoras = (h) => (h === 0 ? 'No trabaja' : h === 'media' ? 'Medio día' : `${h} h al día`);

export default function HorarioEnFrase({ data, mutate, personas, alGuardar }) {
  const toast = useToast();
  const campo = useRef(null);
  const [texto, setTexto] = useState('');
  const lo = useMemo(() => leerHorario(texto, { personas, hoy: hoyISO(), feriados: feriadosSet(data) }), [texto, personas, data]);
  // Con una sola palabra a medias todavía no hay nada que preguntar.
  const leido = lo && (lo.persona || lo.motivo || lo.tramos || lo.siempre) ? lo : null;
  const montada = useMontadoAlSalir(Boolean(leido), 240);
  const ultimo = useRef(null);
  if (leido) ultimo.current = leido;
  const x = leido ?? ultimo.current;
  const resto = restoDePalabra(texto, personas);
  const poner = (siguiente) => {
    setTexto(siguiente);
    campo.current?.focus({ preventScroll: true });
    requestAnimationFrame(() => campo.current?.setSelectionRange(siguiente.length, siguiente.length));
  };
  const listo = leido && !leido.pregunta && !leido.problema;
  const guardar = (e) => {
    e.preventDefault();
    if (!listo) return;
    const { semanas, habitual } = registrosDeFrase(data, leido);
    const cambio = habitual ? mut.setHorasHabituales(leido.persona.id, habitual.horas, habitual.libres)
      : (d) => semanas.reduce((previo, r) => mut.setDisponibilidadSemanal(r)(previo), d);
    aplicarConDeshacer({
      toast, mutate, cambio, colecciones: [habitual ? 'responsables' : 'disponibilidades'], uniqueID: 'horario-frase',
      mensaje: `${leido.persona.nombre}: ${[leido.motivo, textoDeHoras(leido.horas), textoDeDias(leido)].filter(Boolean).join(', ').toLowerCase()}`,
    });
    setTexto('');
    alGuardar?.(semanaDeFrase(leido));
  };
  return (
    <form className="hfr" onSubmit={guardar} aria-label="Agregar un horario distinto">
      <div className="hfr-linea">
        <input ref={campo} className="input" value={texto} autoComplete="off" enterKeyHint="done" aria-label="Persona, motivo y fechas"
          placeholder="Persona, motivo y fechas" onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Tab' && !e.shiftKey && resto) { e.preventDefault(); poner(`${texto}${resto} `); }
            if (e.key === 'Escape' && texto) { e.preventDefault(); e.stopPropagation(); setTexto(''); }
          }} />
        {resto && (
          <span className="hfr-gris" aria-hidden="true"><span>{texto}</span><button type="button" tabIndex={-1} onClick={() => poner(`${texto}${resto} `)}>{resto}<kbd>Tab</kbd></button></span>
        )}
      </div>
      {montada && x && (
        <div className="hfr-leido" data-sale={leido ? undefined : ''} inert={!leido}>
          <div>
            <div className="hfr-datos" aria-live="polite">
              {x.persona && <Capsula tipo="persona" persona={x.persona} />}
              {x.motivo && <Capsula Icon={iconoDeAusencia(x.motivo)}>{x.motivo}</Capsula>}
              {(x.tramos || x.siempre) && <Capsula tipo="fecha" Icon={IconCalendario}>{textoDeDias(x)}</Capsula>}
              {x.horas !== null && <Capsula>{textoDeHoras(x.horas)}</Capsula>}
              {listo && <button type="submit" className="btn-cta">Guardar</button>}
            </div>
            {x.problema ? <p className="hfr-problema" role="status"><IconAlerta aria-hidden="true" />{x.problema}</p> : x.pregunta && (
              <div className="hfr-pregunta" role="group" aria-label={x.pregunta.texto} key={x.pregunta.que}>
                <p>{x.pregunta.texto}</p>
                {x.pregunta.opciones.map((o) => (
                  <Capsula key={o.label} tipo={o.persona ? 'persona' : 'cosa'} persona={o.persona} onClick={() => poner(o.texto)}>{o.label}</Capsula>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </form>
  );
}
