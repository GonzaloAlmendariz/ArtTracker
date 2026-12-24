// Los días del reporte, de cinco en cinco: con visto el que ya tiene reporte y
// con la palabra el que falta. El lápiz marca lo escrito y sin guardar; si es de
// un día que no está a la vista, su fecha va al lado. La marca se desliza al elegir otro.
import { IconButton } from '../../components/ui.jsx';
import { fmtCorto } from '../../lib/domain.js';
import { IconActual, IconAnterior, IconEditar, IconSiguiente } from '../../lib/icons.js';
import { conDia, deIso } from '../../lib/notas-plan/dias.js';

const DICE = { listo: 'con reporte', falta: 'sin reporte' };

export default function DiasDelReporte({ dias, antes, despues, fecha, hoy, conBorrador = [], alElegir }) {
  const elegido = dias.findIndex((d) => d.fecha === fecha);
  const lejos = conBorrador.filter((d) => !dias.some((x) => x.fecha === d)).slice(-3);
  return (
    <div className="dia-tira" role="group" aria-label="Día del reporte">
      <IconButton label="Días anteriores" Icon={IconAnterior} disabled={!antes} onClick={() => alElegir(antes)} />
      <div className="dia-tira-dias" style={{ '--dias': dias.length, '--elegido': elegido }}>
        <span className="dia-tira-marca" aria-hidden="true" />
        {dias.map(({ fecha: d, estado }) => {
          const [semana, numero] = conDia(deIso(d)).split(' ');
          const sinGuardar = conBorrador.includes(d);
          return (
            <button key={d} type="button" aria-pressed={d === fecha} data-estado={estado || undefined} data-borrador={sinGuardar || undefined} title={sinGuardar ? 'Sin guardar' : undefined} onClick={() => alElegir(d)}
              aria-label={`${d === hoy ? 'Hoy, ' : ''}${conDia(deIso(d))}${estado ? `, ${DICE[estado]}` : ''}${sinGuardar ? ', sin guardar' : ''}`}>
              <small>{d === hoy ? 'hoy' : semana}</small>
              <strong className="tnum">{numero}</strong>
              {sinGuardar ? <IconEditar aria-hidden="true" />
                : estado === 'listo' ? <IconActual aria-hidden="true" />
                  : estado === 'falta' && <em>Falta</em>}
            </button>
          );
        })}
      </div>
      <IconButton label="Días siguientes" Icon={IconSiguiente} disabled={!despues} disabledReason="Son los últimos días" onClick={() => alElegir(despues)} />
      {lejos.length > 0 && (
        <span className="dia-sin-guardar">
          {lejos.map((d) => (
            <button key={d} type="button" className="btn-quiet tnum" title="Sin guardar" aria-label={`Sin guardar: ${conDia(deIso(d))}`} onClick={() => alElegir(d)}>
              <IconEditar aria-hidden="true" /> {fmtCorto(d)}
            </button>
          ))}
        </span>
      )}
    </div>
  );
}
