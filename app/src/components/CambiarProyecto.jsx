import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import IconoProyecto from './IconoProyecto.jsx';
import { IconCerrar, IconDesplegar, IconProyectos } from '../lib/icons.js';
import { cambiarDeProyecto, detalleDeProyecto } from '../lib/barra-telefono.js';
import { hoyISO } from '../lib/domain.js';
import './cambiar-proyecto.css';

// Los proyectos de la app y cómo pasar de uno a otro (el mismo objeto que
// reciben la C del riel y el panel del teléfono).
export const ProyectosContext = createContext(null);

// Fila de un proyecto en el teléfono: la usan el panel lateral y la hoja que
// se abre desde el nombre del proyecto.
export function FilaProyecto({ proyecto, actual = false, onElegir }) {
  const detalle = detalleDeProyecto(proyecto, hoyISO());
  return (
    <button
      type="button"
      className={`panel-lateral-fila ${actual ? 'is-actual' : ''}`.trim()}
      aria-current={actual ? 'true' : undefined}
      onClick={onElegir}
    >
      <span className="panel-lateral-icono"><IconoProyecto proyecto={proyecto} size="estandar" /></span>
      <span className="panel-lateral-texto">
        <strong>{proyecto.nombre}</strong>
        {detalle && <small className="tnum">{detalle}</small>}
      </span>
    </button>
  );
}

// En el teléfono el nombre del proyecto es el botón para cambiarlo: abre una
// hoja desde abajo, al alcance del pulgar, con el abierto arriba y los demás
// en «Cambiar a» (la opción A que Gonzalo eligió el 22 dic 2026). Se conserva
// la sección que se estaba viendo.
export default function BotonProyecto({ proyecto }) {
  const objeto = useContext(ProyectosContext);
  const navigate = useNavigate();
  const [abierta, setAbierta] = useState(false);
  const dialogoRef = useRef(null);
  useEffect(() => {
    const d = dialogoRef.current;
    if (abierta && d && !d.open) d.showModal?.();
    else if (!abierta && d?.open) d.close();
  }, [abierta]);

  const { otros } = cambiarDeProyecto({ ...objeto, proyecto });
  const cerrarY = (accion) => () => { setAbierta(false); accion?.(); };
  return (
    <>
      <button
        type="button"
        className="proyecto-boton"
        aria-haspopup="dialog"
        aria-expanded={abierta}
        aria-label={`${proyecto.nombre}. Cambiar de proyecto`}
        onClick={() => setAbierta(true)}
      >
        <IconoProyecto proyecto={proyecto} size="estandar" />
        <span className="proyecto-boton-texto">
          <strong>{proyecto.nombre}</strong>
          {proyecto.codigo && <small className="tnum">{proyecto.codigo}</small>}
        </span>
        <IconDesplegar className="proyecto-boton-flecha" aria-hidden="true" />
      </button>
      <dialog
        ref={dialogoRef}
        className="hoja-proyectos"
        aria-label="Cambiar de proyecto"
        onClose={() => setAbierta(false)}
        onClick={(e) => { if (e.target === e.currentTarget) setAbierta(false); }}
      >
        {abierta && (
          <div className="hoja-proyectos-cuerpo">
            <div className="hoja-proyectos-abierto">
              <FilaProyecto proyecto={proyecto} actual onElegir={cerrarY()} />
              <button type="button" className="barra-superior-boton" aria-label="Cerrar" onClick={cerrarY()}>
                <IconCerrar aria-hidden="true" />
              </button>
            </div>
            <div className="hoja-proyectos-lista">
              {otros.length > 0 && <h3>Cambiar a</h3>}
              {otros.map((p) => (
                <FilaProyecto key={p.id} proyecto={p} onElegir={cerrarY(() => objeto.onSeleccionar(p.id))} />
              ))}
              <button type="button" className="panel-lateral-fila hoja-proyectos-todos" onClick={cerrarY(() => navigate('/panorama/vista-general'))}>
                <span className="panel-lateral-icono"><IconProyectos aria-hidden="true" /></span>
                <span className="panel-lateral-texto"><strong>Todos los proyectos</strong></span>
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
