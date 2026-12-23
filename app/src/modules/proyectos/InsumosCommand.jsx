import { Button } from '@astryxdesign/core/Button';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { fmtSegunAnio, hoyISO } from '../../lib/domain.js';
import { useStoreOpcional } from '../../lib/store.jsx';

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
  // Hacia el equipo (tanda 7), «producto» en vez de «entregable».
  const palabra = useStoreOpcional()?.vistaDelEquipo ? 'producto' : 'entregable';
  const piezas = [
    proyecto.insumos.length
      ? insumosPendientes ? `${insumosPendientes} ${insumosPendientes === 1 ? 'insumo por recibir' : 'insumos por recibir'}` : 'Insumos recibidos'
      : null,
    proyecto.entregables.length
      // Sin ninguno cerrado, «0 de 6 cerrados» abría con un cero (18 dic).
      ? entregablesCerrados
        ? `${entregablesCerrados} de ${proyecto.entregables.length} ${proyecto.entregables.length === 1 ? `${palabra} cerrado` : `${palabra}s cerrados`}`
        : `${proyecto.entregables.length} ${proyecto.entregables.length === 1 ? `${palabra} por cerrar` : `${palabra}s por cerrar`}`
      : `Sin ${palabra}s definidos`,
    proyecto.entregables.length && !entregablesPorCerrar ? 'Todos cerrados' : null,
  ].filter(Boolean);
  void insumosRecibidos;
  // La franja solo aporta con algo ya cerrado (cuánto va y cuál sigue): si no
  // hay nada cerrado, repetía el total del título y la primera fila (22 dic).
  const sinNovedad = !entregablesCerrados;
  return (
    // Oculta y no ausente: el arreglo de la vista depende de la clase --linea.
    <header className={`insumos-command insumos-command--linea${sinNovedad ? ' is-vacio' : ''}`}>
      <p className="insumos-command-meta tnum">
        {piezas.map((pieza, indice) => <span key={indice}>{pieza}</span>)}
      </p>
      {siguienteEntregable && (
        // div y no p: el tooltip del botón se monta como div y un p no puede
        // contenerlo (React lo avisaba en cada visita a Entregables).
        <div
          role="group"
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
              label={`Ir al próximo ${palabra}: ${siguienteEntregable.nombre}`}
              tooltip={`Ir a ${siguienteEntregable.nombre}`}
              size="sm"
              variant="ghost"
              icon={(
                <StatusDot
                  variant={siguienteTemporal.vencido && palabra === 'entregable' ? 'error' : 'accent'}
                  label={siguienteTemporal.vencido ? `${palabra === 'producto' ? 'Producto' : 'Entregable'} atrasado` : `Próximo ${palabra}`}
                />
              )}
              onClick={onEnfocarSiguiente}
            >
              {siguienteEntregable.nombre}
            </Button>
          )}
          <time className="tnum" dateTime={siguienteEntregable.fecha}>{fmtSegunAnio(siguienteEntregable.fecha, hoyISO())}</time>
          <span className="insumos-next-dias">{siguienteTemporal.texto}</span>
        </div>
      )}
    </header>
  );
}
