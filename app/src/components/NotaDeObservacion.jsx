// Una línea que se anota bajo una observación: qué cambió, en palabras de quien
// la corrigió, o qué falta, si se resolvió en parte (dueño, 25 dic 2026). Se lee
// y se cambia con su lápiz. Enter o salir del campo la guarda; Escape la deja
// como estaba. Un texto que no se pudo guardar sigue en el campo.
import { useEffect, useId, useRef, useState } from 'react';
import { IconButton } from './ui.jsx';
import { IconEditar } from '../lib/icons.js';
import { empiezaPorFalta } from '../lib/devolucion.js';
import { MAX_RESPUESTA } from '../lib/revision.js';
import { useGuardarAlSalir } from './useGuardarAlSalir.js';
import './nota-de-observacion.css';

// "Falta el cuadro" no se lee "Falta: Falta el cuadro".
const repiteRotulo = (rotulo, valor) => rotulo === 'Falta:' && empiezaPorFalta(valor);

// `escribiendo`: el campo está abierto; `onEscribir(abrir)` lo abre o lo cierra.
export default function NotaDeObservacion({ rotulo, valor = '', numero, ejemplo, escribiendo, onEscribir, onGuardar = null }) {
  const id = useId();
  const campo = useRef(null);
  const [texto, setTexto] = useState(valor);
  const cerrado = useRef(false);
  useEffect(() => {
    if (!escribiendo) return;
    cerrado.current = false;
    setTexto(valor);
    campo.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escribiendo]);
  const limpio = texto.replace(/\s+/g, ' ').trim();
  useGuardarAlSalir(escribiendo && onGuardar && limpio !== valor
    ? () => { if (!cerrado.current) { cerrado.current = true; void onGuardar(limpio); } } : null);
  if (!escribiendo) {
    if (!valor) return null;
    return (
      <div className="nota-observacion">
        <span>{!repiteRotulo(rotulo, valor) && <strong>{rotulo} </strong>}{valor}</span>
        {onGuardar && <IconButton label={`Cambiar "${rotulo}" de la observación ${numero}`} tooltip="Cambiar" Icon={IconEditar} onClick={() => onEscribir(true)} />}
      </div>
    );
  }
  const guardar = async () => {
    if (cerrado.current) return;
    cerrado.current = true;
    if (limpio !== valor && await onGuardar(limpio) === false) { cerrado.current = false; return; }
    onEscribir(false);
  };
  return (
    <div className="nota-observacion" data-escribiendo="">
      <label htmlFor={id}>{rotulo}</label>
      <span className="nota-observacion-campo" data-texto={texto || ejemplo}>
        <textarea ref={campo} id={id} rows={1} value={texto} maxLength={MAX_RESPUESTA} placeholder={ejemplo} enterKeyHint="done"
          onChange={(e) => setTexto(e.target.value.replace(/\n/g, ' '))} onBlur={guardar}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); void guardar(); }
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrado.current = true; onEscribir(false); }
          }} />
      </span>
    </div>
  );
}
