// Lo que el cronograma avisa de una actividad: la fecha a la que llegaría si
// algo anterior se atrasa y los vínculos que chocan. Es una lectura: el plan
// cambia solo si se elige moverlo (dueño, 23 dic).
import { IconPasaA, IconRiesgo } from '../../lib/icons.js';
import { fmtCorto } from '../../lib/domain.js';
import { useUltimo } from '../../lib/use-ultimo.js';
import './gantt-avisos.css';

// El tramo punteado desde el final de la barra hasta el día probable.
// `largo`: días entre uno y otro. `corto`: junto al borde, la fecha va dentro.
export function TramoProbable({ aviso, largo, corto = false, nombre, alAbrir, children = null }) {
  const [visto, saliendo] = useUltimo(aviso && largo > 0 ? { aviso, largo } : null, 300);
  if (!visto) return null;
  return (
    <span className={`gantt-probable ${corto ? 'es-corto' : ''}`.trim()} data-se-va={saliendo || undefined}
      style={{ '--largo': visto.largo, '--paso': Math.min(visto.aviso.paso, 6) }}>
      <i aria-hidden="true" />
      <button type="button" className="tnum" tabIndex={saliendo ? -1 : undefined}
        aria-label={`${nombre}: terminaría el ${fmtCorto(visto.aviso.fin)}. Ver la causa`}
        onClick={(e) => alAbrir(e.currentTarget)}><span><em>Probable</em>{fmtCorto(visto.aviso.fin)}</span></button>
      {children}
    </span>
  );
}

function porQue({ motivo, antes, causa }) {
  if (motivo === 'predecesora') return `Espera a "${antes.nombre}", que terminaría el ${fmtCorto(antes.fin)}.`;
  if (motivo === 'espera') {
    const { de, hasta } = causa.espera ?? {};
    return `Espera respuesta${de ? ` de ${de}` : ''}${hasta ? ` hasta el ${fmtCorto(hasta)}` : ''}.`;
  }
  return `Venció el ${fmtCorto(causa.fin)} y sigue abierta.`;
}

export function AvisosDeActividad({ probable, choque, alMover, alDejar, alCambiarVinculo, alQuitarVinculo, siguiente = null }) {
  // De dónde viene, si no es de la que está justo antes.
  const origen = probable?.motivo === 'predecesora' && probable.causa.clave !== probable.antes.clave ? probable.causa : null;
  return (
    <>
      {choque && (
        <section className="gantt-aviso" aria-label="Vínculo por revisar">
          <header><IconRiesgo aria-hidden="true" /><span>Vínculo por revisar</span></header>
          <dl>
            <div><dt>{choque.antes.nombre}</dt><dd className="tnum">Termina el {fmtCorto(choque.antes.fin)}</dd></div>
            <div><dt>{choque.nombre}</dt><dd className="tnum">Empieza el {fmtCorto(choque.inicio)}</dd></div>
          </dl>
          <div>
            <button type="button" className="btn-ghost" onClick={() => alMover(choque.mover)}>{choque.kind === 'micro' ? 'Mover al' : 'Empezar el'} {fmtCorto(choque.puede.inicio)}</button>
            <button type="button" className="btn-ghost" onClick={() => alDejar('vinculo')}>Está bien así</button>
            <button type="button" className="btn-quiet" onClick={alCambiarVinculo}>Cambiar de quién depende</button>
            <button type="button" className="btn-quiet" onClick={alQuitarVinculo}>Quitar la dependencia</button>
          </div>
          {siguiente && <button type="button" className="btn-quiet gantt-aviso-siguiente" onClick={siguiente.ir}>Siguiente<span className="tnum">{siguiente.lugar} de {siguiente.total}</span></button>}
        </section>
      )}
      {probable && (
        <section className="gantt-aviso" aria-label="Fecha probable">
          <header><IconPasaA aria-hidden="true" /><span>Fecha probable</span><strong className="tnum">{fmtCorto(probable.fin)}</strong></header>
          {/* Si es la que está justo antes, ya lo dice "Espera a", debajo. */}
          {(probable.motivo !== 'predecesora' || origen) && <p>{porQue(probable)}{origen && ` ${origen.motivo === 'espera' ? `"${origen.nombre}" espera una respuesta.` : `"${origen.nombre}" venció el ${fmtCorto(origen.fin)}.`}`}</p>}
          <div>
            <button type="button" className="btn-ghost" onClick={() => alMover(probable.mover)}>{probable.mover.fecha ? 'Mover al' : 'Terminar el'} {fmtCorto(probable.mover.fecha ?? probable.fin)}</button>
            <button type="button" className="btn-quiet" onClick={() => alDejar('fecha')}>Dejar la fecha</button>
          </div>
        </section>
      )}
    </>
  );
}
