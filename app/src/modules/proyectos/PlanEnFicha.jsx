// El plan del proyecto en su Resumen: una fila por macro con quién la lleva,
// sus fechas y sus entregas, en la misma lectura que acompaña a las notas.
// Solo lee: tocar una fila abre esa actividad en el cronograma.
import { useMemo, useState } from 'react';
import LineaProyecto, { EjeLinea } from '../../components/LineaProyecto.jsx';
import { Avatar, QuietAction, ViewRegion } from '../../components/ui.jsx';
import { fmtCorto, hoyISO, microsDe } from '../../lib/domain.js';
import { lineaDeProyecto, planPorMacro, ventanaDeLineas } from '../../lib/linea-proyecto.js';
import { proyectoFinalizado } from '../../lib/project-lifecycle.js';
import './plan-en-ficha.css';

const TOPE = 8;

export default function PlanEnFicha({ data, proyecto, esLectura = false, onNavegar }) {
  const hoy = hoyISO();
  const [todas, setTodas] = useState(false);
  const linea = useMemo(() => lineaDeProyecto(data, proyecto, hoy), [data, proyecto, hoy]);
  const filas = useMemo(() => planPorMacro(linea, proyecto, microsDe(data, proyecto.id)), [linea, data, proyecto]);
  const ventana = useMemo(() => ventanaDeLineas([linea], hoy, { entera: proyectoFinalizado(proyecto) }), [linea, hoy, proyecto]);
  const personaDe = (id) => data.responsables.find((r) => r.id === id);
  // Lo terminado se guarda detrás de "Ver todo": aquí manda lo que falta.
  const abiertas = filas.filter((f) => f.estado !== 'hecha');
  const hechas = filas.length - abiertas.length;
  const visibles = todas ? filas : (abiertas.length ? abiertas : filas).slice(0, TOPE);
  const resto = filas.length - visibles.length;
  if (!filas.length || !ventana) {
    return (
      <ViewRegion title="Plan" className="ficha-plan">
        <p className="ficha-vacio">Sin actividades con fecha</p>
        {!esLectura && <QuietAction onClick={() => onNavegar?.('plan-trabajo')}>Abrir el Plan</QuietAction>}
      </ViewRegion>
    );
  }
  return (
    <ViewRegion
      title="Plan"
      meta={hechas > 0 ? <span className="tnum">{hechas} de {filas.length} terminadas</span> : null}
      className="ficha-plan"
      flush
      actions={<button type="button" className="btn-ghost" onClick={() => onNavegar?.('cronograma')}>Ver cronograma</button>}
    >
      <div className="plan-ficha-fila plan-ficha-cabeza" aria-hidden="true">
        <span /><EjeLinea ventana={ventana} hoy={hoy} /><span>Termina</span>
      </div>
      <ul>
        {visibles.map((fila, indice) => (
          <li key={fila.id}>
            <button type="button" className="plan-ficha-fila fila-tinte"
              onClick={() => onNavegar?.(fila.fase ? 'cronograma' : `cronograma?actividad=${encodeURIComponent(`macro:${fila.id}`)}`)}>
              <span className="plan-ficha-nombre">
                <span className="plan-ficha-texto">{fila.nombre}</span>
                <span className="plan-ficha-quien">
                  {fila.responsableIds.slice(0, 3).map(personaDe).filter(Boolean).map((p) => <Avatar key={p.id} resp={p} title={p.nombre} />)}
                </span>
              </span>
              <LineaProyecto linea={{ ...linea, tramos: [fila], entregas: fila.entregas, inicio: null, fin: null, final: fila.fin > linea.final ? linea.final : null }} ventana={ventana} hoy={hoy} color={proyecto.color} orden={indice} />
              <span className="plan-ficha-fin tnum" data-estado={fila.estado}>{fmtCorto(fila.fin)}</span>
            </button>
          </li>
        ))}
      </ul>
      {(resto > 0 || todas) && filas.length > 1 && (
        <button type="button" className="btn-quiet plan-ficha-mas" aria-expanded={todas} onClick={() => setTodas((v) => !v)}>
          {todas ? 'Ver menos' : `Ver ${resto} más`}
        </button>
      )}
    </ViewRegion>
  );
}
