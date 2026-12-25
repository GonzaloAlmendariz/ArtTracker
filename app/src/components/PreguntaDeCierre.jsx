// La pregunta de lo vencido, en su fila: se hizo ese día, otro día o todavía
// no. Las tres pesan lo mismo y la respuesta se puede deshacer.
import { useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import AppDateField from './AppDateField.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { COLECCIONES_OPERACION } from '../lib/deshacer.js';
import { addDays, esDiaHabil, feriadosSet, fmtCorto } from '../lib/domain.js';
import { claveDePregunta, responderCierre } from '../lib/pregunta-de-cierre.js';
import { useStoreOpcional } from '../lib/store.jsx';
import './pregunta-de-cierre.css';

// `conFecha`: dice cuándo vencía, si la fila no lo muestra.
export default function PreguntaDeCierre({ pregunta, hoy, mutate, alDescartar, conFecha = false }) {
  const toast = useToast();
  const data = useStoreOpcional()?.data;
  const [otroDia, setOtroDia] = useState(null);
  const clave = claveDePregunta(pregunta);
  const eligiendo = otroDia?.clave === clave;
  const responder = (dia) => {
    setOtroDia(null);
    aplicarConDeshacer({
      toast, mutate, colecciones: COLECCIONES_OPERACION, uniqueID: 'pregunta-de-cierre',
      cambio: responderCierre(pregunta, dia, hoy),
      mensaje: `"${pregunta.nombre}" ${pregunta.tipo === 'entregable' ? 'se entregó' : 'se hizo'} el ${fmtCorto(dia)}`,
    });
  };
  const feriados = feriadosSet(data);
  const sinTrabajo = eligiendo && otroDia.fecha && !esDiaHabil(otroDia.fecha, feriados);
  const ultimoDeTrabajo = () => { let dia = hoy; while (!esDiaHabil(dia, feriados)) dia = addDays(dia, -1); return dia; };
  return (
    <div className="pregunta-cierre" role="group" aria-label={pregunta.pregunta}>
      <span className="tnum">{conFecha && `Vencía el ${fmtCorto(pregunta.fecha)}. `}<b>{pregunta.pregunta}</b></span>
      {eligiendo ? (
        <span className="pregunta-cierre-opciones">
          <AppDateField label="Día" value={otroDia.fecha} max={hoy} permiteVaciar={false} onChange={(fecha) => setOtroDia({ clave, fecha })} />
          <button type="button" className="btn-ghost" disabled={!otroDia.fecha || sinTrabajo} onClick={() => responder(otroDia.fecha)}>Guardar</button>
          <button type="button" className="btn-quiet" onClick={() => setOtroDia(null)}>Cancelar</button>
          {sinTrabajo && <small role="status">Ese día no se trabaja</small>}
        </span>
      ) : (
        <span className="pregunta-cierre-opciones">
          <button type="button" className="btn-ghost tnum" onClick={() => responder(pregunta.fecha)}>Sí, el {fmtCorto(pregunta.fecha)}</button>
          <button type="button" className="btn-ghost" onClick={() => setOtroDia({ clave, fecha: ultimoDeTrabajo() })}>Otro día</button>
          <button type="button" className="btn-ghost" onClick={() => alDescartar(clave)}>Todavía no</button>
        </span>
      )}
    </div>
  );
}
