// Selector de hora de toda la app (L2: reemplaza el campo de hora del
// sistema). Un globo con la lista de horas cada media hora y, debajo, un
// campo para escribir otra como salga («930», «2 pm»); en el celular es una hoja inferior,
// como el selector de fecha. Un toque en una hora la usa y cierra.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import { useMontadoAlSalir } from '../lib/use-montado-al-salir.js';
import { horaLegible, horasDeLista, leerHora } from '../lib/selector-hora.js';
import { IconDesplegar, IconHora } from '../lib/icons.js';
import './selector-fecha.css';
import './selector-hora.css';

function Panel({ valor, min, paso, desde, hasta, permiteVaciar, onUsar, onCerrar }) {
  const [escrito, setEscrito] = useState('');
  const listaRef = useRef(null);
  const horas = useMemo(() => horasDeLista({ desde, hasta, paso, actual: valor }), [desde, hasta, paso, valor]);
  const leida = leerHora(escrito);
  const fueraDeMin = (h) => Boolean(min && h <= min);
  useEffect(() => {
    // Enfoca la hora elegida (o la primera posible) y la deja a la vista.
    const lista = listaRef.current;
    const marcada = lista?.querySelector('[aria-selected="true"]') ?? lista?.querySelector('button:not(:disabled)');
    marcada?.scrollIntoView?.({ block: 'center' });
    marcada?.focus?.({ preventScroll: true });
  }, []);
  const moverFoco = (event) => {
    const botones = [...(listaRef.current?.querySelectorAll('button:not(:disabled)') ?? [])];
    const i = botones.indexOf(document.activeElement);
    const salto = { ArrowDown: 3, ArrowUp: -3, ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!salto || i < 0) return;
    event.preventDefault();
    botones[Math.max(0, Math.min(botones.length - 1, i + salto))]?.focus();
  };
  return (
    // Escape cierra solo el globo, no el formulario que lo contiene.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div className="sh-panel" onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCerrar(); } }}>
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div className="sh-lista" role="listbox" aria-label="Horas" ref={listaRef} onKeyDown={moverFoco}>
        {horas.map((h) => (
          <button key={h} type="button" role="option" className="sh-hora tnum" aria-selected={h === valor}
            disabled={fueraDeMin(h)} onClick={() => onUsar(h)}>
            {horaLegible(h)}
          </button>
        ))}
      </div>
      <label className="sh-escribir">
        <span>Otra hora</span>
        <input
          className="input tnum"
          inputMode="text"
          placeholder="9:30, 930 o 2 pm"
          value={escrito}
          aria-invalid={Boolean(escrito && (!leida || fueraDeMin(leida))) || undefined}
          onChange={(event) => setEscrito(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              if (leida && !fueraDeMin(leida)) onUsar(leida);
            }
          }}
        />
        {escrito && (!leida || fueraDeMin(leida)) && (
          <small className="sh-lectura" data-error>
            {leida ? `Tiene que ser después de ${horaLegible(min)}` : 'No reconozco esa hora'}
          </small>
        )}
      </label>
      {/* Con el dedo no hay un Enter a la vista: la hora escrita se usa tocándola. */}
      {leida && !fueraDeMin(leida) && (
        <button type="button" className="sh-usar tnum" onClick={() => onUsar(leida)}>Usar {horaLegible(leida)}</button>
      )}
      {permiteVaciar && valor && <button type="button" className="sf-quitar sh-quitar" onClick={() => onUsar(null)}>Quitar la hora</button>}
    </div>
  );
}

export default function SelectorHora({
  valor = null, onCambio, etiqueta = 'Hora', id, min = null, paso = 30, desde = '06:00', hasta = '22:00',
  isDisabled = false, permiteVaciar = false, invalido = false, className = '', describedBy, placeholder = 'Elegir hora',
}) {
  const [abierto, setAbierto] = useState(false);
  const montado = useMontadoAlSalir(abierto);
  const botonRef = useRef(null);
  const vacio = !valor;
  return (
    <Popover
      isOpen={abierto}
      onOpenChange={setAbierto}
      isEnabled={!isDisabled}
      placement="below"
      alignment="start"
      label={etiqueta}
      closeButtonLabel="Cerrar"
      className="sf-popover sh-popover"
      content={montado ? (
        <Panel
          valor={valor || null} min={min} paso={paso} desde={desde} hasta={hasta} permiteVaciar={permiteVaciar}
          onUsar={(v) => {
            onCambio?.(v);
            setAbierto(false);
            botonRef.current?.dispatchEvent(new Event('input', { bubbles: true }));
          }}
          onCerrar={() => setAbierto(false)}
        />
      ) : <span />}
    >
      {(trigger) => (
        <button
          {...trigger}
          ref={(el) => { trigger.ref(el); botonRef.current = el; }}
          id={id}
          type="button"
          className={`sf-disparador sh-disparador ${className}`.trim()}
          data-vacio={vacio || undefined}
          disabled={isDisabled}
          aria-label={`${etiqueta}: ${vacio ? 'sin hora' : horaLegible(valor)}`}
          aria-invalid={invalido || undefined}
          aria-describedby={describedBy}
        >
          <span className="sf-disparador-ico" aria-hidden="true"><IconHora /></span>
          <span className="sf-disparador-texto"><b className="tnum">{vacio ? placeholder : horaLegible(valor)}</b></span>
          <IconDesplegar className="sf-disparador-chev" aria-hidden="true" />
        </button>
      )}
    </Popover>
  );
}
