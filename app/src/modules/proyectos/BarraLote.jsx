import { useState } from 'react';
import { ESFUERZO_ESCALA_TEXTO } from './barra-lote-textos.js';

// Barra de acciones en lote del Plan (U8). Aparece con el modo «Seleccionar»;
// cada acción pide su valor al lado y se aplica con un clic, con resumen y
// Deshacer (lo hace quien la usa). Cada botón apagado dice qué falta (U30).
export default function BarraLote({ cantidad, responsables, onAplicar, onLimpiar, onTerminar }) {
  const [responsableId, setResponsableId] = useState('');
  const [esfuerzo, setEsfuerzo] = useState('');
  const [dias, setDias] = useState('');
  const sinSeleccion = cantidad === 0;
  const motivo = (falta) => (sinSeleccion ? 'Marca al menos una fila' : falta);
  const diasValidos = Number.isInteger(Number(dias)) && Number(dias) !== 0 && dias !== '';
  return (
    <div className="acts-lote" role="toolbar" aria-label="Acciones en lote">
      <strong className="acts-lote-cuenta tnum" aria-live="polite">
        {cantidad === 0 ? 'Marca filas (Mayús + clic marca un tramo)' : `${cantidad} ${cantidad === 1 ? 'seleccionada' : 'seleccionadas'}`}
      </strong>
      <span className="acts-lote-accion">
        <label><span className="sr-only">Nuevo responsable</span>
          <select className="input" value={responsableId} onChange={(e) => setResponsableId(e.target.value)}>
            <option value="">Responsable…</option>
            {responsables.map((persona) => <option key={persona.id} value={persona.id}>{persona.nombre}</option>)}
          </select>
        </label>
        <button type="button" className="btn-ghost acts-mini" disabled={sinSeleccion || !responsableId}
          title={sinSeleccion || !responsableId ? motivo('Elige a la persona') : undefined}
          onClick={() => onAplicar({ tipo: 'responsable', responsableId })}>Asignar</button>
      </span>
      <span className="acts-lote-accion">
        <label><span className="sr-only">Nuevo esfuerzo</span>
          <select className="input" value={esfuerzo} onChange={(e) => setEsfuerzo(e.target.value)}>
            <option value="">Esfuerzo…</option>
            {ESFUERZO_ESCALA_TEXTO.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select>
        </label>
        <button type="button" className="btn-ghost acts-mini" disabled={sinSeleccion || !esfuerzo}
          title={sinSeleccion || !esfuerzo ? motivo('Elige el esfuerzo') : undefined}
          onClick={() => onAplicar({ tipo: 'esfuerzo', esfuerzo: Number(esfuerzo) })}>Aplicar</button>
      </span>
      <span className="acts-lote-accion">
        <label><span className="sr-only">Días a mover (negativo adelanta)</span>
          <input type="number" className="input tnum acts-lote-dias" step={1} min={-365} max={365} placeholder="± días"
            value={dias} onChange={(e) => setDias(e.target.value)} />
        </label>
        <button type="button" className="btn-ghost acts-mini" disabled={sinSeleccion || !diasValidos}
          title={sinSeleccion || !diasValidos ? motivo('Escribe cuántos días (negativo adelanta)') : undefined}
          onClick={() => onAplicar({ tipo: 'mover', dias: Number(dias) })}>Mover fechas</button>
      </span>
      <span className="acts-lote-fin">
        <button type="button" className="btn-ghost acts-mini" disabled={sinSeleccion} title={sinSeleccion ? 'No hay filas marcadas' : undefined} onClick={onLimpiar}>Desmarcar</button>
        <button type="button" className="btn-ghost acts-mini" onClick={onTerminar} aria-keyshortcuts="Escape">Terminar</button>
      </span>
    </div>
  );
}
