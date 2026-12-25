// El detalle de lo que se tocó, como hoja que sube desde abajo: en el teléfono
// y en el iPad de pie no cabe a un lado. Lo tocado sigue a la vista encima y la
// lista se puede seguir tocando. Se cierra con su botón, con Escape o
// arrastrándola hacia abajo.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { avisosEncima } from '../lib/avisos-encima.js';
import { useAtrasCierra } from './useAtrasCierra.js';
import './hoja-detalle.css';

const CIERRA_CON = 90; // px que hay que bajarla para que se cierre

// `clave`: cambia con lo que se muestra. `alSubir(borde)`: la hoja ya subió y
// cubre desde esa altura.
export default function HojaDetalle({ children, clave, saliendo = false, alSubir, alSalir, onClose }) {
  const hoja = useRef(null);
  const dedo = useRef(null);
  const [baja, setBaja] = useState(0);
  useLayoutEffect(() => {
    // En la capa de arriba: ningún contenedor la recorta ni la mueve.
    const el = hoja.current;
    if (el?.showPopover && !el.matches(':popover-open')) el.showPopover();
  }, []);
  useEffect(() => avisosEncima(), []);
  useAtrasCierra(!saliendo, onClose);
  const sube = useRef(alSubir);
  sube.current = alSubir;
  useEffect(() => {
    if (saliendo) return undefined;
    const cuadro = requestAnimationFrame(() => sube.current?.(window.innerHeight - (hoja.current?.offsetHeight ?? 0)));
    return () => cancelAnimationFrame(cuadro);
  }, [clave, saliendo]);

  const alAgarrar = (e) => {
    if (e.target.closest('button, a, input, select, textarea')) return;
    dedo.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const alArrastrar = (e) => { if (dedo.current != null) setBaja(Math.max(0, e.clientY - dedo.current)); };
  const alSoltar = () => {
    if (dedo.current == null) return;
    dedo.current = null;
    if (baja > CIERRA_CON) onClose();
    else setBaja(0);
  };
  return (
    <div ref={hoja} popover="manual" className="hoja-detalle" data-se-va={saliendo || undefined} data-arrastra={dedo.current != null || undefined}
      style={baja ? { '--baja': `${baja}px` } : undefined}
      onAnimationEnd={(e) => { if (saliendo && e.target === e.currentTarget) alSalir?.(); }}>
      <div className="hoja-detalle-asa" aria-hidden="true" onPointerDown={alAgarrar} onPointerMove={alArrastrar} onPointerUp={alSoltar} onPointerCancel={() => { dedo.current = null; setBaja(0); }} />
      {children}
    </div>
  );
}
