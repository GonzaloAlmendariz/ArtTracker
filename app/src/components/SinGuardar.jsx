// "Cambios sin guardar", con "Guardar" y "Descartar": lo escrito en una fila que
// se dejó a medias al abrir otra, contraer o cambiar de pestaña.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { sinGuardar } from '../lib/sin-guardar.js';
import MotivoCambioDialog from '../modules/proyectos/MotivoCambioDialog.jsx';
import './sin-guardar.css';

export default function AvisoSinGuardar() {
  const pendientes = useSyncExternalStore(sinGuardar.escuchar, sinGuardar.leer);
  const [motivo, setMotivo] = useState(null);
  const hay = pendientes.length > 0;
  useEffect(() => {
    if (!hay) return undefined;
    const alIrse = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', alIrse);
    return () => window.removeEventListener('beforeunload', alIrse);
  }, [hay]);
  return (
    <>
      {hay && (
        <div className="sin-guardar" role="region" aria-label="Cambios sin guardar">
          {pendientes.map((p) => (
            <div key={p.clave} role="status">
              <span><b>Cambios sin guardar</b><small>{p.nombre}</small></span>
              <button type="button" className="btn-cta" disabled={p.falta || undefined}
                onClick={() => { sinGuardar.quitar(p.clave); p.guardar(p.borrador, { pedirMotivo: setMotivo }); }}>Guardar</button>
              <button type="button" className="btn-ghost" onClick={() => sinGuardar.quitar(p.clave)}>Descartar</button>
            </div>
          ))}
        </div>
      )}
      {motivo && (
        <MotivoCambioDialog nombre={motivo.nombre}
          onClose={() => { motivo.alCancelar(); setMotivo(null); }}
          onGuardar={(texto) => { motivo.alGuardar(texto); setMotivo(null); }} />
      )}
    </>
  );
}

// Para quien edita: si se cierra sin guardar ni cancelar y había cambios, lo
// escrito queda preguntando. `pendiente`: null si no hay nada que perder.
export function useSinGuardar(clave, pendiente) {
  const ultimo = useRef(null);
  useLayoutEffect(() => { ultimo.current = pendiente; });
  useEffect(() => {
    sinGuardar.quitar(clave);
    return () => { if (ultimo.current) sinGuardar.dejar({ clave, ...ultimo.current }); };
  }, [clave]);
  return () => { ultimo.current = null; };
}
