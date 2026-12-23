// Teléfono: la semana del día que se mira, con el mes entero a un toque. La
// tira y el mes son la misma cuadrícula: al abrirla, las demás semanas se
// despliegan alrededor de la elegida. Deslizar de lado cambia de semana (o de
// mes, si está abierta).
import { useEffect, useRef, useState } from 'react';
import { addDays, fmtLargo, hoyISO, lunesDe, parseISO, toISO } from '../../lib/domain.js';
import { IconAnterior, IconDesplegar, IconSiguiente } from '../../lib/icons.js';
import { IconButton } from '../../components/ui.jsx';

const LETRA_DIA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const primeroDeMes = (iso, n = 0) => {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth() + n, 1));
};
const nombreDeMes = (iso) => {
  const texto = parseISO(iso).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

// `fija`: el mes siempre abierto (panel de Día y Agenda en la computadora).
export default function TiraDias({ fija = false, ancla, conteoDe, feriadoDe, conPeriodo, onElegir, onHoy }) {
  const hoy = hoyISO();
  const [desplegada, setAbierta] = useState(false);
  const abierta = fija || desplegada;
  const [mes, setMes] = useState(() => primeroDeMes(ancla));
  useEffect(() => { setMes(primeroDeMes(ancla)); }, [ancla]);
  const gesto = useRef(null);

  const semanas = [];
  const siguiente = primeroDeMes(mes, 1);
  for (let lunes = lunesDe(mes); lunes < siguiente; lunes = addDays(lunes, 7)) semanas.push(lunes);
  const pasar = (n) => (abierta ? setMes(primeroDeMes(mes, n)) : onElegir(addDays(ancla, n * 7)));
  const elegir = (fecha) => { setAbierta(false); setMes(primeroDeMes(fecha)); onElegir(fecha); };

  return (
    <div className="cal-tira" data-abierta={abierta || undefined} data-fija={fija || undefined}
      onTouchStart={(e) => { gesto.current = [e.touches[0].clientX, e.touches[0].clientY]; }}
      onTouchEnd={(e) => {
        const [x, y] = gesto.current ?? [];
        gesto.current = null;
        if (x == null) return;
        const dx = e.changedTouches[0].clientX - x;
        const dy = e.changedTouches[0].clientY - y;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) pasar(dx < 0 ? 1 : -1);
        else if (dy > 48 && Math.abs(dy) > Math.abs(dx) * 1.5) setAbierta(true);
        else if (dy < -48 && Math.abs(dy) > Math.abs(dx) * 1.5) setAbierta(false);
      }}>
      <div className="cal-tira-cab">
        {fija ? <strong className="cal-tira-mes">{nombreDeMes(mes)}</strong> : <button type="button" className="cal-tira-mes" aria-expanded={abierta} onClick={() => { setMes(primeroDeMes(ancla)); setAbierta(!abierta); }}>
          <strong className="cal-periodo">{nombreDeMes(mes)}</strong>
          <IconDesplegar aria-hidden="true" />
        </button>}
        {!fija && (ancla !== hoy || abierta) && <button type="button" className="btn-ghost" onClick={() => { setAbierta(false); onHoy(); setMes(primeroDeMes(hoy)); }}>Hoy</button>}
        <span className="cal-arrow-group">
          <IconButton label={abierta ? 'Mes anterior' : 'Semana anterior'} Icon={IconAnterior} onClick={() => pasar(-1)} />
          <IconButton label={abierta ? 'Mes siguiente' : 'Semana siguiente'} Icon={IconSiguiente} onClick={() => pasar(1)} />
        </span>
      </div>
      <div className="cal-tira-letras" aria-hidden="true">{LETRA_DIA.map((letra) => <small key={letra}>{letra}</small>)}</div>
      {semanas.map((lunes) => {
        const visible = abierta || lunes === lunesDe(ancla);
        return (
          <div key={lunes} className="cal-tira-fila" data-visible={visible || undefined} inert={!visible}>
            <div className="cal-tira-semana" role="group" aria-label={`Semana del ${fmtLargo(lunes)}`}>
              {DIAS.map((dia, i) => {
                const fecha = addDays(lunes, i);
                const n = conteoDe(fecha);
                const feriado = feriadoDe(fecha);
                const elegido = fecha === ancla;
                return (
                  <button key={fecha} type="button" aria-pressed={elegido}
                    className={['cal-tira-dia', fecha === hoy && 'is-today', elegido && 'is-chosen', feriado && 'is-holiday', conPeriodo(fecha) && 'has-periodo', abierta && primeroDeMes(fecha) !== mes && 'is-outside'].filter(Boolean).join(' ')}
                    aria-label={`${dia} ${fmtLargo(fecha)}${fecha === hoy ? ', hoy' : ''}${feriado ? ', feriado' : ''}, ${n ? `${n} ${n === 1 ? 'evento' : 'eventos'}` : 'sin eventos'}`}
                    onClick={() => elegir(fecha)}>
                    <strong className="tnum" aria-hidden="true">{parseISO(fecha).getDate()}</strong>
                    <span className="cal-tira-puntos" aria-hidden="true">
                      {Array.from({ length: Math.min(n, 3) }, (_, k) => <i key={k} />)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
