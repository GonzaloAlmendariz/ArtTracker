// En la reunión, lo que hay que conversar del proyecto (el mismo grupo del
// insumo). Tocar un punto lo empieza en la nota; con la nota escrita, queda
// marcado.
import { Avatar } from '../../../components/ui.jsx';
import RespuestasDeAcuerdo from '../../../components/RespuestasDeAcuerdo.jsx';
import { IconHecha } from '../../../lib/icons.js';
import { detalleDePunto, ICONO_DE_PUNTO } from './rotulos.jsx';

export default function PuntosDeReunion({ puntos, porId, tratado, esperaDe, alTocar, alResponder, alEsperar }) {
  return (
    <section className="np-notas np-puntos" aria-labelledby="np-puntos">
      <header className="np-notas-titulo"><h2 id="np-puntos">Por conversar</h2></header>
      <ul>
        {puntos.map((p) => {
          const listo = tratado(p);
          const Icono = listo ? IconHecha : ICONO_DE_PUNTO[p.que];
          const quien = !listo && p.quien ? porId(p.quien) : null;
          // Lo previsto ya lo dice el plan, al lado.
          const detalle = detalleDePunto(p.que === 'abierta' ? { ...p, fecha: null } : p);
          return (
            <li key={p.id}>
              <button type="button" data-que={p.que} data-listo={listo || undefined} aria-label={`${p.texto}${listo ? ', en la nota' : ''}`} onClick={() => alTocar(p)}>
                {quien ? <Avatar resp={quien} title={quien.nombre} /> : <Icono key={String(listo)} aria-hidden="true" />}
                <span>{p.texto}{(p.estado || p.segunPlan || detalle.length > 0) && <small>{p.segunPlan && <span>{p.segunPlan}, según el plan</span>}{p.estado && <b>{p.estado}</b>}{detalle.map((d) => <span key={d}>{d}</span>)}</small>}</span>
                {p.quienes?.length > 0 && <span className="lin-quienes">{p.quienes.map(porId).filter(Boolean).slice(0, 2).map((r) => <Avatar key={r.id} resp={r} title={r.nombre} />)}</span>}
              </button>
              {p.que === 'respuesta' && !listo && esperaDe(p) && (
                <div className="lin-respuestas"><button type="button" className="lin-accion" aria-label={`Registrar espera: ${p.texto}`} onClick={() => alEsperar(p)}>Registrar espera</button></div>
              )}
              {p.que === 'acuerdo' && !listo && <RespuestasDeAcuerdo punto={p} alResponder={alResponder} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
