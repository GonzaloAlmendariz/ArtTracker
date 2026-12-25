// Por dónde pasó la fecha de una actividad: la primera, cada cambio con su motivo
// y dónde está ahora. Solo lo guardado (lib/notas-plan/detras.js).
import { corta, deIso } from '../lib/notas-plan/dias.js';
import { IconCronograma } from '../lib/icons.js';
import './recorrido-de-fecha.css';

const signo = (n) => (n > 0 ? '+' : n < 0 ? '−' : '');

export default function RecorridoDeFecha({ recorrido, alVerEnPlan = null }) {
  const { primera, pasos, dias, movidas } = recorrido;
  const puntos = [{ iso: primera, dice: 'Primera fecha' }, ...pasos.map((p) => ({ iso: p.a, dia: p.dia, dice: p.frase }))];
  return (
    <div className="rec">
      <div className="rec-caja" data-largo={puntos.length > 5 || undefined} style={{ '--n': puntos.length }}>
        <div className="rec-cifras">
          <span><b>{pasos.length}</b> {pasos.length === 1 ? 'cambio' : 'cambios'}</span>
          {dias !== 0 && <span><b>{signo(dias)}{Math.abs(dias)}</b> {Math.abs(dias) === 1 ? 'día' : 'días'}</span>}
          {movidas > 0 && <span><b>{movidas}</b> {movidas === 1 ? 'actividad más se movió' : 'actividades más se movieron'}</span>}
          {alVerEnPlan && <button type="button" className="btn-quiet" onClick={alVerEnPlan}><IconCronograma aria-hidden="true" />Ver en el plan</button>}
        </div>
        <ol>
          {puntos.map((p, i) => (
            <li key={i} aria-current={i === puntos.length - 1 || undefined}>
              <time className="tnum" dateTime={p.iso}>{corta(deIso(p.iso))}</time>
              {p.dia && <small className="tnum">Cambio del {corta(deIso(p.dia))}</small>}
              <span className={p.dice ? undefined : 'es-tenue'}>{p.dice || 'Sin motivo anotado'}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
