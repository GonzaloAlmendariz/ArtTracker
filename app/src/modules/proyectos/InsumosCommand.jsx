import { Button } from '@astryxdesign/core/Button';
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
  // Una línea de metadatos (dic 2026): lo que antes era una banda de flujo de
  // 145 px. El avance de ejecución ya lo dice el encabezado del proyecto.
  void avanceEjecucion;
  const piezas = [
    proyecto.insumos.length
      ? insumosPendientes ? `${insumosPendientes} ${insumosPendientes === 1 ? 'insumo por recibir' : 'insumos por recibir'}` : 'Insumos recibidos'
      : null,
    proyecto.entregables.length
      ? `${entregablesCerrados} de ${proyecto.entregables.length} ${proyecto.entregables.length === 1 ? 'entregable cerrado' : 'entregables cerrados'}`
      : 'Sin entregables definidos',
    proyecto.entregables.length && !entregablesPorCerrar ? 'Todos cerrados' : null,
  ].filter(Boolean);
  void insumosRecibidos;
  return (
    <header className="insumos-command insumos-command--linea">
      <p className="insumos-command-meta tnum">
        {piezas.map((pieza, indice) => <span key={indice}>{pieza}</span>)}
      </p>
      {siguienteEntregable && (
        <p
          className="insumos-next insumos-next--linea"
          aria-labelledby="proximo-compromiso-label"
          data-vencido={siguienteTemporal?.vencido || undefined}
        >
          <span id="proximo-compromiso-label" className="micro-label">{siguienteTemporal?.vencido ? 'Atrasado' : 'Próximo'}</span>
          {modoTrabajoActivo ? (
            <strong>{siguienteEntregable.nombre}</strong>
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
          <time className="tnum" dateTime={siguienteEntregable.fecha}>{fmtLargo(siguienteEntregable.fecha)}</time>
          <span className="insumos-next-dias">{siguienteTemporal.texto}</span>
        </p>
      )}
    </header>
  );
}
