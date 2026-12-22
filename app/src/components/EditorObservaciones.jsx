// Lo que el dueño observa al devolver un producto, punto por punto (dueño,
// 2 oct 2026: «lista de observaciones»). Cada observación es un campo y debajo de
// la última siempre espera el siguiente, a la vista (dueño, 22 dic 2026); Enter
// pasa a él y uno vacío no cuenta. Al pegar un mensaje de varios párrafos, cada
// uno queda como una observación: el pie lo dice y deja unirlas. La usan el panel
// de revisión del entregable y Panorama › Por revisar.
import { useEffect, useRef, useState } from 'react';
import { IconCerrar } from '../lib/icons.js';
import { lineasDeObservaciones, MAX_TEXTO_OBSERVADO, partirObservacion } from '../lib/revision.js';
import './editor-observaciones.css';

export default function EditorObservaciones({ value, onChange, autoFocus = false }) {
  const campos = useRef([]);
  const enfocar = useRef(autoFocus ? 0 : null);
  useEffect(() => {
    if (enfocar.current == null) return;
    const campo = campos.current[enfocar.current];
    campo?.focus();
    campo?.setSelectionRange(campo.value.length, campo.value.length); // Safari lo deja al inicio
    enfocar.current = null;
  });
  // Lo último que se pegó repartido, para poder dejarlo en una sola.
  const [pegado, setPegado] = useState(null);
  // El campo que espera debajo no está en `value` hasta que se escribe en él.
  const filas = value.length === 1 || value.at(-1).trim() ? [...value, ''] : value;
  const cambiar = (indice, texto) => {
    setPegado(null);
    onChange(filas.map((item, i) => (i === indice ? texto : item)).slice(0, Math.max(value.length, indice + 1)));
  };
  const siguiente = (indice) => {
    if (!filas[indice].trim()) return;
    if (indice + 1 < filas.length && !filas[indice + 1].trim()) { campos.current[indice + 1]?.focus(); return; }
    setPegado(null);
    enfocar.current = indice + 1;
    onChange([...filas.slice(0, indice + 1), '', ...filas.slice(indice + 1)]);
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
    const antes = filas.slice(0, indice);
    const despues = filas.slice(indice + 1).filter((texto) => texto.trim());
    const junta = lineas.join('\n');
    setPegado({ cuantas: partes.length, indice, unida: junta.length <= MAX_TEXTO_OBSERVADO ? [...antes, junta, ...despues] : null });
    onChange([...antes, ...partes, ...despues]);
  };
  const unir = () => {
    enfocar.current = pegado.indice;
    onChange(pegado.unida);
    setPegado(null);
  };
  const quitar = (indice) => {
    if (indice >= value.length) { campos.current[indice - 1]?.focus(); return; } // el que espera
    setPegado(null);
    enfocar.current = Math.max(0, indice - 1);
    onChange(value.length > 1 ? value.filter((_, i) => i !== indice) : ['']);
  };
  const escritas = value.filter((texto) => texto.trim()).length;
  return (
    <div className="observaciones-editor">
      <ol>
        {filas.map((texto, indice) => (
          // eslint-disable-next-line react/no-array-index-key
          <li key={indice} data-vacia={!texto.trim() || undefined}>
            <span className="observaciones-n tnum" aria-hidden="true">{indice + 1}</span>
            {/* La copia del texto da el alto: Safari anterior a 26 no ajusta el campo solo. */}
            <span className="observaciones-texto" data-texto={texto}>
              <textarea
                ref={(nodo) => { campos.current[indice] = nodo; }}
                rows={1}
                enterKeyHint="next"
                maxLength={MAX_TEXTO_OBSERVADO}
                onPaste={(evento) => pegar(evento, indice)}
                value={texto}
                aria-label={`Observación ${indice + 1}`}
                placeholder={indice === 0 ? 'Primera observación' : 'Otra observación'}
                onChange={(evento) => cambiar(indice, evento.target.value)}
                onKeyDown={(evento) => {
                  // ⌘↵ / Ctrl+↵ es «guardar» en el diálogo (DialogoFormulario): no agrega fila.
                  if (evento.key === 'Enter' && !evento.shiftKey && !evento.metaKey && !evento.ctrlKey) { evento.preventDefault(); siguiente(indice); }
                  if (evento.key === 'Backspace' && !texto && indice > 0) { evento.preventDefault(); quitar(indice); }
                }}
              />
            </span>
            {texto.trim() && (
              <button type="button" className="observaciones-quitar" aria-label={`Quitar la observación ${indice + 1}`} onClick={() => quitar(indice)}>
                <IconCerrar aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ol>
      {(pegado || escritas > 1) && (
        <div className="observaciones-pie">
          <small aria-live="polite">{pegado ? `Se separó en ${pegado.cuantas} observaciones` : `${escritas} observaciones`}</small>
          {pegado?.unida && <button type="button" className="observaciones-unir" onClick={unir}>Dejar en una sola</button>}
        </div>
      )}
    </div>
  );
}
