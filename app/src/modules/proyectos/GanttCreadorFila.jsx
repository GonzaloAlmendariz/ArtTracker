// Fila creadora del modo «Construir»: se escribe el nombre a la izquierda y la
// barra fantasma muestra, sobre los días, dónde quedará. También se puede
// dibujar arrastrando sobre la pista. Enter crea; la fila queda lista para la
// siguiente.
import { useEffect, useRef, useState } from 'react';
import { fmtCorto } from '../../lib/domain.js';
import { IconAgregar } from '../../lib/icons.js';
import { colorPintado } from '../../lib/colorProyecto.js';

const TEXTOS = {
  fase: { placeholder: 'Nueva fase', etiqueta: (destino) => `Nueva fase del proyecto${destino.contexto ? ` ${destino.contexto}` : ''}` },
  macro: { placeholder: 'Nueva macro', etiqueta: (destino) => `Nueva macro en la fase ${destino.contexto ?? ''}` },
  micro: { placeholder: 'Nueva micro', etiqueta: (destino) => `Nueva micro de la macro ${destino.contexto ?? ''}` },
};

export default function GanttCreadorFila({
  personas, onElegirPersona, destino, pColor, activo, texto, previa, dibujando, enfocar, onFocoAtendido,
  onActivar, onEscribir, onCrear, onLimpiar, onTab, onFlecha, onSalir, onIniciarDibujo, onEscribiendo, recortar,
}) {
  const inputRef = useRef(null);
  const fantasmaRef = useRef(null);
  const personaRef = useRef(null);
  const [conFoco, setConFoco] = useState(false);
  useEffect(() => {
    if (!enfocar) return;
    inputRef.current?.focus();
    onFocoAtendido?.();
  }, [enfocar]); // eslint-disable-line react-hooks/exhaustive-deps

  const textos = TEXTOS[destino.tipo];
  const visible = activo && previa && (conFoco || texto || dibujando || previa.dibujado);
  const pos = visible ? recortar(previa.fechas.inicio, previa.fechas.fin) : null;
  const span = pos ? pos.fin - pos.ini + 1 : 0;
  const fueraDeVista = activo && previa && (conFoco || texto) && !pos;

  // La barra fantasma siempre a la vista: si la fecha sugerida queda fuera de
  // la parte visible, el cronograma se desplaza hasta ella (no al dibujar).
  useEffect(() => {
    const fantasma = fantasmaRef.current;
    const scroll = fantasma?.closest('.gantt-scroll');
    if (!fantasma || !scroll || dibujando) return;
    const etiqueta = scroll.querySelector('.gantt-label')?.getBoundingClientRect().width ?? 0;
    const caja = scroll.getBoundingClientRect();
    const barra = fantasma.getBoundingClientRect();
    const izquierdaVisible = caja.left + etiqueta;
    if (barra.left >= izquierdaVisible && barra.right + 160 <= caja.right) return;
    const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    scroll.scrollBy({ left: barra.left - izquierdaVisible - (caja.width - etiqueta) / 4, behavior: reducido ? 'auto' : 'smooth' });
  }, [pos?.ini, pos?.fin, activo]); // eslint-disable-line react-hooks/exhaustive-deps

  // La mención que no se reconoció se resuelve junto a la barra.
  const elegirPersona = activo && previa?.mencionSinPersona && destino.tipo !== 'fase' && (
    <select ref={personaRef} className="gantt-creador-persona" value="" aria-label={`"${previa.mencionSinPersona}" no está en el equipo. Elegir persona`}
      onChange={(e) => { onElegirPersona(e.target.value); inputRef.current?.focus(); }}>
      <option value="" disabled>Elegir persona</option>
      {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
    </select>
  );

  const alTeclear = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!onCrear() && previa?.mencionSinPersona) personaRef.current?.focus();
    } else if (e.key === 'Tab') {
      if (onTab(e.shiftKey)) e.preventDefault();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (onFlecha(e.key === 'ArrowUp' ? -1 : 1)) e.preventDefault();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (texto || previa?.dibujado) onLimpiar();
      else { inputRef.current?.blur(); onSalir?.(); }
    }
  };

  return (
    <div className={`gantt-row is-creador es-${destino.tipo} ${activo ? 'is-activo' : ''}`.trim()} style={{ '--p-color': colorPintado(pColor) }}>
      <div className="gantt-label">
        {destino.tipo !== 'fase' && <span className="gantt-indent" aria-hidden="true" />}
        {destino.tipo === 'micro' && <span className="gantt-indent" aria-hidden="true" />}
        <IconAgregar className="gantt-creador-icono" aria-hidden="true" />
        <input ref={inputRef} className="gantt-creador-input" type="text"
          value={texto}
          placeholder={textos.placeholder}
          aria-label={textos.etiqueta(destino)}
          aria-describedby="gantt-construir-ayuda"
          onFocus={() => { setConFoco(true); onEscribiendo?.(true); onActivar(); }}
          onBlur={() => { setConFoco(false); onEscribiendo?.(false); }}
          onChange={(e) => { if (!activo) onActivar(); onEscribir(e.target.value); }}
          onKeyDown={alTeclear} />
      </div>
      <div className="gantt-track es-dibujable" onPointerDown={(e) => onIniciarDibujo(e, destino)}>
        {pos && (
          <div ref={fantasmaRef} className={`gantt-pieza is-fantasma is-${destino.tipo === 'fase' ? 'etapa' : destino.tipo}`} style={{ '--col': pos.ini, '--span': span }} aria-hidden={elegirPersona ? undefined : true}>
            <div className={`gantt-barra is-fantasma is-${destino.tipo === 'fase' ? 'etapa' : destino.tipo}`}>
              {previa.responsable && destino.tipo !== 'fase' && <span className="gantt-avatar">{previa.responsable.iniciales}</span>}
            </div>
            <span className="gantt-fantasma-texto">
              <strong className={previa.nombre ? '' : 'is-vacio'}>{previa.nombre || 'Escribe el nombre'}</strong>
              <span className="tnum">{fmtCorto(previa.fechas.inicio)} al {fmtCorto(previa.fechas.fin)}</span>
              <span className="tnum">{previa.habiles} {previa.habiles === 1 ? 'día hábil' : 'días hábiles'}</span>
              {elegirPersona || (previa.aviso && <em>{previa.aviso}</em>)}
            </span>
          </div>
        )}
        {fueraDeVista && (
          <span className="gantt-fantasma-fuera" aria-live="polite">
            Irá del {fmtCorto(previa.fechas.inicio)} al {fmtCorto(previa.fechas.fin)}, fuera de las fechas visibles {elegirPersona}
          </span>
        )}
      </div>
    </div>
  );
}
