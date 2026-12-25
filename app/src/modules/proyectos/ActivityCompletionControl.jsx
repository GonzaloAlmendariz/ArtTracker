import { useContext, useRef, useState } from 'react';
import { UNSAFE_NavigationContext as NavigationContext } from 'react-router-dom';
import { Popover } from '@astryxdesign/core/Popover';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import { bloqueoFinalizacionActividad, ESTADO_ENTREGABLE_LABEL, ESTADO_LABEL, fechaDeEntrega, fmtCorto, hoyISO, responsablesDeActividad, ROL_LABEL } from '../../lib/domain.js';
import { cierreDeUnToque, momentoDelDia } from '../../lib/cierre-de-un-toque.js';
import {
  EJECUTORES_REALIZACION,
  leerRealizacionActividad,
} from '../../lib/activity-completion.js';
import { IconActual as IconMarcaHecha, IconEnCurso, IconEquipo, IconHecha, IconPendiente, IconProyecto } from '../../lib/icons.js';
import { useEspacio } from '../../lib/use-espacio.js';
import { Avatar } from '../../components/ui.jsx';
import { diaDelRegistro as diaDe } from '../../lib/momento-dia.js';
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
  // Con un entregable abierto no se guarda el cierre: se dice cuál falta y se llega a él.
  const pendientes = guardada && guardada.estado !== 'hecha' && !bloqueoPropio && !inicioBloqueado
    ? bloqueoFinalizacionActividad(store.data, kind, guardada.id).pendientes : [];
  const faltaEntregable = pendientes.length
    ? `Falta cerrar ${pendientes.length === 1 ? `"${pendientes[0].nombre}"` : `${pendientes.length} entregables`}` : null;
  const completionBlockedReason = bloqueoPropio || inicioBloqueado || faltaEntregable;
  const realizacion = leerRealizacionActividad(actividad);
  const [abierto, setAbierto] = useState(false);
  const [ejecutor, setEjecutor] = useState(EJECUTORES_REALIZACION.PULSO);
  const [responsableIds, setResponsableIds] = useState([]);
  const hoy = hoyISO();
  const [dia, setDia] = useState(hoy);
  const [preguntaDia, setPreguntaDia] = useState(false);
  const esRealizada = actividad?.estado === 'hecha';
  const cierreBloqueado = !esRealizada && Boolean(completionBlockedReason);

  const responsablesPorId = new Map(responsables.map((responsable) => [responsable.id, responsable]));
  // Primero quien la tiene asignada (o la registró): viene marcado y no debe
  // quedar escondido al final de la lista.
  const vieneMarcado = (responsable) => (realizacion?.responsableIds?.length
    ? realizacion.responsableIds.includes(responsable.id)
    : responsablesDeActividad(actividad).includes(responsable.id));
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
        : null;

  const deUnToque = store?.data && !cierreBloqueado
    ? cierreDeUnToque(store.data, guardada, kind, hoy) : { modo: 'ventana' };

  const abrirConfirmacion = () => {
    const ejecutorInicial = realizacion?.ejecutor ?? EJECUTORES_REALIZACION.PULSO;
    const idsIniciales = realizacion?.responsableIds?.length
      ? realizacion.responsableIds
      : deUnToque.ids?.length ? deUnToque.ids : responsablesDeActividad(actividad);
    setEjecutor(ejecutorInicial);
    setResponsableIds(idsIniciales);
    setDia(realizacion?.confirmadoEn ? diaDe(realizacion.confirmadoEn) : hoy);
    setAbierto(true);
  };

  // El aviso dice a nombre de quién quedó y deja corregirlo.
  const cerrarDeUnToque = (diaHecho = hoy) => {
    setPreguntaDia(false);
    const ids = deUnToque.ids;
    onConfirmar?.({
      kind, id: actividad.id, ejecutor: EJECUTORES_REALIZACION.PULSO, responsableIds: ids, confirmadoEn: momentoDelDia(diaHecho, hoy),
    }, {
      aNombreDe: ids.map((id) => nombrePersona(responsablesPorId.get(id))).join(' y '),
      alCorregir: () => {
        setEjecutor(EJECUTORES_REALIZACION.PULSO);
        setResponsableIds(ids);
        setDia(diaHecho);
        setAbierto(true);
      },
    });
  };
  const alTocar = () => (deUnToque.modo === 'directo' ? cerrarDeUnToque() : abrirConfirmacion());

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
      // Al corregir solo quién la hizo, el registro conserva su momento.
      confirmadoEn: realizacion?.confirmadoEn && diaDe(realizacion.confirmadoEn) === dia ? realizacion.confirmadoEn : momentoDelDia(dia, hoy),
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
  const preguntar = deUnToque.modo === 'que-dia';
  const conPregunta = (boton) => (preguntar ? (
    <Popover isOpen={preguntaDia} onOpenChange={setPreguntaDia} placement="below" alignment="start"
      label={`Día en que se hizo "${actividad?.nombre}"`} closeButtonLabel="Cerrar"
      content={(
        <div className="completion-dia">
          <strong>¿Qué día se hizo?</strong>
          <button type="button" className="btn-ghost tnum" onClick={() => cerrarDeUnToque(deUnToque.previsto)}>El {fmtCorto(deUnToque.previsto)}, como estaba previsto</button>
          <button type="button" className="btn-ghost" onClick={() => cerrarDeUnToque(hoy)}>Hoy</button>
          <button type="button" className="btn-ghost" onClick={() => { setPreguntaDia(false); abrirConfirmacion(); }}>Otro día u otra persona</button>
        </div>
      )}>
      {boton}
    </Popover>
  ) : boton);
  // El visto se dibuja solo si se cerró a la vista, no al abrir la lista.
  const naceHecha = useRef(esRealizada);
  if (!esRealizada) naceHecha.current = false;
  const trigger = conPregunta(
    <button
      type="button"
      className={`activity-completion-trigger is-${esRealizada ? 'done' : actividad?.estado ?? 'pending'} ${cierreBloqueado ? 'is-blocked' : ''} ${compacto ? 'is-compacto' : ''}`}
      data-recien-hecha={(esRealizada && !naceHecha.current) || undefined}
      aria-haspopup={deUnToque.modo === 'directo' ? undefined : 'dialog'}
      aria-label={[`${tituloEstado}: ${actividad?.nombre ?? 'actividad'}`, detalleEstado].filter(Boolean).join('. ')}
      title={compacto ? [tituloEstado, detalleEstado].filter(Boolean).join('. ') : undefined}
      onClick={preguntar ? undefined : alTocar}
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
            {/* De un toque ya no pasa por la ventana, que tenía este cambio. */}
            {['directo', 'que-dia'].includes(deUnToque.modo) && onCambiarEstado && (
              <button type="button" className="btn-quiet" onClick={cambiarEstadoAbierto}>{actividad?.estado === 'en_curso' ? 'Volver a pendiente' : 'En curso'}</button>
            )}
            {conPregunta(<button type="button" className={esRealizada ? 'btn-ghost' : 'btn-cta'} aria-haspopup={deUnToque.modo === 'directo' ? undefined : 'dialog'} onClick={preguntar ? undefined : alTocar}>
              {esRealizada ? 'Corregir' : <><IconHecha aria-hidden="true" />Marcar como hecha</>}
            </button>)}
          </div>
        </section>
      ) : mode === 'boton' ? conPregunta(
        // El botón principal de un detalle que ya dice el estado (Calendario).
        <button type="button" className="btn-cta" aria-haspopup={deUnToque.modo === 'directo' ? undefined : 'dialog'} onClick={preguntar ? undefined : alTocar}>
          <IconHecha aria-hidden="true" />Marcar como hecha
        </button>,
      ) : trigger}

      {abierto && (
        <Dialog
          isOpen
          onOpenChange={(open) => !open && setAbierto(false)}
          purpose="form"
          width="var(--dialog-width-form)"
        >
          <AppDialogHeader
            title={esRealizada ? 'Marcada como hecha' : 'Marcar como hecha'}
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
            {cierreBloqueado && (
              <p className="activity-completion-blocked" role="status">
                <IconHecha aria-hidden="true" /> <strong>Antes de cerrar:</strong> {completionBlockedReason}
              </p>
            )}

            <fieldset className="activity-completion-options">
              <legend>¿Quién la hizo?</legend>
              <button
                type="button"
                role="radio"
                aria-checked={ejecutor === EJECUTORES_REALIZACION.PULSO}
                className={ejecutor === EJECUTORES_REALIZACION.PULSO ? 'is-selected' : ''}
                onClick={() => setEjecutor(EJECUTORES_REALIZACION.PULSO)}
              >
                <span><IconEquipo aria-hidden="true" /></span>
                <strong>Equipo {organizacion}</strong>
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
              </button>
            </fieldset>

            {ejecutor === EJECUTORES_REALIZACION.PULSO && (
              <fieldset className="activity-completion-team">
                <legend>Personas</legend>
                {responsableIds.length === 0 && responsablesElegibles.length > 0 && <p role="status">Selecciona al menos una persona.</p>}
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

            {!cierreBloqueado && (
              <div className="activity-completion-dia">
                <AppDateField label="Día en que se hizo" value={dia} max={hoy} plazoDe={null} onChange={(v) => v && setDia(v)} />
              </div>
            )}
            </>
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
                <IconHecha aria-hidden="true" /> {esRealizada ? 'Guardar' : 'Marcar como hecha'}
              </button>}
            </footer>
          </div>
        </Dialog>
      )}
    </>
  );
}
