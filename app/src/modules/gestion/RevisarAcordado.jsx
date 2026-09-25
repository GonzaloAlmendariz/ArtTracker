// «Revisar lo acordado»: el paso final de la reunión. Lo que se escribió
// rápido con / @ $ # se lee como propuestas para el plan; ninguna viene
// marcada, y solo se crea lo que el dueño marque al registrar.
import { fmtCorto } from '../../lib/domain.js';

export default function RevisarAcordado({ data, propuestas, marcadas, onAlternar, onCambiarFase }) {
  const persona = (id) => (data.responsables ?? []).find((item) => item.id === id)?.nombre;
  const macro = (id) => (data.macros ?? []).find((item) => item.id === id)?.nombre;
  const etapasDe = (proyectoId) => (data.proyectos ?? []).find((item) => item.id === proyectoId)?.etapas ?? [];
  return (
    <section className="acordado" aria-label="Revisar lo acordado">
      <header className="acordado-head">
        <span className="micro-label">Revisar lo acordado</span>
        <p>
          Estas líneas de la nota tienen una acción, una persona o una fecha. Marca las
          que quieras agregar al plan; las demás quedan solo en la nota.
        </p>
      </header>
      <ul className="acordado-lista">
        {propuestas.map((propuesta) => {
          const marcada = marcadas.has(propuesta.id);
          const fechas = propuesta.tipo === 'micro' || propuesta.inicio === propuesta.fin
            ? fmtCorto(propuesta.fin)
            : `${fmtCorto(propuesta.inicio)} al ${fmtCorto(propuesta.fin)}`;
          return (
            <li key={propuesta.id} className="acordado-item" data-marcada={marcada || undefined}>
              <label className="acordado-marca">
                <input
                  type="checkbox"
                  checked={marcada}
                  onChange={() => onAlternar(propuesta.id)}
                  aria-label={`Agregar al plan: ${propuesta.nombre}`}
                />
                <span className="acordado-nombre">{propuesta.nombre}</span>
              </label>
              <span className="acordado-detalle">
                <span>
                  {propuesta.tipo === 'micro'
                    ? <>Micro en <strong>{macro(propuesta.macroId)}</strong></>
                    : (
                      <>
                        Macro en la fase{' '}
                        <select
                          className="acordado-fase"
                          value={propuesta.etapaId ?? ''}
                          onChange={(event) => onCambiarFase(propuesta.id, event.target.value)}
                          aria-label={`Fase de ${propuesta.nombre}`}
                        >
                          {etapasDe(propuesta.proyectoId).map((etapa) => (
                            <option key={etapa.id} value={etapa.id}>{etapa.nombre}</option>
                          ))}
                        </select>
                      </>
                    )}
                </span>
                <span>{persona(propuesta.responsableId) ?? 'Sin responsable'}</span>
                <span data-aviso={propuesta.sinFecha || undefined}>
                  {propuesta.sinFecha ? `Sin fecha dicha: ${fechas}` : fechas}
                </span>
                <span className="acordado-proyecto">{propuesta.proyectoNombre}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
