// Lo que el dueño escribe al devolver un producto (dueño, 22 dic 2026): un
// mensaje opcional y, aparte, la lista de observaciones. Cada una es un
// enunciado con su detalle opcional debajo. Tras la última siempre espera la
// siguiente, a la vista; Enter pasa a ella y una vacía no cuenta. Un mensaje
// pegado entero se reparte solo (lib/devolucion.js): el pie lo dice y deja
// dejarlo como estaba. La usan el panel de revisión del entregable y Panorama ›
// Por revisar.
import { useEffect, useId, useRef, useState } from 'react';
import { IconCerrar } from '../lib/icons.js';
import { MAX_DETALLE, MAX_ENUNCIADO, MAX_MENSAJE, enunciadoYDetalle, repartirDevolucion } from '../lib/devolucion.js';
import './editor-observaciones.css';

const VACIA = Object.freeze({ texto: '', detalle: '' });
const escrita = (o) => Boolean(o.texto.trim() || o.detalle.trim());
const contar = (n) => (n === 1 ? '1 observación' : `${n} observaciones`);

// La copia del texto da el alto: Safari anterior a 26 no ajusta el campo solo.
const Campo = ({ refCampo, className = '', value, ...resto }) => (
  <span className={`observaciones-texto ${className}`} data-texto={value || resto.placeholder}>
    <textarea ref={refCampo} rows={1} value={value} {...resto} />
  </span>
);

export default function EditorObservaciones({ value, onChange, autoFocus = false }) {
  const { mensaje, observaciones } = value;
  const id = useId();
  const enunciados = useRef([]);
  const detalles = useRef([]);
  const enfocar = useRef(null);
  const saludo = useRef(null);
  // La observación en la que se escribe muestra el campo de su detalle. Sigue a
  // los campos, no al foco: al pulsar un botón nada se mueve bajo el dedo.
  const [activa, setActiva] = useState(0);
  // Lo último que se repartió al pegar, para poder dejarlo como estaba.
  const [pegado, setPegado] = useState(null);
  useEffect(() => { if (autoFocus) saludo.current?.focus(); }, [autoFocus]);
  useEffect(() => {
    if (enfocar.current == null) return;
    const campo = enunciados.current[enfocar.current];
    campo?.focus();
    campo?.setSelectionRange(campo.value.length, campo.value.length); // Safari lo deja al inicio
    enfocar.current = null;
  });
  // La que espera debajo no está en `observaciones` hasta que se escribe en ella.
  const filas = observaciones.length === 1 || escrita(observaciones.at(-1)) ? [...observaciones, VACIA] : observaciones;
  const guardar = (cambios) => { setPegado(null); onChange({ ...value, ...cambios }); };
  const cambiar = (indice, cambio) => guardar({
    observaciones: filas.map((o, i) => (i === indice ? { ...o, ...cambio } : o)).slice(0, Math.max(observaciones.length, indice + 1)),
  });
  const siguiente = (indice) => {
    if (!escrita(filas[indice])) return;
    if (indice + 1 < filas.length && !escrita(filas[indice + 1])) { enunciados.current[indice + 1]?.focus(); return; }
    enfocar.current = indice + 1;
    guardar({ observaciones: [...filas.slice(0, indice + 1), VACIA, ...filas.slice(indice + 1)] });
  };
  const quitar = (indice) => {
    if (indice >= observaciones.length) { enunciados.current[indice - 1]?.focus(); return; } // la que espera
    enfocar.current = Math.max(0, indice - 1);
    guardar({ observaciones: observaciones.length > 1 ? observaciones.filter((_, i) => i !== indice) : [VACIA] });
  };
  // `indice` null: se pegó en el mensaje.
  const pegar = (evento, indice) => {
    const texto = evento.clipboardData?.getData('text/plain')?.trim();
    if (!texto?.includes('\n')) return; // una sola línea se pega como siempre
    if (indice === null && mensaje.trim()) return;
    const partes = repartirDevolucion(texto);
    if (!partes.observaciones.length) return;
    evento.preventDefault();
    const antes = indice === null ? observaciones.filter(escrita) : filas.slice(0, indice);
    const aqui = indice !== null && escrita(filas[indice]) ? [filas[indice]] : [];
    const despues = indice === null ? [] : filas.slice(indice + 1).filter(escrita);
    const unir = (...textos) => textos.filter((t) => t.trim()).join('\n');
    const sinSeparar = indice === null
      ? { mensaje: texto, observaciones }
      : { mensaje, observaciones: [...antes, ...aqui, enunciadoYDetalle(texto), ...despues] };
    const cabe = indice === null ? texto.length <= MAX_MENSAJE : enunciadoYDetalle(texto).detalle.length <= MAX_DETALLE;
    setPegado({ conMensaje: Boolean(partes.mensaje), cuantas: partes.observaciones.length, sinSeparar: cabe ? sinSeparar : null });
    enfocar.current = antes.length + aqui.length + partes.observaciones.length - 1;
    onChange({ mensaje: unir(mensaje, partes.mensaje), observaciones: [...antes, ...aqui, ...partes.observaciones, ...despues] });
  };
  const noSeparar = () => { onChange(pegado.sinSeparar); setPegado(null); };
  const escritas = observaciones.filter(escrita).length;
  return (
    <div className="devolucion-editor">
      <label className="micro-label" htmlFor={`${id}-mensaje`}>Mensaje (opcional)</label>
      <div className="observaciones-editor observaciones-mensaje">
        <Campo refCampo={(nodo) => { saludo.current = nodo; }} id={`${id}-mensaje`} value={mensaje} maxLength={MAX_MENSAJE} placeholder="Un saludo o un comentario general"
          onPaste={(evento) => pegar(evento, null)} onChange={(evento) => guardar({ mensaje: evento.target.value })} />
      </div>
      <span className="micro-label" id={`${id}-lista`}>Observaciones</span>
      <div className="observaciones-editor">
        <ol aria-labelledby={`${id}-lista`}>
          {filas.map((o, indice) => (
            // eslint-disable-next-line react/no-array-index-key
            <li key={indice} data-vacia={!escrita(o) || undefined}>
              <span className="observaciones-n tnum" aria-hidden="true">{indice + 1}</span>
              <div className="observaciones-campos">
                <Campo
                  refCampo={(nodo) => { enunciados.current[indice] = nodo; }}
                  className="observaciones-enunciado"
                  enterKeyHint="next"
                  maxLength={MAX_ENUNCIADO}
                  value={o.texto}
                  aria-label={`Observación ${indice + 1}`}
                  placeholder={indice === 0 ? 'Primera observación' : 'Otra observación'}
                  onFocus={() => setActiva(indice)}
                  onPaste={(evento) => pegar(evento, indice)}
                  onChange={(evento) => cambiar(indice, { texto: evento.target.value.replace(/\n/g, ' ') })}
                  onKeyDown={(evento) => {
                    // ⌘↵ / Ctrl+↵ es «guardar» en el diálogo (DialogoFormulario): no agrega fila.
                    if (evento.key === 'Enter' && !evento.metaKey && !evento.ctrlKey) {
                      evento.preventDefault();
                      if (evento.shiftKey) detalles.current[indice]?.focus(); else siguiente(indice);
                    }
                    if (evento.key === 'Backspace' && !escrita(o) && indice > 0) { evento.preventDefault(); quitar(indice); }
                  }}
                />
                {(o.detalle || (activa === indice && escrita(o))) && (
                  <Campo
                    refCampo={(nodo) => { detalles.current[indice] = nodo; }}
                    className="observaciones-detalle"
                    maxLength={MAX_DETALLE}
                    value={o.detalle}
                    aria-label={`Detalle de la observación ${indice + 1}`}
                    placeholder="Detalle (opcional)"
                    onFocus={() => setActiva(indice)}
                    onChange={(evento) => cambiar(indice, { detalle: evento.target.value })}
                    onKeyDown={(evento) => {
                      if (evento.key === 'Backspace' && !o.detalle) { evento.preventDefault(); enunciados.current[indice]?.focus(); }
                    }}
                  />
                )}
                {o.deRonda && <small className="observaciones-de-ronda">De la ronda {o.deRonda}</small>}
              </div>
              {escrita(o) && (
                <button type="button" className="observaciones-quitar" aria-label={`Quitar la observación ${indice + 1}`} onClick={() => quitar(indice)}>
                  <IconCerrar aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ol>
        {(pegado || escritas > 1) && (
          <div className="observaciones-pie">
            <small aria-live="polite">
              {pegado ? `Se separó en ${pegado.conMensaje ? 'mensaje y ' : ''}${contar(pegado.cuantas)}` : contar(escritas)}
            </small>
            {pegado?.sinSeparar && <button type="button" className="observaciones-unir" onClick={noSeparar}>No separar</button>}
          </div>
        )}
      </div>
    </div>
  );
}
