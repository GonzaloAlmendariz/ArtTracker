// «Propuesta técnica y alcance» en la ficha: se lee el tipo y el resumen; se
// edita solo tras «Editar», sobre un borrador que se guarda o se descarta.
import { useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { alcanceAlDia, alcanceContraPlan } from '../../lib/alcance-y-plan.js';
import { fmtCorto, PROPUESTA_TIPOS, PROPUESTA_TIPO_LABEL } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { ViewRegion } from '../../components/ui.jsx';
import { IconEditar } from '../../lib/icons.js';

export default function PropuestaTecnicaFicha({ data, proyecto, esLectura, mutate, abierta = false, onCerrar }) {
  const toast = useToast();
  const borradorNuevo = () => ({ propuestaTipo: proyecto.propuestaTipo ?? '', propuesta: proyecto.propuesta ?? '' });
  const [borrador, setBorradorInterno] = useState(() => (abierta ? borradorNuevo() : null));
  const setBorrador = (valor) => { setBorradorInterno(valor); if (valor === null) onCerrar?.(); };
  const editando = Boolean(borrador) && !esLectura;
  const abrir = () => setBorrador(borradorNuevo());
  const cambios = editando && (
    borrador.propuestaTipo !== (proyecto.propuestaTipo ?? '') || borrador.propuesta !== (proyecto.propuesta ?? '')
  );
  const guardar = () => {
    if (!cambios) return;
    mutate(mut.actualizarFichaProyecto(proyecto.id, { propuestaTipo: borrador.propuestaTipo || null, propuesta: borrador.propuesta }));
    setBorrador(null);
  };
  const tipo = PROPUESTA_TIPO_LABEL[proyecto.propuestaTipo];
  const escrito = Boolean(proyecto.propuesta?.trim());
  // Las fechas del texto que el plan ya cambió: se ofrece ponerlas al día.
  const avisos = editando || esLectura || !data ? [] : alcanceContraPlan(data, proyecto);
  const ponerAlDia = (aviso) => aplicarConDeshacer({
    toast, mutate, uniqueID: 'alcance-al-dia', colecciones: ['proyectos'], mensaje: `El alcance dice ahora ${fmtCorto(aviso.plan)}`,
    cambio: mut.actualizarFichaProyecto(proyecto.id, { propuesta: alcanceAlDia(proyecto.propuesta, aviso) }),
  });

  return (
    <ViewRegion
      title="Alcance"
      className={`ficha-region-propuesta ${!editando && !escrito ? 'ficha-solo-titulo' : ''}`.trim()}
      meta={!editando && !escrito ? <span>Sin escribir</span> : null}
      bodyClassName="ficha-propuesta-body"
      actions={!esLectura && !editando && (
        <button type="button" className="btn-ghost" onClick={abrir}><IconEditar aria-hidden="true" />Editar</button>
      )}
    >
      {/* El tipo va en el cuerpo, junto al resumen: en el encabezado, con
          «Editar», partía el título en dos renglones (iPad, 17 dic). */}
      {!editando && tipo && <span className="chip ficha-propuesta-tipo" title="Tipo de propuesta">{tipo}</span>}
      {!editando ? (
        <>
          {escrito && <p className="ficha-propuesta-texto">{proyecto.propuesta}</p>}
          {avisos.length > 0 && (
            <ul className="ficha-alcance-avisos" aria-label="Fechas distintas a las del plan">
              {avisos.map((a) => (
                <li key={`${a.id}:${a.en}`}>
                  <span><strong>{a.nombre}</strong><small>Alcance: {fmtCorto(a.escrita)}. Plan: {fmtCorto(a.plan)}</small></span>
                  <button type="button" className="btn-ghost" onClick={() => ponerAlDia(a)}>Actualizar el texto</button>
                </li>
              ))}
            </ul>
          )}
        </>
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
            <option value="">Tipo de propuesta</option>{PROPUESTA_TIPOS.map((item) => <option key={item} value={item}>{PROPUESTA_TIPO_LABEL[item]}</option>)}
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
