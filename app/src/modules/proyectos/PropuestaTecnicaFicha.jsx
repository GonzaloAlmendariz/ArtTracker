// «Propuesta técnica y alcance» en la ficha: se lee el tipo y el resumen; se
// edita solo tras «Editar», sobre un borrador que se guarda o se descarta.
import { useEffect, useState } from 'react';
import { PROPUESTA_TIPOS, PROPUESTA_TIPO_LABEL } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { ViewRegion } from '../../components/ui.jsx';
import { IconEditar } from '../../lib/icons.js';

export default function PropuestaTecnicaFicha({ proyecto, esLectura, mutate }) {
  const [borrador, setBorrador] = useState(null);
  useEffect(() => { setBorrador(null); }, [proyecto.id]);
  const editando = Boolean(borrador) && !esLectura;
  const abrir = () => setBorrador({ propuestaTipo: proyecto.propuestaTipo ?? '', propuesta: proyecto.propuesta ?? '' });
  const cambios = editando && (
    borrador.propuestaTipo !== (proyecto.propuestaTipo ?? '') || borrador.propuesta !== (proyecto.propuesta ?? '')
  );
  const guardar = () => {
    if (!cambios) return;
    mutate(mut.actualizarFichaProyecto(proyecto.id, { propuestaTipo: borrador.propuestaTipo || null, propuesta: borrador.propuesta }));
    setBorrador(null);
  };
  const tipo = PROPUESTA_TIPO_LABEL[proyecto.propuestaTipo];

  return (
    <ViewRegion
      eyebrow="Alcance"
      title="Propuesta técnica y alcance"
      className="ficha-region-propuesta"
      bodyClassName="ficha-propuesta-body"
      actions={!esLectura && !editando && (
        <button type="button" className="btn-ghost" onClick={abrir}><IconEditar aria-hidden="true" />Editar</button>
      )}
    >
      {/* El tipo va en el cuerpo, junto al resumen: en el encabezado, con
          «Editar», partía el título en dos renglones (iPad, 17 dic). */}
      {!editando && tipo && <span className="chip ficha-propuesta-tipo" title="Tipo de propuesta">{tipo}</span>}
      {!editando ? (
        proyecto.propuesta?.trim()
          ? <p className="ficha-propuesta-texto">{proyecto.propuesta}</p>
          : <p className="ficha-propuesta-vacia">Sin resumen de la propuesta técnica: diseño metodológico, muestra y compromisos con el cliente</p>
      ) : (
        <form
          className="ficha-propuesta-form"
          onSubmit={(event) => { event.preventDefault(); guardar(); }}
          // Escape cierra sin cambios, como Cancelar; con texto nuevo no hace
          // nada para no perderlo (18 dic).
          onKeyDown={(event) => { if (event.key === 'Escape' && !cambios) { event.stopPropagation(); setBorrador(null); } }}
        >
          <select className="select ficha-tipo-select" aria-label="Tipo de propuesta técnica" value={borrador.propuestaTipo}
            onChange={(event) => setBorrador((actual) => ({ ...actual, propuestaTipo: event.target.value }))}>
            <option value="">Tipo de propuesta…</option>{PROPUESTA_TIPOS.map((item) => <option key={item} value={item}>{PROPUESTA_TIPO_LABEL[item]}</option>)}
          </select>
          <textarea id="f-propuesta" className="textarea ficha-propuesta-area" autoFocus value={borrador.propuesta}
            aria-label="Propuesta técnica y alcance" placeholder="Resumen del diseño metodológico, muestra y compromisos con el cliente"
            onChange={(event) => setBorrador((actual) => ({ ...actual, propuesta: event.target.value }))} />
          <div className="ficha-identidad-actions">
            <button type="button" className="btn-ghost" onClick={() => setBorrador(null)}>Cancelar</button>
            <button type="submit" className="btn-cta" disabled={!cambios}>Guardar cambios</button>
          </div>
        </form>
      )}
    </ViewRegion>
  );
}
