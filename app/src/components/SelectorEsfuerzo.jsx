// Selector de esfuerzo del 1 al 10: una regleta de diez celdas que se llenan
// con el color de su banda (liviano, normal, exigente, intenso). El 5 es una
// jornada normal; cada nivel suma o resta una quinta parte de día.
//
// `variante="regleta"` la muestra entera (formularios); `variante="chip"` la
// resume en un botón que abre la regleta en un globo (filas e inspectores).
// El cambio se aplica al momento: no hay nada que confirmar.
import { useRef, useState } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import { useMontadoAlSalir } from '../lib/use-montado-al-salir.js';
import { ESFUERZO_MAX, ESFUERZO_MIN, ESFUERZO_NORMAL, factorDeEsfuerzo } from '../lib/domain.js';
import { IconDesplegar } from '../lib/icons.js';
import './selector-esfuerzo.css';

export const NOMBRES_ESFUERZO = ['', 'Mínimo', 'Muy liviano', 'Liviano', 'Algo liviano', 'Normal', 'Algo exigente', 'Exigente', 'Muy exigente', 'Intenso', 'Máximo'];
const NIVELES = Array.from({ length: ESFUERZO_MAX }, (_, i) => i + 1);

// La banda da el color: verde agua hasta lo liviano, el primario en lo
// normal, ámbar al exigir y rojo en lo intenso.
export const bandaDeEsfuerzo = (n) => (n <= 2 ? 'muy-liviano' : n <= 4 ? 'liviano' : n === ESFUERZO_NORMAL ? 'normal' : n <= 7 ? 'exigente' : 'intenso');
export function lecturaDeEsfuerzo(n) {
  if (n === ESFUERZO_NORMAL) return 'Cada día cuenta como un día normal';
  const factor = String(Math.round(factorDeEsfuerzo(n) * 10) / 10).replace('.', ',');
  return `Cada día cuenta como ${factor} días en la carga`;
}

export function Regleta({ valor, onCambio, etiqueta = 'Nivel de esfuerzo', autoFocus = false }) {
  const ref = useRef(null);
  const n = valor ?? ESFUERZO_NORMAL;
  const [arrastre, setArrastre] = useState(false);
  const desdePunto = (x) => {
    const r = ref.current.getBoundingClientRect();
    return Math.max(ESFUERZO_MIN, Math.min(ESFUERZO_MAX, Math.ceil(((x - r.left) / r.width) * ESFUERZO_MAX)));
  };
  // Cuenta como lo escrito en un formulario: Esc pregunta antes de descartar.
  const fijar = (nuevo) => {
    if (nuevo === valor) return;
    onCambio?.(nuevo);
    ref.current?.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const teclado = (event) => {
    const mapa = { ArrowRight: n + 1, ArrowUp: n + 1, ArrowLeft: n - 1, ArrowDown: n - 1, Home: ESFUERZO_MIN, End: ESFUERZO_MAX };
    let nuevo = mapa[event.key];
    if (/^[0-9]$/.test(event.key)) nuevo = event.key === '0' ? 10 : Number(event.key);
    if (nuevo === undefined) return;
    event.preventDefault();
    fijar(Math.max(ESFUERZO_MIN, Math.min(ESFUERZO_MAX, nuevo)));
  };
  return (
    <div className="se-regleta-bloque">
      <div
        ref={(el) => { ref.current = el; if (el && autoFocus) requestAnimationFrame(() => el.focus()); }}
        className="se-regleta"
        data-banda={bandaDeEsfuerzo(n)}
        role="slider"
        tabIndex={0}
        aria-label={etiqueta}
        aria-valuemin={ESFUERZO_MIN}
        aria-valuemax={ESFUERZO_MAX}
        aria-valuenow={n}
        aria-valuetext={`${n}, ${NOMBRES_ESFUERZO[n]}. ${lecturaDeEsfuerzo(n)}`}
        onKeyDown={teclado}
        onPointerDown={(event) => { setArrastre(true); event.currentTarget.setPointerCapture(event.pointerId); fijar(desdePunto(event.clientX)); }}
        onPointerMove={(event) => { if (arrastre) fijar(desdePunto(event.clientX)); }}
        onPointerUp={() => setArrastre(false)}
        onPointerCancel={() => setArrastre(false)}
      >
        {NIVELES.map((paso) => (
          <span key={paso} className="se-celda" data-lleno={paso <= n || undefined} data-actual={paso === n || undefined}>{paso}</span>
        ))}
      </div>
      <div className="se-regleta-pie" aria-hidden="true">
        <span>Liviano</span><span data-normal>Normal</span><span>Máximo</span>
      </div>
    </div>
  );
}

export function LecturaEsfuerzo({ valor }) {
  const n = valor ?? ESFUERZO_NORMAL;
  return (
    <div className="se-lectura" data-banda={bandaDeEsfuerzo(n)}>
      <span className="se-lectura-num tnum">{n}</span>
      <span className="se-lectura-nombre">{NOMBRES_ESFUERZO[n]}</span>
      <span className="se-lectura-factor">{lecturaDeEsfuerzo(n)}</span>
    </div>
  );
}

export default function SelectorEsfuerzo({ valor = null, onCambio, variante = 'chip', etiqueta = 'Esfuerzo', vacio = 'Elegir', isDisabled = false }) {
  const [abierto, setAbierto] = useState(false);
  const montado = useMontadoAlSalir(abierto);
  if (variante === 'regleta') {
    return (
      <div className="se-completo">
        <LecturaEsfuerzo valor={valor} />
        <Regleta valor={valor} onCambio={onCambio} etiqueta={etiqueta} />
      </div>
    );
  }
  const n = valor;
  return (
    <Popover
      isOpen={abierto}
      onOpenChange={setAbierto}
      isEnabled={!isDisabled}
      placement="below"
      alignment="start"
      label={etiqueta}
      closeButtonLabel="Cerrar esfuerzo"
      className="se-popover"
      content={montado ? (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions
        <div className="se-globo" onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); setAbierto(false); } }}>
          <LecturaEsfuerzo valor={n} />
          <Regleta valor={n} onCambio={onCambio} etiqueta={etiqueta} autoFocus />
        </div>
      ) : <span />}
    >
      {(trigger) => (
        <button
          {...trigger}
          type="button"
          className="se-chip"
          data-banda={n ? bandaDeEsfuerzo(n) : undefined}
          data-vacio={!n || undefined}
          disabled={isDisabled}
          aria-label={n ? `${etiqueta}: ${n} de 10, ${NOMBRES_ESFUERZO[n]}` : `${etiqueta}: ${vacio}`}
        >
          <span className="se-mini" aria-hidden="true">
            {NIVELES.map((paso) => <i key={paso} data-lleno={(n && paso <= n) || undefined} />)}
          </span>
          <span className="se-chip-texto">{n ? <><b className="tnum">{n}</b> {NOMBRES_ESFUERZO[n]}</> : vacio}</span>
          <IconDesplegar className="se-chip-chev" aria-hidden="true" />
        </button>
      )}
    </Popover>
  );
}
