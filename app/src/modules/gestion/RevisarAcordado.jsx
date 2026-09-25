// «Revisar lo acordado»: el paso final de la reunión. Lo que se escribió
// rápido con / @ $ # se lee como propuestas para el plan; ninguna viene
// marcada, y solo se crea lo que el dueño marque al registrar.
export default function RevisarAcordado({ data, propuestas, marcadas, onAlternar, onAjustar }) {
  const personas = (data.responsables ?? []).filter((persona) => persona.estado !== 'inactivo');
  const macro = (id) => (data.macros ?? []).find((item) => item.id === id)?.nombre;
  const etapasDe = (proyectoId) => (data.proyectos ?? []).find((item) => item.id === proyectoId)?.etapas ?? [];
  // Cambiar una fecha la da por decidida; en una macro, el fin nunca queda
  // antes del inicio.
  const cambiarFecha = (propuesta, campo, valor) => {
    if (!valor) return;
    if (propuesta.tipo === 'micro') return onAjustar(propuesta.id, { inicio: valor, fin: valor, sinFecha: false });
    const inicio = campo === 'inicio' ? valor : propuesta.inicio;
    const fin = campo === 'fin' ? valor : propuesta.fin;
    return onAjustar(propuesta.id, {
      inicio: campo === 'fin' && fin < inicio ? fin : inicio,
      fin: campo === 'inicio' && fin < inicio ? inicio : fin,
      sinFecha: false,
    });
  };
  return (
    <section className="acordado" aria-label="Revisar lo acordado">
      <header className="acordado-head">
        <span className="micro-label">Revisar lo acordado</span>
        <p>
          Estas líneas de la nota tienen una acción, una persona o una fecha. Marca las
          que quieras agregar al plan y ajusta lo que haga falta; las demás quedan solo en la nota.
        </p>
      </header>
      <ul className="acordado-lista">
        {propuestas.map((propuesta) => {
          const marcada = marcadas.has(propuesta.id);
          const sinNombre = !propuesta.nombre.trim();
          return (
            <li key={propuesta.id} className="acordado-item" data-marcada={marcada || undefined}>
              <div className="acordado-marca">
                <input
                  type="checkbox"
                  checked={marcada && !sinNombre}
                  disabled={sinNombre}
                  onChange={() => onAlternar(propuesta.id)}
                  aria-label={`Agregar al plan: ${propuesta.nombre || 'sin nombre'}`}
                />
                <input
                  className="acordado-nombre"
                  value={propuesta.nombre}
                  onChange={(event) => onAjustar(propuesta.id, { nombre: event.target.value })}
                  aria-label="Nombre en el plan"
                  maxLength={120}
                />
              </div>
              <span className="acordado-detalle">
                <span>
                  {propuesta.tipo === 'micro'
                    ? <>Micro en <strong>{macro(propuesta.macroId)}</strong></>
                    : (
                      <>
                        Macro en la fase{' '}
                        <select
                          className="acordado-campo"
                          value={propuesta.etapaId ?? ''}
                          onChange={(event) => onAjustar(propuesta.id, { etapaId: event.target.value })}
                          aria-label={`Fase de ${propuesta.nombre}`}
                        >
                          {etapasDe(propuesta.proyectoId).map((etapa) => (
                            <option key={etapa.id} value={etapa.id}>{etapa.nombre}</option>
                          ))}
                        </select>
                      </>
                    )}
                </span>
                <select
                  className="acordado-campo"
                  value={propuesta.responsableId ?? ''}
                  onChange={(event) => onAjustar(propuesta.id, { responsableId: event.target.value || null })}
                  aria-label={`Responsable de ${propuesta.nombre}`}
                >
                  <option value="">Sin responsable</option>
                  {personas.map((persona) => (
                    <option key={persona.id} value={persona.id}>{persona.nombre}</option>
                  ))}
                </select>
                <span className="acordado-fechas" data-aviso={propuesta.sinFecha || undefined}>
                  {propuesta.sinFecha && <span>Sin fecha dicha:</span>}
                  {propuesta.tipo === 'micro' ? (
                    <input
                      type="date"
                      className="acordado-campo tnum"
                      value={propuesta.fin}
                      onChange={(event) => cambiarFecha(propuesta, 'fin', event.target.value)}
                      aria-label={`Día de ${propuesta.nombre}`}
                    />
                  ) : (
                    <>
                      <input
                        type="date"
                        className="acordado-campo tnum"
                        value={propuesta.inicio}
                        onChange={(event) => cambiarFecha(propuesta, 'inicio', event.target.value)}
                        aria-label={`Inicio de ${propuesta.nombre}`}
                      />
                      <span>al</span>
                      <input
                        type="date"
                        className="acordado-campo tnum"
                        value={propuesta.fin}
                        onChange={(event) => cambiarFecha(propuesta, 'fin', event.target.value)}
                        aria-label={`Fin de ${propuesta.nombre}`}
                      />
                    </>
                  )}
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
