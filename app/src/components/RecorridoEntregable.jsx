// Recorrido de un entregable: lo que pasó, en orden, y dónde está ahora
// (dueño, 3 oct 2026: el detalle «está demasiado simple»). Reúne en una sola
// línea de tiempo las rondas de revisión, los cambios de fecha y los cambios
// de estado que antes iban en tres listas. Va dentro de su ventana
// (HistorialEntregable.jsx).
import ObservacionesRonda from './ObservacionesRonda.jsx';
import { recorridoDeEntregable } from '../lib/recorrido-entregable.js';
import {
  IconAprobado, IconCalendario, IconCita, IconEntregable, IconHecha, IconHistorial, IconMostrar,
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

export default function RecorridoEntregable({ entregable, hoy, nombreDe, delEquipo = false, yo = null, acciones = null }) {
  const { hechos, ahora } = recorridoDeEntregable(entregable, { hoy, nombreDe, delEquipo, yo });
  return (
    <section className="recorrido" aria-label={`Historial de ${entregable.nombre}`}>
      <header className="recorrido-encabezado">
        <h4 className="micro-label">Historial</h4>
        {acciones}
      </header>
      <ol className="recorrido-lista">
        {hechos.map((hecho) => {
          const Icono = ICONO[hecho.tipo] ?? IconHistorial;
          return (
            <li key={hecho.id} className="recorrido-paso" data-tipo={hecho.tipo}>
              <span className="recorrido-nodo" aria-hidden="true"><Icono /></span>
              <div className="recorrido-cuerpo">
                {/* La fecha comparte solo este renglón: lo que sigue usa todo el ancho. */}
                <div className="recorrido-renglon">
                  <p className="recorrido-titulo">
                    <strong>{hecho.titulo}</strong>
                    {hecho.tipo === 'envio' && <span className="recorrido-chip">Versión {hecho.ronda}</span>}
                    {hecho.puntualidad && (
                      <span className="recorrido-chip" data-tono={hecho.puntualidad.tarde ? 'tarde' : 'ok'}>{hecho.puntualidad.texto}</span>
                    )}
                  </p>
                  <time className="recorrido-cuando tnum" dateTime={hecho.cuando}>{hecho.cuandoTexto}</time>
                </div>
                {hecho.detalle && <p className="recorrido-detalle">{hecho.detalle}</p>}
                {hecho.enlace && <p className="recorrido-detalle"><a href={hecho.enlace} target="_blank" rel="noreferrer noopener">Ver el correo donde se acordó</a></p>}
                {hecho.comentarios && <p className="recorrido-comentario">{hecho.comentarios}</p>}
                {hecho.devolucion && <ObservacionesRonda observaciones={hecho.devolucion} nombreDe={nombreDe} />}
              </div>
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
    </section>
  );
}
