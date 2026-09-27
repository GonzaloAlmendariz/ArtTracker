import { Button } from '@astryxdesign/core/Button';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { fmtLargo } from '../../lib/domain.js';

export default function InsumosCommand({
  avanceEjecucion,
  entregablesCerrados,
  entregablesPorCerrar,
  insumosPendientes,
  insumosRecibidos,
  modoTrabajoActivo,
  onEnfocarSiguiente,
  proyecto,
  siguienteEntregable,
  siguienteTemporal,
}) {
  return (
    <header className="insumos-command">
      <div className="insumos-command-copy">
        <p>Lo que necesitas recibir y lo que debes entregar.</p>
      </div>

      <div className="insumos-flow" role="group" aria-label="De los insumos a la entrega">
        <div className="insumos-flow-stage">
          <span>Insumos</span>
          <strong className="tnum">{insumosRecibidos}/{proyecto.insumos.length}</strong>
          <small>{proyecto.insumos.length
            ? insumosPendientes === 1 ? '1 pendiente' : `${insumosPendientes} pendientes`
            : 'Sin insumos'}</small>
        </div>
        <i aria-hidden="true">→</i>
        <div className="insumos-flow-stage insumos-flow-stage--execution">
          <span>Ejecución</span>
          <strong className="tnum">{avanceEjecucion}%</strong>
          <ProgressBar
            label={`Avance de ejecución del proyecto: ${avanceEjecucion}%`}
            value={avanceEjecucion}
            isLabelHidden
            variant={avanceEjecucion === 100 ? 'success' : 'accent'}
          />
        </div>
        <i aria-hidden="true">→</i>
        <div className="insumos-flow-stage">
          <span>Entregables</span>
          <strong className="tnum">{entregablesCerrados}/{proyecto.entregables.length}</strong>
          <small>{proyecto.entregables.length ? `${entregablesPorCerrar} por cerrar` : 'Sin entregables'}</small>
        </div>
      </div>

      <aside
        className="insumos-next"
        aria-labelledby="proximo-compromiso-label"
        data-vencido={siguienteTemporal?.vencido || undefined}
      >
        <span id="proximo-compromiso-label" className="micro-label">{siguienteTemporal?.vencido ? 'Entregable atrasado' : 'Próximo entregable'}</span>
        {siguienteEntregable ? (
          <>
            {modoTrabajoActivo ? (
              <div className="insumos-next-title">
                <StatusDot
                  variant={siguienteTemporal.vencido ? 'error' : 'accent'}
                  label={siguienteTemporal.vencido ? 'Entregable atrasado' : 'Próximo entregable'}
                />
                <strong>{siguienteEntregable.nombre}</strong>
              </div>
            ) : (
              <Button
                className="insumos-next-action"
                label={`Ir al próximo entregable: ${siguienteEntregable.nombre}`}
                tooltip={`Ir a ${siguienteEntregable.nombre}`}
                size="sm"
                variant="ghost"
                icon={(
                  <StatusDot
                    variant={siguienteTemporal.vencido ? 'error' : 'accent'}
                    label={siguienteTemporal.vencido ? 'Entregable atrasado' : 'Próximo entregable'}
                  />
                )}
                onClick={onEnfocarSiguiente}
              >
                {siguienteEntregable.nombre}
              </Button>
            )}
            <p className="tnum">
              <time dateTime={siguienteEntregable.fecha}>{fmtLargo(siguienteEntregable.fecha)}</time>
              {' '}<span className="insumos-next-dias">{siguienteTemporal.texto}</span>
            </p>
          </>
        ) : (
          <>
            <strong>{proyecto.entregables.length ? 'Sin entregables abiertos' : 'Sin entregables definidos'}</strong>
            <p>{proyecto.entregables.length ? 'Todos los entregables están cerrados.' : 'Registra el primer entregable para seguir su avance.'}</p>
          </>
        )}
      </aside>
    </header>
  );
}
