// Quién ya envió su reporte del día. Tocar a alguien deja solo sus líneas;
// tocarlo otra vez las devuelve todas.
import { Avatar, IconButton } from '../../../components/ui.jsx';
import { IconActual, IconActualizar, IconEstadoPendiente } from '../../../lib/icons.js';
import { horaDeEnvio } from '../../../lib/reporte-equipo.js';
import { traerReportesAhora, useEstadoReporte } from '../../../lib/reporte-equipo-sync.js';

export default function EquipoDelDia({ personas, solo, alElegir }) {
  const conexion = useEstadoReporte();
  if (!personas.length) return null;
  return (
    <div className="dia-personas" role="group" aria-label="Reportes del equipo">
      {personas.map(({ persona, reporte }) => (
        <button key={persona.id} type="button" className="dia-persona" aria-pressed={solo === persona.id} onClick={() => alElegir(solo === persona.id ? null : persona.id)}>
          <Avatar resp={persona} />
          <span className="dia-persona-nombre">{persona.nombre}</span>
          <span className="dia-persona-envio tnum" data-falta={!reporte || undefined}>
            {reporte ? <IconActual aria-hidden="true" /> : <IconEstadoPendiente aria-hidden="true" />}
            {reporte ? horaDeEnvio(reporte.enviadoEn) : 'Falta'}
          </span>
        </button>
      ))}
      {conexion.configurado && (
        <IconButton label={conexion.leyendo ? 'Trayendo los reportes' : 'Traer los reportes'} Icon={IconActualizar} disabled={conexion.leyendo} onClick={() => traerReportesAhora()} />
      )}
    </div>
  );
}
