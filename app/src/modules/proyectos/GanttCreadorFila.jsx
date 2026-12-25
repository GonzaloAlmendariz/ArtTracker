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
  // Escribir corta el desplazamiento suave a medio camino: se vuelve a intentar
  // hasta que la barra esté a la vista, salvo que la persona se mueva a otra parte.
  // Al crear queda vacía y ya propone la siguiente fecha: se va ahí al escribirla,
  // para que lo recién creado no salga de la vista.
  const activaAntes = useRef(false);
  useEffect(() => {
    const scroll = fantasmaRef.current?.closest('.gantt-scroll');
    const recienActiva = activo && !activaAntes.current;
    activaAntes.current = activo;
    if (!scroll || dibujando || (!texto && !recienActiva)) return undefined;
    let intentos = 0;
    let antes = null;
    const mostrar = () => {
      // Todavía en camino: no se interrumpe.
      if (scroll.scrollLeft !== antes) antes = scroll.scrollLeft;
      else if (llevarALaVista() || (intentos += 1) > 5) soltar();
    };
    const reloj = window.setInterval(mostrar, 120);
    const soltar = () => {
      window.clearInterval(reloj);
      for (const gesto of ['wheel', 'pointerdown', 'touchmove']) scroll.removeEventListener(gesto, soltar);
    };
    for (const gesto of ['wheel', 'pointerdown', 'touchmove']) scroll.addEventListener(gesto, soltar, { passive: true });
    llevarALaVista();
    return soltar;
  }, [pos?.ini, pos?.fin, activo, texto]); // eslint-disable-line react-hooks/exhaustive-deps
  const llevarALaVista = () => {
    const fantasma = fantasmaRef.current;
    const scroll = fantasma?.closest('.gantt-scroll');
    if (!fantasma || !scroll) return true;
    const etiqueta = scroll.querySelector('.gantt-label')?.getBoundingClientRect().width ?? 0;
    const caja = scroll.getBoundingClientRect();
    const barra = fantasma.getBoundingClientRect();
    const izquierdaVisible = caja.left + etiqueta;
    // Con su texto al costado, si cabe junto con ella.
    const texto = fantasma.querySelector('.gantt-fantasma-texto')?.getBoundingClientRect().width ?? 0;
    const ancho = barra.width + texto + 16;
    if (barra.left >= izquierdaVisible && barra.left + Math.min(ancho, caja.width - etiqueta) <= caja.right + 1) return true;
    const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    scroll.scrollBy({ left: barra.left - izquierdaVisible - Math.max(0, Math.min((caja.width - etiqueta) / 4, caja.width - etiqueta - ancho)), behavior: reducido ? 'auto' : 'smooth' });
    return false;
  };

  // La mención que no se reconoció se resuelve junto a la barra.
  const elegirPersona = activo && previa?.mencionSinPersona && destino.tipo !== 'fase' && (
    <select ref={personaRef} className="gantt-creador-persona" value="" aria-label={`"${previa.mencionSinPersona}" no está en el equipo. Elegir persona`}
      onChange={(e) => { onElegirPersona(e.target.value); inputRef.current?.focus(); }}>
      <option value="" disabled>Elegir persona</option>
      {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
    </select>
  );

  // Dos personas podrían hacerla: la que va puesta y la otra, a un toque.
  const conOtra = activo && previa?.otra && (
    <button type="button" className="gantt-creador-otra" onPointerDown={(e) => e.stopPropagation()}
      onClick={() => { onElegirPersona(previa.otra.id); inputRef.current?.focus(); }}>Cambiar a {previa.otra.nombre.split(' ')[0]}</button>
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
          <div ref={fantasmaRef} className={`gantt-pieza is-fantasma is-${destino.tipo === 'fase' ? 'etapa' : destino.tipo}`} style={{ '--col': pos.ini, '--span': span }} aria-hidden={elegirPersona || conOtra ? undefined : true}>
            <div className={`gantt-barra is-fantasma is-${destino.tipo === 'fase' ? 'etapa' : destino.tipo}`}>
              {previa.responsable && destino.tipo !== 'fase' && <span className="gantt-avatar">{previa.responsable.iniciales}</span>}
            </div>
            <span className="gantt-fantasma-texto">
              <strong className={previa.nombre ? '' : 'is-vacio'}>{previa.nombre || 'Escribe el nombre'}</strong>
              <span className="tnum">{fmtCorto(previa.fechas.inicio)} al {fmtCorto(previa.fechas.fin)}</span>
              {elegirPersona || (previa.aviso ? <em>{previa.aviso}</em>
                : <span className="tnum">{previa.habiles} {previa.habiles === 1 ? 'día hábil' : 'días hábiles'}</span>)}
              {conOtra}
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
