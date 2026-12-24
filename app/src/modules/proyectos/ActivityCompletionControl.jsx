import { useContext, useState } from 'react';
import { UNSAFE_NavigationContext as NavigationContext } from 'react-router-dom';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { bloqueoFinalizacionActividad, ESTADO_ENTREGABLE_LABEL, ESTADO_LABEL, fechaDeEntrega, fmtCorto, fmtLargo, ROL_LABEL } from '../../lib/domain.js';
import {
  EJECUTORES_REALIZACION,
  leerRealizacionActividad,
} from '../../lib/activity-completion.js';
import { IconActual as IconMarcaHecha, IconEnCurso, IconEquipo, IconHecha, IconPendiente, IconProyecto } from '../../lib/icons.js';
import { useEspacio } from '../../lib/use-espacio.js';
import { Avatar } from '../../components/ui.jsx';
import { useStoreOpcional } from '../../lib/store.jsx';
import { pideConfirmarInicio, requisitoDeActividad } from '../../lib/aprobacion-final.js';
import './activity-completion.css';

const nombrePersona = (responsable) => responsable?.nombre ?? 'Persona no disponible';

export default function ActivityCompletionControl({
  actividad,
  kind,
  responsables = [],
  mode = 'row',
  onConfirmar,
  onReabrir,
  onCambiarEstado,
  completionBlockedReason: bloqueoPropio,
  aviso = null,
}) {
  const { organizacion } = useEspacio();
  const navegacion = useContext(NavigationContext);
  const abrirEntregable = (id) => navegacion?.navigator?.push(
    `/proyectos/${encodeURIComponent(guardada.proyectoId)}/insumos-entregables?entregable=${encodeURIComponent(id)}`,
  );
  // Tanda 4: si espera una aprobación que falta, no empieza ni se cierra desde
  // aquí; se sigue con «Empezar igual» en su detalle, que deja quién confirmó.
  const store = useStoreOpcional();
  const guardada = store?.data && actividad
    ? (store.data[kind === 'micro' ? 'micros' : 'macros'] ?? []).find((item) => item.id === actividad.id) ?? null
    : null;
  const inicioBloqueado = guardada && pideConfirmarInicio(store.data, guardada)
    ? `${requisitoDeActividad(store.data, guardada).aviso}. Para seguir sin ella, usa "Empezar igual" en su detalle.`
    : null;
  // Con un entregable abierto la actividad no se cierra: se dice cuál y se llega a él.
  const pendientes = guardada && actividad.estado !== 'hecha' ? bloqueoFinalizacionActividad(store.data, kind, guardada.id).pendientes : [];
  const porEntregables = pendientes.length === 0 ? null
    : pendientes.length === 1 ? 'Falta enviar el entregable' : `Faltan enviar ${pendientes.length} entregables`;
  const completionBlockedReason = bloqueoPropio || inicioBloqueado || porEntregables;
  const realizacion = leerRealizacionActividad(actividad);
  const [abierto, setAbierto] = useState(false);
  const [ejecutor, setEjecutor] = useState(EJECUTORES_REALIZACION.PULSO);
  const [responsableIds, setResponsableIds] = useState([]);
  const esRealizada = actividad?.estado === 'hecha';
  const cierreBloqueado = !esRealizada && Boolean(completionBlockedReason);

  const responsablesPorId = new Map(responsables.map((responsable) => [responsable.id, responsable]));
  // Primero quien la tiene asignada (o la registró): viene marcado y no debe
  // quedar escondido al final de la lista.
  const vieneMarcado = (responsable) => (realizacion?.responsableIds?.length
    ? realizacion.responsableIds.includes(responsable.id)
    : responsable.id === actividad?.responsableId);
  const responsablesElegibles = responsables
    .filter((responsable) => responsable.estado !== 'retirado' || responsableIds.includes(responsable.id))
    .sort((a, b) => Number(vieneMarcado(b)) - Number(vieneMarcado(a)));
  const responsablesRegistrados = (realizacion?.responsableIds ?? [])
    .map((id) => responsablesPorId.get(id))
    .filter(Boolean);
  const resumenPersonas = responsablesRegistrados.map(nombrePersona).join(', ');
  const tituloEstado = cierreBloqueado
    ? 'Cierre bloqueado'
    : realizacion?.ejecutor === EJECUTORES_REALIZACION.PULSO
    ? `Realizado por ${organizacion}`
    : realizacion?.ejecutor === EJECUTORES_REALIZACION.CLIENTE
      ? 'Realizado por el cliente'
      : esRealizada ? 'Realizado' : 'Marcar como hecha';
  const detalleEstado = cierreBloqueado
    ? completionBlockedReason
    : realizacion?.ejecutor === EJECUTORES_REALIZACION.PULSO
    ? resumenPersonas || `Equipo ${organizacion}`
    : realizacion?.ejecutor === EJECUTORES_REALIZACION.CLIENTE
      ? 'Confirmado por el cliente'
      : esRealizada
        ? 'Falta registrar quién la hizo'
        : actividad?.estado === 'en_curso' ? 'Actividad actualmente en curso' : `Indica si lo hizo ${organizacion} o el cliente`;

  const abrirConfirmacion = () => {
    const ejecutorInicial = realizacion?.ejecutor ?? EJECUTORES_REALIZACION.PULSO;
    const idsIniciales = realizacion?.responsableIds?.length
      ? realizacion.responsableIds
      : actividad?.responsableId ? [actividad.responsableId] : [];
    setEjecutor(ejecutorInicial);
    setResponsableIds(idsIniciales);
    setAbierto(true);
  };

  const alternarResponsable = (id) => {
    setResponsableIds((actuales) => actuales.includes(id)
      ? actuales.filter((actual) => actual !== id)
      : [...actuales, id]);
  };

  const confirmar = () => {
    if (cierreBloqueado) return;
    if (ejecutor === EJECUTORES_REALIZACION.PULSO && responsableIds.length === 0) return;
    onConfirmar?.({
      kind,
      id: actividad.id,
      ejecutor,
      responsableIds: ejecutor === EJECUTORES_REALIZACION.PULSO ? responsableIds : [],
      confirmadoEn: new Date().toISOString(),
    });
    setAbierto(false);
  };

  const cambiarEstadoAbierto = () => {
    const estado = actividad?.estado === 'en_curso' ? 'pendiente' : 'en_curso';
    onCambiarEstado?.({ kind, id: actividad.id, estado });
    setAbierto(false);
  };

  // «compacto»: en listas densas (Plan de trabajo) basta la marca; el estado
  // completo va en el título y en el nombre accesible.
  const compacto = mode === 'compacto';
  const trigger = (
    <button
      type="button"
      className={`activity-completion-trigger is-${esRealizada ? 'done' : actividad?.estado ?? 'pending'} ${cierreBloqueado ? 'is-blocked' : ''} ${compacto ? 'is-compacto' : ''}`}
      aria-haspopup="dialog"
      aria-label={`${tituloEstado}: ${actividad?.nombre ?? 'actividad'}. ${detalleEstado}`}
      title={compacto ? `${tituloEstado}. ${detalleEstado}` : undefined}
      onClick={abrirConfirmacion}
    >
      <span className="activity-completion-mark">{compacto && esRealizada ? <IconMarcaHecha aria-hidden="true" strokeWidth={3} />
        : compacto && actividad?.estado === 'en_curso' ? <IconEnCurso aria-hidden="true" />
        // Pendiente = círculo vacío; el visto se asoma al pasar. Con el visto
        // siempre puesto, todo el plan parecía terminado.
        : compacto ? <><IconPendiente aria-hidden="true" /><IconMarcaHecha className="activity-completion-asoma" aria-hidden="true" strokeWidth={3} /></>
        : <IconHecha aria-hidden="true" />}</span>
      {!compacto && (
        <span className="activity-completion-copy">
          <strong>{tituloEstado}</strong>
          <small title={detalleEstado}>{detalleEstado}</small>
        </span>
      )}
      {/* En la lista compacta, quién la hizo va en el título, no encima del check. */}
      {!compacto && responsablesRegistrados.length > 0 && (
        <span className="activity-completion-people" aria-hidden="true">
          {responsablesRegistrados.slice(0, 2).map((responsable) => (
            <Avatar key={responsable.id} resp={responsable} title={responsable.nombre} />
          ))}
          {responsablesRegistrados.length > 2 && <i>+{responsablesRegistrados.length - 2}</i>}
        </span>
      )}
    </button>
  );

  return (
    <>
      {mode === 'panel' ? (
        // Detalle de la actividad (18 dic): una fila «Estado» como las demás
        // del panel, con su acción al lado; sin caja dentro de otra caja ni
        // la frase de quién la hizo antes de tiempo.
        <section className={`detalle-seccion activity-completion-estado${esRealizada ? ' is-done' : ''}${cierreBloqueado ? ' is-blocked' : ''}`} aria-label="Estado de la actividad">
          <h3 className="detalle-rotulo"><IconHecha aria-hidden="true" />Estado</h3>
          <div className="activity-completion-estado-fila">
            <span className="activity-completion-estado-texto">
              <span className="activity-completion-estado-linea">
                <strong><i className={`activity-completion-punto estado-${actividad?.estado ?? 'pendiente'}`} aria-hidden="true" />
                  {esRealizada ? tituloEstado : ESTADO_LABEL[actividad?.estado] ?? 'Pendiente'}</strong>
                {aviso}
              </span>
              {esRealizada && resumenPersonas && <small>{resumenPersonas}</small>}
              {cierreBloqueado && <small>{completionBlockedReason}</small>}
            </span>
            <button type="button" className={esRealizada ? 'btn-ghost' : 'btn-cta'} aria-haspopup="dialog" onClick={abrirConfirmacion}>
              {esRealizada ? 'Editar' : <><IconHecha aria-hidden="true" />Marcar como hecha</>}
            </button>
          </div>
        </section>
      ) : trigger}

      {abierto && (
        <Dialog
          isOpen
          onOpenChange={(open) => !open && setAbierto(false)}
          purpose="form"
          width="var(--dialog-width-form)"
        >
          <AppDialogHeader
            title={esRealizada ? 'Editar confirmación' : 'Marcar como hecha'}
            subtitle={`${kind === 'macro' ? 'Macro' : 'Micro'} "${actividad.nombre}"`}
            onClose={() => setAbierto(false)}
          />
          <div className="astryx-dialog-cuerpo activity-completion-dialog">
            {pendientes.length > 0 ? (
              <>
                <p className="activity-completion-intro">{pendientes.length === 1
                  ? 'Se cierra cuando se envíe su entregable:' : 'Se cierra cuando se envíen sus entregables:'}</p>
                <ul className="activity-completion-faltan">
                  {pendientes.map((e) => (
                    <li key={e.id}>
                      <span><strong>{e.nombre}</strong><small>{ESTADO_ENTREGABLE_LABEL[e.estado] ?? 'Pendiente'}{fechaDeEntrega(e) ? `, para el ${fmtCorto(e.fecha)}` : ''}</small></span>
                      <button type="button" className="btn-ghost" onClick={() => { setAbierto(false); abrirEntregable(e.id); }}>Abrir entregable</button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
            <>
            <p className="activity-completion-intro">
              Elige quién ejecutó el trabajo. Este registro se mostrará en Plan y Gantt.
            </p>
            {cierreBloqueado && (
              <p className="activity-completion-blocked" role="status">
                <IconHecha aria-hidden="true" /> <strong>Antes de cerrar:</strong> {completionBlockedReason}
              </p>
            )}

            <fieldset className="activity-completion-options">
              <legend>¿Quién realizó la actividad?</legend>
              <button
                type="button"
                role="radio"
                aria-checked={ejecutor === EJECUTORES_REALIZACION.PULSO}
                className={ejecutor === EJECUTORES_REALIZACION.PULSO ? 'is-selected' : ''}
                onClick={() => setEjecutor(EJECUTORES_REALIZACION.PULSO)}
              >
                <span><IconEquipo aria-hidden="true" /></span>
                <strong>Equipo {organizacion}</strong>
                <small>Registra una o más personas responsables.</small>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={ejecutor === EJECUTORES_REALIZACION.CLIENTE}
                className={ejecutor === EJECUTORES_REALIZACION.CLIENTE ? 'is-selected' : ''}
                onClick={() => setEjecutor(EJECUTORES_REALIZACION.CLIENTE)}
              >
                <span><IconProyecto aria-hidden="true" /></span>
                <strong>Cliente</strong>
                <small>Hito completado por el cliente</small>
              </button>
            </fieldset>

            {ejecutor === EJECUTORES_REALIZACION.PULSO && (
              <fieldset className="activity-completion-team">
                <legend>Responsables que lo realizaron</legend>
                <p>{actividad?.responsableId
                  ? 'El responsable asignado ya está seleccionado. Puedes añadir a otras personas.'
                  : 'Esta actividad no tiene responsable asignado. Selecciona a una o más personas que la realizaron.'}</p>
                <div>
                  {responsablesElegibles.map((responsable) => (
                    <label key={responsable.id}>
                      <input
                        type="checkbox"
                        checked={responsableIds.includes(responsable.id)}
                        onChange={() => alternarResponsable(responsable.id)}
                      />
                      <Avatar resp={responsable} title={responsable.nombre} />
                      <span><strong>{responsable.nombre}</strong><small>{ROL_LABEL[responsable.rol] ?? 'Sin cargo definido'}</small></span>
                    </label>
                  ))}
                  {responsablesElegibles.length === 0 && (
                    <p className="activity-completion-empty">No hay integrantes activos disponibles. Asigna o activa una persona antes de confirmar por {organizacion}.</p>
                  )}
                </div>
              </fieldset>
            )}

            </>
            )}

            {realizacion?.confirmadoEn && (
              <p className="activity-completion-history">
                Confirmación registrada el {fmtLargo(realizacion.confirmadoEn.slice(0, 10))}.
              </p>
            )}

            <footer className="activity-completion-actions">
              {esRealizada && (
                <button type="button" className="btn-ghost activity-completion-reset" onClick={() => {
                  onReabrir?.({ kind, id: actividad.id });
                  setAbierto(false);
                }}>
                  Volver a pendiente
                </button>
              )}
              {!esRealizada && !inicioBloqueado && (
                <button type="button" className="btn-ghost" onClick={cambiarEstadoAbierto}>
                  {actividad?.estado === 'en_curso' ? 'Volver a pendiente' : 'Marcar en curso'}
                </button>
              )}
              <span />
              <button type="button" className="btn-ghost" onClick={() => setAbierto(false)}>Cancelar</button>
              {pendientes.length === 0 && <button
                type="button"
                className="btn-cta"
                disabled={cierreBloqueado || (ejecutor === EJECUTORES_REALIZACION.PULSO && responsableIds.length === 0)}
                onClick={confirmar}
              >
                <IconHecha aria-hidden="true" /> {esRealizada ? 'Guardar confirmación' : 'Marcar como hecha'}
              </button>}
            </footer>
          </div>
        </Dialog>
      )}
    </>
  );
}
