import { useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { useStore } from '../lib/store.jsx';
import * as mut from '../lib/mutators.js';
import { ESTADO_RESOLUCION_LABEL, ESTADOS_RESOLUCION_COMITE, fechaSeguimientoComite, prepararComiteCartera } from '../lib/committee-planning.js';
import { fmtCorto } from '../lib/domain.js';
import { responsablesActivos } from '../lib/team-management.js';
import { IconCalendario, IconCompuerta, IconParticipantes } from '../lib/icons.js';
import ConfirmActionDialog from './ConfirmActionDialog.jsx';
import ProyectoIdentidad from './ProyectoIdentidad.jsx';
import './comite-cartera.css';

const PRIORIDAD = { critica: 'Crítica', alta: 'Alta', media: 'Media' };

export default function ComiteCartera({ data, hoy, abrirCalendario }) {
  const [actaAbierta, setActaAbierta] = useState(false);
  const [resoluciones, setResoluciones] = useState({});
  const [confirmacion, setConfirmacion] = useState(null);
  const { mutate } = useStore();
  const toast = useToast();
  const plan = useMemo(() => prepararComiteCartera(data, hoy), [data, hoy]);
  const agenda = plan.programado?.origenComite?.agenda ?? plan.agenda;
  const responsables = useMemo(() => new Map(data.responsables.map((persona) => [persona.id, persona])), [data.responsables]);
  const responsablesDisponibles = useMemo(() => responsablesActivos(data), [data]);
  const proyectos = useMemo(() => new Map(data.proyectos.map((proyecto) => [proyecto.id, proyecto])), [data.proyectos]);
  const iniciarActa = () => {
    setResoluciones(Object.fromEntries(agenda.map((item) => [item.itemId, {
      estado: 'aprobada', acuerdo: '', responsableId: item.responsableId
        ?? (item.responsableIds?.length === 1 ? item.responsableIds[0] : ''),
      seguimientoFecha: fechaSeguimientoComite(hoy),
    }])));
    setActaAbierta(true);
  };
  const actualizarResolucion = (itemId, patch) => setResoluciones((actuales) => ({
    ...actuales, [itemId]: { ...actuales[itemId], ...patch },
  }));
  const actaValida = agenda.length > 0 && agenda.every((item) => {
    const resolucion = resoluciones[item.itemId];
    return resolucion?.acuerdo.trim() && resolucion.responsableId
      && (resolucion.estado === 'aprobada' || resolucion.seguimientoFecha >= hoy);
  });
  const cerrarActa = () => actaValida && setConfirmacion('cerrar');
  const confirmarCierre = () => {
    if (!actaValida) return;
    mutate(mut.cerrarComiteCartera({
      eventoId: plan.programado.id,
      fecha: hoy,
      resoluciones: agenda.map((item) => ({ itemId: item.itemId, ...resoluciones[item.itemId] })),
    }));
    setActaAbierta(false);
    setConfirmacion(null);
    toast({ body: 'Acta cerrada. Los acuerdos quedaron registrados.', uniqueID: 'portfolio-committee-minutes' });
  };
  const programar = () => plan.recomendado && setConfirmacion('programar');
  const confirmarProgramacion = () => {
    if (!plan.recomendado) return;
    setConfirmacion(null);
    // El mutador vuelve a comprobar disponibilidad: si rechaza, no se anuncia
    // un comité que no existe.
    if (mut.programarComiteCartera(plan)(data) === data) {
      toast({ body: 'No se pudo programar: el horario propuesto ya no está libre para todos. Revisa el calendario y vuelve a intentarlo.', type: 'error', uniqueID: 'portfolio-committee' });
      return;
    }
    mutate(mut.programarComiteCartera(plan));
    toast({ body: 'Reunión de estatus programada con su agenda', uniqueID: 'portfolio-committee' });
  };

  return (
    <div className="comite-cartera">
      <section className={`comite-agenda ${actaAbierta ? 'is-acta' : ''}`} aria-labelledby="comite-agenda-title">
        <header>
          <span><span className="micro-label">{plan.programado ? 'Agenda fija' : 'Temas por prioridad'}</span><h3 id="comite-agenda-title">Decisiones para la reunión</h3></span>
          <b className="tnum">{agenda.length}</b>
        </header>
        <div role="list" aria-label="Agenda de la reunión de estatus por prioridad">
          {agenda.map((item, indice) => {
            const proyecto = proyectos.get(item.proyectoId);
            const responsable = responsables.get(item.responsableId);
            const responsablesItem = (item.responsableIds ?? []).map((id) => responsables.get(id)).filter(Boolean);
            const duenoAgenda = responsablesItem.length > 1
              ? `Compartido · ${responsablesItem.length}`
              : responsable?.nombre?.split(' ')[0] ?? responsablesItem[0]?.nombre?.split(' ')[0] ?? 'Por asignar';
            return (
              <article className={actaAbierta ? 'is-acta' : ''} role="listitem" data-prioridad={item.prioridad} key={item.itemId}>
                <span className="comite-numero tnum">{String(indice + 1).padStart(2, '0')}</span>
                <div>
                  <header><span>{PRIORIDAD[item.prioridad] ?? 'Revisión'}</span>{proyecto && <ProyectoIdentidad proyecto={proyecto} size="micro" mostrarCodigo={false} />}</header>
                  <h4>{item.titulo}</h4>
                  <p><IconCompuerta aria-hidden="true" /><span><small>Qué hay que decidir</small><strong>{item.decision}</strong></span></p>
                </div>
                <span className="comite-dueno"><small>Conduce</small><strong>{duenoAgenda}</strong></span>
                {actaAbierta && <div className="comite-resolucion">
                  <label><span>Resultado</span><select value={resoluciones[item.itemId]?.estado ?? 'aprobada'} onChange={(e) => actualizarResolucion(item.itemId, { estado: e.target.value })} aria-label={`Resultado de ${item.titulo}`}>
                    {ESTADOS_RESOLUCION_COMITE.map((estado) => <option value={estado} key={estado}>{ESTADO_RESOLUCION_LABEL[estado]}</option>)}
                  </select></label>
                  <label className="is-acuerdo"><span>Acuerdo adoptado</span><input value={resoluciones[item.itemId]?.acuerdo ?? ''} onChange={(e) => actualizarResolucion(item.itemId, { acuerdo: e.target.value })} maxLength={500} placeholder="Decisión, condición o alcance acordado…" aria-label={`Acuerdo de ${item.titulo}`} /></label>
                  <label><span>Responsable</span><select value={resoluciones[item.itemId]?.responsableId ?? ''} onChange={(e) => actualizarResolucion(item.itemId, { responsableId: e.target.value })} aria-label={`Responsable del acuerdo ${item.titulo}`}>
                    <option value="">Por asignar</option>
                    {responsablesDisponibles.map((persona) => <option value={persona.id} key={persona.id}>{persona.nombre}</option>)}
                  </select></label>
                  {resoluciones[item.itemId]?.estado !== 'aprobada' && <label><span>Seguimiento</span><input type="date" min={hoy} value={resoluciones[item.itemId]?.seguimientoFecha ?? ''} onChange={(e) => actualizarResolucion(item.itemId, { seguimientoFecha: e.target.value })} aria-label={`Fecha de seguimiento ${item.titulo}`} /></label>}
                </div>}
              </article>
            );
          })}
          {!agenda.length && <div className="comite-vacio"><IconCompuerta aria-hidden="true" /><span><strong>Sin decisiones pendientes</strong><small>La agenda se llena cuando hay alertas que requieren una decisión.</small></span></div>}
        </div>
      </section>

      <aside className="comite-programacion">
        <span className="comite-programacion-icon"><IconCalendario aria-hidden="true" /></span>
        {plan.programado ? <>
          <span className="micro-label">Próxima reunión</span>
          <h3>{fmtCorto(plan.programado.fecha)} · {plan.programado.horaInicio}–{plan.programado.horaFin}</h3>
          <p>Agenda lista para {plan.programado.responsableIds?.length ?? 0} participantes, con aviso 30 minutos antes.</p>
          {plan.nuevas.length > 0 && <span className="comite-nuevas"><strong className="tnum">+{plan.nuevas.length}</strong> {plan.nuevas.length === 1 ? 'alerta nueva' : 'alertas nuevas'} desde que se fijó esta agenda</span>}
          {!actaAbierta && <button type="button" onClick={() => abrirCalendario(plan.programado.id)}><IconCalendario aria-hidden="true" />Abrir en calendario</button>}
          {plan.programado.fecha <= hoy && !actaAbierta && <button className="is-primary" type="button" onClick={iniciarActa}><IconCompuerta aria-hidden="true" />Registrar acta</button>}
          {actaAbierta && <>
            <span className="comite-acta-progreso"><strong className="tnum">{Object.values(resoluciones).filter((resolucion) => resolucion.acuerdo.trim()).length}/{agenda.length}</strong> acuerdos documentados</span>
            <button className="is-primary" type="button" disabled={!actaValida} onClick={cerrarActa}><IconCompuerta aria-hidden="true" />Cerrar y publicar acta</button>
            <button type="button" onClick={() => setActaAbierta(false)}>Cancelar edición</button>
          </>}
        </> : <>
          <span className="micro-label">{plan.criterioRecomendado === 'lunes' ? 'Próximo lunes libre para todos' : 'Primer horario libre para todos'}</span>
          {plan.recomendado ? <>
            <h3>{fmtCorto(plan.recomendado.fecha)} · {plan.recomendado.horaInicio}–{plan.recomendado.horaFin}</h3>
            <p><IconParticipantes aria-hidden="true" />{plan.participantes.length} {plan.participantes.length === 1 ? 'responsable invitado' : 'responsables invitados'}; nadie tiene otro evento a esa hora.</p>
            <button type="button" onClick={programar}><IconCalendario aria-hidden="true" />Programar reunión de estatus</button>
          </> : plan.ultimoCerrado && !agenda.length ? <>
            <h3>Acuerdos vigentes</h3>
            <p>La última acta, cerrada el {fmtCorto(plan.ultimoCerrado.origenComite.acta.cerradaEn)}, tiene {plan.ultimoCerrado.origenComite.acta.resoluciones.length} acuerdos en seguimiento.</p>
            <button type="button" onClick={() => abrirCalendario(plan.ultimoCerrado.id)}><IconCalendario aria-hidden="true" />Ver última reunión</button>
          </> : <>
            <h3>Sin horario para proponer</h3>
            <p>Asigna responsables a las alertas de la cartera para buscar un horario común.</p>
            <button type="button" disabled><IconCalendario aria-hidden="true" />Programar reunión de estatus</button>
          </>}
        </>}
      </aside>
      {confirmacion === 'programar' && plan.recomendado && (
        <ConfirmActionDialog
          title="Programar reunión de estatus de proyectos"
          subtitle="Revisa la fecha, los participantes y la agenda"
          confirmLabel="Programar reunión de estatus"
          onClose={() => setConfirmacion(null)}
          onConfirm={confirmarProgramacion}
          details={[
            { label: 'Fecha', value: `${plan.criterioRecomendado === 'lunes' ? 'Lunes ' : ''}${fmtCorto(plan.recomendado.fecha)}` },
            { label: 'Horario', value: `${plan.recomendado.horaInicio}–${plan.recomendado.horaFin}` },
            { label: 'Decisiones', value: plan.agenda.length },
            { label: 'Participantes', value: plan.participantes.length },
          ]}
          note="La agenda quedará fija. Los responsables quedan invitados y reciben un aviso 30 minutos antes."
        >
          Ningún participante tiene otro evento en ese horario.
        </ConfirmActionDialog>
      )}
      {confirmacion === 'cerrar' && (
        <ConfirmActionDialog
          title="Cerrar y publicar acta"
          subtitle="Confirma los acuerdos registrados"
          confirmLabel="Cerrar y publicar"
          onClose={() => setConfirmacion(null)}
          onConfirm={confirmarCierre}
          details={[
            { label: 'Acuerdos', value: agenda.length },
            { label: 'Reunión', value: plan.programado ? `${fmtCorto(plan.programado.fecha)} · ${plan.programado.horaInicio}` : 'Reunión de estatus de proyectos' },
          ]}
          note="Los acuerdos de cada proyecto se registran en su bitácora. Los temas aplazados o escalados vuelven a Estado y alertas."
        >
          Al cerrarla, el acta queda como registro final de la reunión.
        </ConfirmActionDialog>
      )}
    </div>
  );
}
