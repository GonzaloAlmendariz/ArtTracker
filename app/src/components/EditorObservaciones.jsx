// Lo que el dueño observa al devolver un producto, punto por punto (dueño,
// 2 oct 2026: «lista de observaciones»). Cada observación es un campo; Enter
// agrega la siguiente y una vacía no cuenta. Al pegar un mensaje de varios
// párrafos, cada uno queda como una observación. La usan el panel de revisión del
// entregable y Panorama › Por revisar.
import { useEffect, useRef } from 'react';
import { IconAgregar, IconCerrar } from '../lib/icons.js';
import { lineasDeObservaciones, MAX_TEXTO_OBSERVADO, partirObservacion } from '../lib/revision.js';
import './editor-observaciones.css';

export default function EditorObservaciones({ value, onChange, autoFocus = false }) {
  const campos = useRef([]);
  const enfocar = useRef(autoFocus ? 0 : null);
  useEffect(() => {
    if (enfocar.current == null) return;
    campos.current[enfocar.current]?.focus();
    enfocar.current = null;
  });
  const cambiar = (indice, texto) => onChange(value.map((item, i) => (i === indice ? texto : item)));
  const agregar = (despues = value.length - 1) => {
    enfocar.current = despues + 1;
    onChange([...value.slice(0, despues + 1), '', ...value.slice(despues + 1)]);
  };
  const pegar = (evento, indice) => {
    const lineas = lineasDeObservaciones(evento.clipboardData?.getData('text/plain'));
    if (!lineas.length) return;
    const { value: actual, selectionStart: desde, selectionEnd: hasta } = evento.currentTarget;
    lineas[0] = actual.slice(0, desde) + lineas[0];
    lineas[lineas.length - 1] += actual.slice(hasta);
    const partes = lineas.flatMap(partirObservacion);
    if (partes.length < 2) return; // una sola observación se pega como siempre
    evento.preventDefault();
    enfocar.current = indice + partes.length - 1;
    onChange([...value.slice(0, indice), ...partes, ...value.slice(indice + 1)]);
  };
  const quitar = (indice) => {
    enfocar.current = Math.max(0, indice - 1);
    onChange(value.length > 1 ? value.filter((_, i) => i !== indice) : ['']);
  };
  const escritas = value.filter((texto) => texto.trim()).length;
  return (
    <div className="observaciones-editor">
      <ol>
        {value.map((texto, indice) => (
          // eslint-disable-next-line react/no-array-index-key
          <li key={indice} data-vacia={!texto.trim() || undefined}>
            <span className="observaciones-n tnum" aria-hidden="true">{indice + 1}</span>
            <textarea
              ref={(nodo) => { campos.current[indice] = nodo; }}
              rows={1}
              maxLength={MAX_TEXTO_OBSERVADO}
              onPaste={(evento) => pegar(evento, indice)}
              value={texto}
              aria-label={`Observación ${indice + 1}`}
              placeholder={indice === 0 ? 'Qué debe ajustarse' : 'Otra observación'}
              onChange={(evento) => cambiar(indice, evento.target.value)}
              onKeyDown={(evento) => {
                // ⌘↵ / Ctrl+↵ es «guardar» en el diálogo (DialogoFormulario): no agrega fila.
                if (evento.key === 'Enter' && !evento.shiftKey && !evento.metaKey && !evento.ctrlKey) { evento.preventDefault(); agregar(indice); }
                if (evento.key === 'Backspace' && !texto && value.length > 1) { evento.preventDefault(); quitar(indice); }
              }}
            />
            <button type="button" className="observaciones-quitar" aria-label={`Quitar la observación ${indice + 1}`} onClick={() => quitar(indice)}>
              <IconCerrar aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
      <div className="observaciones-pie">
        <button type="button" className="observaciones-agregar" onClick={() => agregar()}>
          <IconAgregar aria-hidden="true" /> Agregar observación
        </button>
        {escritas > 1 && <small>{escritas} observaciones</small>}
      </div>
    </div>
  );
}
