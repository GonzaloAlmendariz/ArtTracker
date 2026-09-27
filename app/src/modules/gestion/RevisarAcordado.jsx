// «Revisar lo acordado»: el paso final de la reunión. Lo que se escribió
// rápido con / @ $ # se lee como propuestas para el plan; ninguna viene
// marcada, y solo se crea lo que el dueño marque al registrar.
import { ESFUERZO_NIVELES, ESFUERZO_NORMAL, fmtCorto } from '../../lib/domain.js';
import { textoFactorEsfuerzo } from '../../components/ui.jsx';
import { fechaParaNuevaMicro } from '../../lib/sugerencias-plan.js';

export default function RevisarAcordado({ data, propuestas, marcadas, onAlternar, onAjustar }) {
  const personas = (data.responsables ?? []).filter((persona) => persona.estado !== 'inactivo');
  const macrosDe = (proyectoId) => (data.macros ?? []).filter((item) => item.proyectoId === proyectoId);
  // Pasar de macro a micro la deja en un día (el último que tenía); de micro a
  // macro conserva ese día como inicio y fin, para ampliarlo si hace falta.
  const cambiarDestino = (propuesta, valor) => {
    const [clase, id] = valor.split(':');
    if (clase === 'macro') {
      const destino = (data.macros ?? []).find((item) => item.id === id);
      // Sin fecha dicha, el mismo día que propondría «+ Micro» en esa macro.
      const dia = propuesta.sinFecha
        ? fechaParaNuevaMicro(destino, (data.micros ?? []).filter((item) => item.macroId === id)) ?? propuesta.fin
        : propuesta.fin;
      return onAjustar(propuesta.id, {
        tipo: 'micro', macroId: id, etapaId: destino?.etapaId ?? null, dias: 1, inicio: dia, fin: dia,
      });
    }
    return onAjustar(propuesta.id, { tipo: 'macro', macroId: null, etapaId: id || null, dias: null });
  };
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
          Estas líneas de la nota comprometen a alguien: tienen una acción, una persona o un
          plazo. Lo que ya se cumplió o ya está en el plan no aparece. Marca las que quieras
          agregar y ajusta lo que haga falta; las demás quedan solo en la nota.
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
                {/* Dónde va: como macro en una fase, o como micro dentro de una
                    macro. La nota sugiere uno; aquí se puede cambiar. */}
                <select
                  className="acordado-campo"
                  value={propuesta.tipo === 'micro' ? `macro:${propuesta.macroId}` : `fase:${propuesta.etapaId ?? ''}`}
                  onChange={(event) => cambiarDestino(propuesta, event.target.value)}
                  aria-label={`Dónde va ${propuesta.nombre}`}
                >
                  <optgroup label="Como macro en la fase">
                    {etapasDe(propuesta.proyectoId).map((etapa) => (
                      <option key={etapa.id} value={`fase:${etapa.id}`} data-titulo={etapa.nombre} data-detalle="Como macro en esta fase">Macro en {etapa.nombre}</option>
                    ))}
                  </optgroup>
                  {macrosDe(propuesta.proyectoId).length > 0 && (
                    <optgroup label="Como micro dentro de la macro">
                      {macrosDe(propuesta.proyectoId).map((item) => (
                        <option key={item.id} value={`macro:${item.id}`} data-titulo={item.nombre} data-detalle="Como micro dentro de esta macro">Micro en {item.nombre}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <select
                  className="acordado-campo"
                  value={propuesta.responsableId ?? ''}
                  onChange={(event) => onAjustar(propuesta.id, { responsableId: event.target.value || null })}
                  aria-label={`Responsable de ${propuesta.nombre}`}
                >
                  <option value="">{propuesta.responsableColectivo === 'equipo' ? 'Equipo' : 'Sin responsable'}</option>
                  {personas.map((persona) => (
                    <option key={persona.id} value={persona.id}>{persona.nombre}</option>
                  ))}
                </select>
                <select
                  className="acordado-campo"
                  value={String(propuesta.esfuerzo ?? ESFUERZO_NORMAL)}
                  onChange={(event) => onAjustar(propuesta.id, { esfuerzo: Number(event.target.value) })}
                  aria-label={`Esfuerzo de ${propuesta.nombre}, del 1 al 10`}
                  title="Esfuerzo del 1 al 10: cuánto pesa cada día en la carga"
                >
                  {ESFUERZO_NIVELES.map((nivel) => (
                    <option key={nivel} value={nivel}>
                      Esfuerzo {nivel}{nivel === ESFUERZO_NORMAL ? ' · normal' : ` · ×${textoFactorEsfuerzo(nivel).split(' ')[0]}`}
                    </option>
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
                {(() => {
                  // Una micro fuera de las fechas de su macro: se avisa aquí, antes
                  // de crearla, igual que lo marcaría el plan.
                  if (propuesta.tipo !== 'micro') return null;
                  const destino = (data.macros ?? []).find((item) => item.id === propuesta.macroId);
                  if (!destino?.inicio || (propuesta.fin >= destino.inicio && propuesta.fin <= destino.fin)) return null;
                  return <span data-aviso="">Fuera de su macro ({fmtCorto(destino.inicio)} al {fmtCorto(destino.fin)})</span>;
                })()}
                <span className="acordado-proyecto">{propuesta.proyectoNombre}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
