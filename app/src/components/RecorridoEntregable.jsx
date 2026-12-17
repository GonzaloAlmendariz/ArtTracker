// Recorrido de un entregable: lo que pasó, en orden, y dónde está ahora
// (dueño, 3 oct 2026: el detalle «está demasiado simple»). Reúne en una sola
// línea de tiempo las rondas de revisión, los cambios de fecha y los cambios
// de estado que antes iban en tres listas. Se usa en el detalle de la lista
// de entregables y, compacto, en el detalle del cronograma.
import { recorridoDeEntregable } from '../lib/recorrido-entregable.js';
import {
  IconAprobado, IconCalendario, IconCita, IconEntregable, IconHecha, IconHistorial, IconMostrar, IconPendiente,
} from '../lib/icons.js';
import './recorrido-entregable.css';

const ICONO = {
  envio: IconEntregable,
  revision: IconMostrar,
  devuelta: IconCita,
  visto_bueno: IconAprobado,
  entregado: IconHecha,
  fecha: IconCalendario,
  estado: IconHistorial,
};

export default function RecorridoEntregable({
  entregable, hoy, nombreDe, compacto = false, ocultarObservacionesDe = null, className = '', delEquipo = false, yo = null,
}) {
  const { hechos, ahora } = recorridoDeEntregable(entregable, { hoy, nombreDe, delEquipo, yo });
  return (
    <section className={`recorrido ${compacto ? 'is-compacto' : ''} ${className}`.trim()} aria-label={`Recorrido de ${entregable.nombre}`}>
      <h4 className="micro-label">Recorrido</h4>
      <ol className="recorrido-lista">
        {hechos.map((hecho) => {
          const Icono = ICONO[hecho.tipo] ?? IconHistorial;
          const observaciones = hecho.observaciones && hecho.ronda !== ocultarObservacionesDe ? hecho.observaciones : null;
          return (
            <li key={hecho.id} className="recorrido-paso" data-tipo={hecho.tipo}>
              <span className="recorrido-nodo" aria-hidden="true"><Icono /></span>
              <div className="recorrido-cuerpo">
                <p className="recorrido-titulo">
                  <strong>{hecho.titulo}</strong>
                  {hecho.tipo === 'envio' && <span className="recorrido-chip">Ronda {hecho.ronda}</span>}
                  {hecho.puntualidad && (
                    <span className="recorrido-chip" data-tono={hecho.puntualidad.tarde ? 'tarde' : 'ok'}>{hecho.puntualidad.texto}</span>
                  )}
                </p>
                {hecho.detalle && <p className="recorrido-detalle">{hecho.detalle}</p>}
                {hecho.enlace && <p className="recorrido-detalle"><a href={hecho.enlace} target="_blank" rel="noreferrer noopener">Ver el correo donde se acordó</a></p>}
                {observaciones && (
                  <ul className="recorrido-observaciones" aria-label={`Observaciones de la ronda ${hecho.ronda}`}>
                    {observaciones.map((observacion) => {
                      const resuelta = observacion.estado === 'resuelta';
                      const Marca = resuelta ? IconHecha : IconPendiente;
                      return (
                        <li key={observacion.id} data-estado={observacion.estado}>
                          <Marca aria-hidden="true" />
                          <span>{observacion.texto}</span>
                          <small>{resuelta ? 'Resuelta' : 'Pendiente'}</small>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {hecho.comentarios && <p className="recorrido-comentario">{hecho.comentarios}</p>}
              </div>
              <time className="recorrido-cuando tnum" dateTime={hecho.cuando}>{hecho.cuandoTexto}</time>
            </li>
          );
        })}
        {ahora && (
          <li className="recorrido-paso is-ahora" data-fase={ahora.fase} data-vencido={ahora.vencido || undefined} aria-current="step">
            <span className="recorrido-nodo" aria-hidden="true"><i /></span>
            <div className="recorrido-cuerpo">
              <p className="recorrido-titulo"><span className="recorrido-ahora">Ahora</span><strong>{ahora.titulo}</strong></p>
              {ahora.detalle && <p className="recorrido-detalle">{ahora.detalle}</p>}
            </div>
          </li>
        )}
      </ol>
      {!hechos.length && !compacto && <p className="recorrido-vacio">Cada envío, revisión y cambio de fecha queda registrado aquí.</p>}
    </section>
  );
}
