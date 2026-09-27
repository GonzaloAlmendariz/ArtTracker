import { ESTADO_LABEL, fmtCorto, fmtFechaHora } from '../lib/domain.js';
import { lineasDeHistorial } from '../lib/historial-actividad.js';
import './menciones-bitacora.css';

// «Cambios recientes» de una macro o micro (U31): lectura, sin editar. Las
// cinco últimas entradas y cuántas más hay.
const VISIBLES = 5;

export default function HistorialActividad({ data, actividad }) {
  const nombrePersona = (id) => (data.responsables ?? []).find((persona) => persona.id === id)?.nombre ?? 'alguien';
  const lineas = lineasDeHistorial(actividad, {
    nombrePersona,
    fmtFecha: (iso) => (iso ? fmtCorto(iso) : iso),
    estadoLabel: (estado) => (ESTADO_LABEL[estado] ?? estado ?? '—').toLocaleLowerCase('es'),
  });
  const restantes = lineas.length - VISIBLES;
  return (
    <section className="menciones-bitacora" aria-label={`Cambios recientes de ${actividad.nombre}`}>
      <span className="micro-label">Cambios recientes</span>
      {lineas.length === 0 ? (
        <p className="menciones-bitacora-vacio">Sin cambios registrados desde que se guarda el historial.</p>
      ) : (
        <ol className="menciones-bitacora-lista">
          {lineas.slice(0, VISIBLES).map((linea, indice) => (
            <li key={`${linea.cuando}-${indice}`}>
              <span>{linea.texto}</span>
              <small className="tnum">{fmtFechaHora(linea.cuando)}{linea.autor ? ` · ${linea.autor}` : ''}</small>
            </li>
          ))}
        </ol>
      )}
      {restantes > 0 && <small className="menciones-bitacora-mas">y {restantes} {restantes === 1 ? 'cambio anterior' : 'cambios anteriores'}</small>}
    </section>
  );
}
