// Lo que cambia en el plan al cargar otra vez un Excel, fila por fila. Donde
// ArtTracker y el Excel dicen cosas distintas se elige, y viene elegido lo de
// ArtTracker (lib/schedule-import-conciliar.js).
import { fmtCorto } from '../../lib/domain.js';
import { IconActual } from '../../lib/icons.js';
import './cambios-del-excel.css';

const rango = ({ inicio, fin }) => (inicio === fin ? fmtCorto(inicio)
  : `${inicio.slice(0, 7) === fin.slice(0, 7) ? Number(inicio.slice(8)) : fmtCorto(inicio)} al ${fmtCorto(fin)}`);

function Eleccion({ etiqueta, valor, opciones, alElegir }) {
  return (
    <span className="cambios-excel-eleccion" role="radiogroup" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={valor === o.id} className={valor === o.id ? 'btn-cta' : 'btn-ghost'} onClick={() => alElegir(o.id)}>{valor === o.id && <IconActual aria-hidden="true" />}{o.texto}</button>
      ))}
    </span>
  );
}

// La fecha final es un compromiso: si el Excel trae otra, se ve y se elige.
export function FechaFinalDelExcel({ actual, delExcel, usar, alElegir }) {
  return (
    <section className="cambios-excel" aria-label="Fecha final del proyecto">
      <ul><li>
        <span className="cambios-excel-que"><b>Fecha final del proyecto</b><small>Distinta en ArtTracker y en el Excel</small></span>
        <span className="cambios-excel-dato"><div className="cambios-excel-linea" data-pregunta>
          <Eleccion etiqueta="Fecha final del proyecto" valor={usar ? 'excel' : 'app'} alElegir={(v) => alElegir(v === 'excel')}
            opciones={[{ id: 'app', texto: `Dejar ${fmtCorto(actual)}` }, { id: 'excel', texto: `Usar ${fmtCorto(delExcel)}` }]} />
        </div></span>
      </li></ul>
    </section>
  );
}

export default function CambiosDelExcel({ conciliacion, responsables, elecciones, onElegir }) {
  const { cambios, conservadas } = conciliacion;
  const nombreDe = (id) => responsables.find((r) => r.id === id)?.nombre ?? 'Sin responsable';
  const decir = (campo, valor) => (campo === 'fechas' ? rango(valor) : campo === 'responsable' ? nombreDe(valor) : `"${valor}"`);
  const preguntan = cambios.filter((c) => c.misma || c.campos.some((x) => x.pregunta));
  const cambian = cambios.filter((c) => !c.nueva && !preguntan.includes(c));
  const clavesPorElegir = cambios.flatMap((c) => c.campos.filter((x) => x.pregunta).map((x) => `${c.clave}:${x.campo}`));
  const todoDelExcel = clavesPorElegir.length > 0 && clavesPorElegir.every((k) => elecciones[k] === 'excel');
  const elegir = (clave, valor) => onElegir({ ...elecciones, [clave]: valor });

  const lineas = (c) => c.campos.filter((x) => x.pregunta || x.elegido === 'excel').map((x) => (
    <div key={x.campo} className="cambios-excel-linea" data-pregunta={x.pregunta || undefined}>
      {x.pregunta ? (
        <Eleccion etiqueta={`${c.nombre}: ${x.campo}`} valor={x.elegido} alElegir={(v) => elegir(`${c.clave}:${x.campo}`, v)}
          opciones={[{ id: 'app', texto: `Dejar ${decir(x.campo, x.app)}` }, { id: 'excel', texto: `Usar ${decir(x.campo, x.excel)}` }]} />
      ) : <span className="tnum"><s>{decir(x.campo, x.app)}</s> <b>{decir(x.campo, x.excel)}</b></span>}
    </div>
  ));

  // Las nuevas se ven, marcadas, en la vista previa del plan.
  const visibles = preguntan.length + cambian.length;
  if (cambios.length > 0 && !visibles && !conservadas.length) return null;
  return (
    <section className="cambios-excel" aria-label="Cambios del Excel">
      <header>
        <strong>Cambios del Excel</strong>
        {clavesPorElegir.length > 1 && (
          <button type="button" className="btn-quiet" onClick={() => onElegir({ ...elecciones, ...Object.fromEntries(clavesPorElegir.map((k) => [k, todoDelExcel ? 'app' : 'excel'])) })}>
            {todoDelExcel ? 'Dejar todo lo de ArtTracker' : 'Usar todo lo del Excel'}
          </button>
        )}
      </header>
      {cambios.length === 0 && <p>El plan ya tiene todo lo que trae el Excel.</p>}
      {visibles > 0 && <ul>
        {preguntan.map((c) => (
          <li key={c.clave}>
            <span className="cambios-excel-que">
              <b>{c.nombre}</b>
              {c.misma ? <small className="tnum">{rango(c)}</small> : <small>Distinto en ArtTracker y en el Excel</small>}
            </span>
            <span className="cambios-excel-dato">
              {c.misma && (
                <div className="cambios-excel-linea" data-pregunta>
                  <span className="cambios-excel-duda">¿Es "{c.misma.nombre}"?</span>
                  <Eleccion etiqueta={`¿Es "${c.misma.nombre}"?`} valor={c.misma.elegido} alElegir={(v) => elegir(`${c.clave}:misma`, v)}
                    opciones={[{ id: 'si', texto: 'Sí, cambió de nombre' }, { id: 'no', texto: 'Es otra' }]} />
                </div>
              )}
              {lineas({ ...c, campos: c.campos.filter((x) => !(c.misma && x.campo === 'nombre')) })}
            </span>
          </li>
        ))}
        {cambian.map((c) => (
          <li key={c.clave}>
            <span className="cambios-excel-que"><b>{c.nombre}</b><small>Cambia en el Excel</small></span>
            <span className="cambios-excel-dato">{lineas(c)}</span>
          </li>
        ))}
      </ul>}
      {conservadas.length > 0 && <p>Se conserva lo cambiado en ArtTracker: {conservadas.slice(0, 6).map((c) => `${c.nombre} (${c.campos.join(', ')})`).join(', ')}{conservadas.length > 6 ? ` y ${conservadas.length - 6} más` : ''}.</p>}
    </section>
  );
}
