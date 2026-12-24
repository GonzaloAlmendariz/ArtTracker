// El plan del proyecto en su Resumen: una fila por macro con quién la lleva,
// sus fechas y sus entregas, en la misma lectura que acompaña a las notas.
// Solo lee: tocar una fila abre esa actividad en el cronograma.
import { useEffect, useMemo, useState } from 'react';
import LineaProyecto, { EjeLinea } from '../../components/LineaProyecto.jsx';
import { Avatar, QuietAction, ViewRegion } from '../../components/ui.jsx';
import { fmtCorto, hoyISO, microsDe } from '../../lib/domain.js';
import { lineaDeProyecto, planPorMacro, ventanaDeLineas } from '../../lib/linea-proyecto.js';
import { proyectoFinalizado } from '../../lib/project-lifecycle.js';
import { entregaEnRiesgo, faltaMarcarEntregas, fechasNuevas } from '../../lib/entregas-al-cliente.js';
import { EntregaEnRiesgo, PedirMarca } from './EntregasAlCliente.jsx';
import './plan-en-ficha.css';

const TOPE = 8;

export default function PlanEnFicha({ data, proyecto, mutate, esLectura = false, onNavegar, alEnsayar }) {
  const hoy = hoyISO();
  const [todas, setTodas] = useState(false);
  const [viendo, setViendo] = useState(false);
  const linea = useMemo(() => lineaDeProyecto(data, proyecto, hoy), [data, proyecto, hoy]);
  const filas = useMemo(() => planPorMacro(linea, proyecto, microsDe(data, proyecto.id)), [linea, data, proyecto]);
  // La entrega al cliente que no llega, solo para quien coordina, y el plan con
  // las fechas nuevas: se ve aquí mismo antes de guardarlo.
  const riesgo = useMemo(() => (esLectura ? null : entregaEnRiesgo(data, proyecto, hoy)), [data, proyecto, hoy, esLectura]);
  const nuevas = useMemo(() => fechasNuevas(data, proyecto, riesgo, hoy), [data, proyecto, riesgo, hoy]);
  const ensayo = useMemo(() => {
    if (!viendo || !nuevas) return null;
    const suyo = nuevas.datos.proyectos.find((p) => p.id === proyecto.id);
    const suLinea = lineaDeProyecto(nuevas.datos, suyo, hoy);
    return { proyecto: suyo, linea: suLinea, filas: new Map(planPorMacro(suLinea, suyo, microsDe(nuevas.datos, proyecto.id)).map((f) => [f.id, f])) };
  }, [viendo, nuevas, proyecto.id, hoy]);
  // Mientras se miran, Fechas clave muestra también las nuevas.
  const ensayado = ensayo?.proyecto ?? null;
  useEffect(() => { alEnsayar?.(ensayado); return () => alEnsayar?.(null); }, [alEnsayar, ensayado]);
  const seMueve = (f) => { const n = ensayo?.filas.get(f.id); return Boolean(n) && (n.inicio !== f.inicio || n.fin !== f.fin); };
  const ventana = useMemo(() => ventanaDeLineas([linea, ...(ensayo ? [ensayo.linea] : [])], hoy, { entera: proyectoFinalizado(proyecto) }), [linea, ensayo, hoy, proyecto]);
  const personaDe = (id) => data.responsables.find((r) => r.id === id);
  // Lo terminado se guarda detrás de "Ver todo": aquí manda lo que falta.
  const abiertas = filas.filter((f) => f.estado !== 'hecha');
  const hechas = filas.length - abiertas.length;
  const visibles = todas ? filas : (abiertas.length ? abiertas : filas).slice(0, TOPE);
  const resto = filas.length - visibles.length;
  const restoSeMueve = ensayo ? filas.filter((f) => !visibles.includes(f) && seMueve(f)).length : 0;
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
      className={`ficha-plan${ensayo ? ' con-fechas-nuevas' : ''}`}
      flush
      actions={<button type="button" className="btn-ghost" onClick={() => onNavegar?.('cronograma')}>Ver cronograma</button>}
    >
      {riesgo ? (
        <EntregaEnRiesgo riesgo={riesgo} nuevas={nuevas} viendo={Boolean(ensayo)} mutate={mutate}
          alVer={() => setViendo(true)} alCancelar={() => setViendo(false)}
          alAbrir={() => onNavegar?.(`cronograma?actividad=${encodeURIComponent(riesgo.causa.clave)}`)} />
      ) : !esLectura && faltaMarcarEntregas(proyecto) && <PedirMarca proyecto={proyecto} mutate={mutate} />}
      <div className="plan-ficha-fila plan-ficha-cabeza" aria-hidden="true">
        <span /><EjeLinea ventana={ventana} hoy={hoy} /><span>Termina</span>
      </div>
      <ul>
        {visibles.map((antes, indice) => {
          const fila = ensayo?.filas.get(antes.id) ?? antes;
          return (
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
              <span className="plan-ficha-fin tnum" data-estado={fila.estado}>
                {fila.fin === antes.fin ? fmtCorto(fila.fin) : <><s>{fmtCorto(antes.fin)}</s><b>{fmtCorto(fila.fin)}</b></>}
              </span>
            </button>
          </li>
          );
        })}
      </ul>
      {(resto > 0 || todas) && filas.length > 1 && (
        <button type="button" className="btn-quiet plan-ficha-mas" aria-expanded={todas} onClick={() => setTodas((v) => !v)}>
          {todas ? 'Ver menos' : `Ver ${resto} más${restoSeMueve ? `, ${restoSeMueve} ${restoSeMueve === 1 ? 'se mueve' : 'se mueven'}` : ''}`}
        </button>
      )}
    </ViewRegion>
  );
}
