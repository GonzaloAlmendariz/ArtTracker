// Los días del reporte, de cinco en cinco: con visto el que ya tiene reporte y
// con la palabra el que falta. La marca se desliza al elegir otro.
import { IconButton } from '../../components/ui.jsx';
import { IconActual, IconAnterior, IconSiguiente } from '../../lib/icons.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';

const DICE = { listo: 'con reporte', falta: 'sin reporte' };

export default function DiasDelReporte({ dias, antes, despues, fecha, hoy, alElegir }) {
  const elegido = dias.findIndex((d) => d.fecha === fecha);
  return (
    <div className="dia-tira" role="group" aria-label="Día del reporte">
      <IconButton label="Días anteriores" Icon={IconAnterior} disabled={!antes} onClick={() => alElegir(antes)} />
      <div className="dia-tira-dias" style={{ '--dias': dias.length, '--elegido': elegido }}>
        <span className="dia-tira-marca" aria-hidden="true" />
        {dias.map(({ fecha: d, estado }) => {
          const [semana, numero] = conDia(deIso(d)).split(' ');
          return (
            <button key={d} type="button" aria-pressed={d === fecha} data-estado={estado || undefined} onClick={() => alElegir(d)}
              aria-label={`${d === hoy ? 'Hoy, ' : ''}${conDia(deIso(d))}${estado ? `, ${DICE[estado]}` : ''}`}>
              <small>{d === hoy ? 'hoy' : semana}</small>
              <strong className="tnum">{numero}</strong>
              {estado === 'listo' && <IconActual aria-hidden="true" />}
              {estado === 'falta' && <em>Falta</em>}
            </button>
          );
        })}
      </div>
      <IconButton label="Días siguientes" Icon={IconSiguiente} disabled={!despues} disabledReason="Son los últimos días" onClick={() => alElegir(despues)} />
    </div>
  );
}
