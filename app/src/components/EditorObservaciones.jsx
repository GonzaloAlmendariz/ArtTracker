// Lo que el dueño escribe al devolver un producto (dueño, 22 dic 2026): un
// mensaje opcional y, aparte, la lista de observaciones. Cada una es un
// enunciado con su detalle opcional debajo. Tras la última siempre espera la
// siguiente, a la vista; Enter pasa a ella y una vacía no cuenta. Un mensaje
// pegado entero se reparte solo (lib/devolucion.js): el pie lo dice y deja
// dejarlo como estaba. Se ordenan arrastrando o con las flechas, y el menú de
// cada una la pasa a detalle de la anterior o la suma a la pauta. `terminar`
// (lib/ayudas-al-devolver.js) da en gris lo que falta del nombre empezado: Tab o
// un toque lo escribe. La usan el panel de revisión del entregable y Panorama ›
// Por revisar.
import { useEffect, useId, useRef, useState } from 'react';
import MenuMas from './MenuMas.jsx';
import Reacomodo from './Reacomodo.jsx';
import { IconAgregar, IconArrastrar, IconCerrar, IconUnirDetalle } from '../lib/icons.js';
import { mitadDeFila, reordenar } from '../lib/orden-arrastre.js';
import { pasarADetalle } from '../lib/ayudas-al-devolver.js';
import { MAX_DETALLE, MAX_ENUNCIADO, MAX_MENSAJE, enunciadoYDetalle, repartirDevolucion } from '../lib/devolucion.js';
import './editor-observaciones.css';

const VACIA = Object.freeze({ texto: '', detalle: '' });
const escrita = (o) => Boolean(o.texto.trim() || o.detalle.trim());
const contar = (n) => (n === 1 ? '1 observación' : `${n} observaciones`);

// La copia del texto da el alto: Safari anterior a 26 no ajusta el campo solo.
function Campo({ refCampo, className = '', value, terminar = null, onKeyDown, onFocus, ...resto }) {
  const [alFinal, setAlFinal] = useState(false);
  const mirar = (evento) => {
    const campo = evento.target;
    setAlFinal(campo.ownerDocument.activeElement === campo && campo.selectionStart === campo.value.length && campo.selectionEnd === campo.value.length);
  };
  const gris = terminar && alFinal ? terminar(value) : '';
  const aceptar = () => resto.onChange({ target: { value: `${value}${gris}` } });
  return (
    <span className={`observaciones-texto ${className}`} data-texto={`${value}${gris}` || resto.placeholder}>
      <textarea ref={refCampo} rows={1} value={value} {...resto}
        onFocus={(evento) => { mirar(evento); onFocus?.(evento); }}
        onSelect={mirar} onKeyUp={mirar} onBlur={() => setAlFinal(false)}
        onKeyDown={(evento) => {
          if (gris && evento.key === 'Tab' && !evento.shiftKey) { evento.preventDefault(); aceptar(); return; }
          onKeyDown?.(evento);
        }} />
      {gris && (
        <span className="observaciones-gris">
          <span aria-hidden="true">{value}</span>
          {/* Sin quitarle el foco al campo: se sigue escribiendo. */}
          <button type="button" tabIndex={-1} aria-label={`Completar: ${gris}`} onPointerDown={(evento) => evento.preventDefault()} onMouseDown={(evento) => evento.preventDefault()} onClick={aceptar}>
            {gris}<kbd aria-hidden="true">Tab</kbd>
          </button>
        </span>
      )}
    </span>
  );
}

export default function EditorObservaciones({ value, onChange, autoFocus = false, terminar = null, pauta = null }) {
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
  // Lo último que se movió o se quitó, para deshacerlo desde el pie.
  const [cambiado, setCambiado] = useState(null); // { texto, deshacer }
  const lista = useRef(null);
  const [arrastre, setArrastre] = useState(null); // { indice, orden }
  const ordenVisto = useRef('');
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
  const guardar = (cambios) => { setPegado(null); setCambiado(null); onChange({ ...value, ...cambios }); };
  const cambiar = (indice, cambio) => guardar({
    observaciones: filas.map((o, i) => (i === indice ? { ...o, ...cambio } : o)).slice(0, Math.max(observaciones.length, indice + 1)),
  });
  const siguiente = (indice) => {
    if (!escrita(filas[indice])) return;
    if (indice + 1 < filas.length && !escrita(filas[indice + 1])) { enunciados.current[indice + 1]?.focus(); return; }
    enfocar.current = indice + 1;
    guardar({ observaciones: [...filas.slice(0, indice + 1), VACIA, ...filas.slice(indice + 1)] });
  };
  const conDeshacer = (texto, siguientes) => { guardar({ observaciones: siguientes }); setCambiado({ texto, deshacer: () => onChange(value) }); };
  const quitar = (indice) => {
    if (indice >= observaciones.length) { enunciados.current[indice - 1]?.focus(); return; } // la que espera
    enfocar.current = Math.max(0, indice - 1);
    const quedan = observaciones.length > 1 ? observaciones.filter((_, i) => i !== indice) : [VACIA];
    if (escrita(observaciones[indice])) conDeshacer(`Se quitó la ${indice + 1}`, quedan);
    else guardar({ observaciones: quedan });
  };
  const aDetalle = (indice) => {
    enfocar.current = indice - 1;
    conDeshacer(`Pasó a detalle de la ${indice}`, pasarADetalle(observaciones, indice));
  };
  // Se ordenan solo las escritas: la que espera va siempre al final.
  const movibles = observaciones.map((_, i) => i).filter((i) => escrita(observaciones[i]));
  const ordenar = (orden) => {
    const vacias = observaciones.filter((o) => !escrita(o));
    guardar({ observaciones: [...orden.map((i) => observaciones[i]), ...vacias] });
    setActiva(-1);
  };
  const mover = (indice, salto) => {
    const destino = movibles[movibles.indexOf(indice) + salto];
    if (destino === undefined) return;
    ordenar(reordenar(movibles, indice, destino, salto < 0 ? 'antes' : 'despues'));
    requestAnimationFrame(() => lista.current?.querySelectorAll('.observaciones-agarre')[movibles.indexOf(destino)]?.focus());
  };
  const agarrar = (evento, indice) => {
    if (evento.button > 0 || movibles.length < 2) return;
    const agarre = evento.currentTarget;
    const puntero = evento.pointerId;
    let orden = movibles;
    let ultima = 0;
    const mueve = (e) => {
      if (e.pointerId !== puntero || e.timeStamp - ultima < 120) return; // mientras las demás se deslizan
      const fila = [...(lista.current?.querySelectorAll('li[data-pieza]') ?? [])].find((li) => {
        const { top, bottom } = li.getBoundingClientRect();
        return e.clientY >= top && e.clientY <= bottom;
      });
      const sobre = Number(fila?.dataset.pieza);
      if (!fila || sobre === indice || !orden.includes(sobre)) return;
      const siguiente = reordenar(orden, indice, sobre, mitadDeFila(e.clientY, fila.getBoundingClientRect()));
      if (siguiente.join() === orden.join()) return;
      orden = siguiente;
      ultima = e.timeStamp;
      setArrastre({ indice, orden });
    };
    const termina = (e) => {
      if (e.pointerId !== puntero) return;
      window.removeEventListener('pointermove', mueve);
      window.removeEventListener('pointerup', termina);
      window.removeEventListener('pointercancel', termina);
      const { top, bottom } = lista.current?.getBoundingClientRect() ?? {};
      const fuera = !(e.clientY >= top - 40 && e.clientY <= bottom + 40);
      setArrastre(null);
      if (e.type === 'pointerup' && !fuera && orden.join() !== movibles.join()) ordenar(orden);
    };
    window.addEventListener('pointermove', mueve);
    window.addEventListener('pointerup', termina);
    window.addEventListener('pointercancel', termina);
    agarre.focus({ preventScroll: true });
    setArrastre({ indice, orden });
  };
  const visibles = arrastre ? [...arrastre.orden, ...filas.map((_, i) => i).filter((i) => !arrastre.orden.includes(i))] : filas.map((_, i) => i);
  // Al soltar, cada una ya está donde se la dejó: solo se desliza al arrastrar.
  if (arrastre) ordenVisto.current = arrastre.orden.join();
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
    setCambiado(null);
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
        <Reacomodo clave={ordenVisto.current} raiz={lista} piezas="li" />
        <ol ref={lista} aria-labelledby={`${id}-lista`}>
          {visibles.map((indice, lugar) => {
            const o = filas[indice];
            const texto = o.texto.trim();
            return (
            <li key={indice} data-pieza={indice} data-vacia={!escrita(o) || undefined} data-arrastrando={arrastre?.indice === indice || undefined}>
              {escrita(o) && movibles.length > 1 ? (
                <button type="button" className="observaciones-agarre" aria-label={`Mover la observación ${lugar + 1}. Flechas arriba y abajo`}
                  onPointerDown={(evento) => agarrar(evento, indice)}
                  onKeyDown={(evento) => {
                    if (evento.key !== 'ArrowUp' && evento.key !== 'ArrowDown') return;
                    evento.preventDefault();
                    mover(indice, evento.key === 'ArrowUp' ? -1 : 1);
                  }}>
                  <IconArrastrar aria-hidden="true" />
                </button>
              ) : <span />}
              <span className="observaciones-n tnum" aria-hidden="true">{lugar + 1}</span>
              <div className="observaciones-campos">
                <Campo
                  refCampo={(nodo) => { enunciados.current[indice] = nodo; }}
                  className="observaciones-enunciado"
                  terminar={terminar}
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
                    terminar={terminar}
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
                <span className="observaciones-menu">
                  <MenuMas label={`Más acciones para la observación ${lugar + 1}`} items={[
                    ...(indice > 0 && pasarADetalle(observaciones, indice) ? [{ label: `Pasar a detalle de la ${indice}`, icon: <IconUnirDetalle aria-hidden="true" />, onClick: () => aDetalle(indice) }] : []),
                    ...(pauta?.cabe(texto) ? [{ label: `Agregar a la pauta de "${pauta.nombre}"`, icon: <IconAgregar aria-hidden="true" />, onClick: () => { const quitarla = pauta.agregar(texto); setPegado(null); setCambiado({ texto: `Agregada a la pauta de "${pauta.nombre}"`, deshacer: quitarla }); } }] : []),
                    { label: 'Quitar', icon: <IconCerrar aria-hidden="true" />, onClick: () => quitar(indice) },
                  ]} />
                </span>
              )}
            </li>
            );
          })}
        </ol>
        {(pegado || cambiado || escritas > 1) && (
          <div className="observaciones-pie">
            <small aria-live="polite">
              {pegado ? `Se separó en ${pegado.conMensaje ? 'mensaje y ' : ''}${contar(pegado.cuantas)}` : cambiado ? cambiado.texto : contar(escritas)}
            </small>
            {pegado?.sinSeparar && <button type="button" className="observaciones-unir" onClick={noSeparar}>No separar</button>}
            {!pegado && cambiado && <button type="button" className="observaciones-unir" onClick={() => { cambiado.deshacer(); setCambiado(null); }}>Deshacer</button>}
          </div>
        )}
      </div>
    </div>
  );
}
