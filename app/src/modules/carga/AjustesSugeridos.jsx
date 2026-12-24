// Reducir sobrecarga: cambios posibles con el plan de hoy, para revisarlos uno
// por uno. Nada cambia hasta confirmarlo.
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { AntesAhora, Cambio } from '../../components/Piezas.jsx';
import { addDays, contar, fmtCorto, hoyISO, SOBRECARGA_DIAS } from '../../lib/domain.js';
import { IconCronograma, IconEquipo, IconHistorial } from '../../lib/icons.js';
import * as mut from '../../lib/mutators.js';
import { fmtDias } from '../equipo/piezas-equipo.jsx';

const enLista = (nombres) => (nombres.length > 3 ? `${nombres.slice(0, 2).join(', ')} y ${nombres.length - 2} más` : nombres.join(', ').replace(/, ([^,]*)$/, ' y $1'));
const rango = ({ inicio, fin }) => `${fmtCorto(inicio)} al ${fmtCorto(fin)}`;

export default function AjustesSugeridos({ plan, datos, sinCarga, mutate }) {
  const toast = useToast();
  const [propuestaPendiente, setPropuestaPendiente] = useState(null);
  const personaDe = (id) => datos.responsables.find((item) => item.id === id);
  const proyectoDe = (id) => datos.proyectos.find((item) => item.id === id);
  const aplicarPropuesta = () => {
    const esReasignacion = propuestaPendiente.tipoAjuste === 'reasignar';
    aplicarConDeshacer({
      toast, mutate, cambio: mut.aplicarReprogramacionCarga(propuestaPendiente, hoyISO()), uniqueID: 'capacity-reschedule',
      colecciones: ['macros', 'micros', 'proyectos', 'bitacora'],
      mensaje: esReasignacion
        ? `"${propuestaPendiente.tareaNombre}" pasó a ${propuestaPendiente.responsableDestinoNombre}`
        : `"${propuestaPendiente.tareaNombre}" pasó al ${rango(propuestaPendiente.propuesta)}`,
    });
    setPropuestaPendiente(null);
  };
  const detallePropuesta = propuestaPendiente ? {
    esReasignacion: propuestaPendiente.tipoAjuste === 'reasignar',
    responsable: personaDe(propuestaPendiente.responsableId),
    proyecto: proyectoDe(propuestaPendiente.proyectoId),
  } : null;
  return (
    <>
      {plan.sugerencias.length > 0 ? (
        <ul className="carga-ajustes">
          {plan.sugerencias.map((s) => {
            const proyecto = proyectoDe(s.proyectoId);
            const persona = personaDe(s.responsableId)?.nombre ?? 'Responsable';
            const reasigna = s.tipoAjuste === 'reasignar';
            return (
              <li key={s.id}>
                <small className="carga-ajuste-proyecto">{proyecto && <IconoProyecto proyecto={proyecto} size="micro" />}{proyecto?.nombre ?? s.proyectoCodigo}</small>
                <strong>{s.tareaNombre}</strong>
                {reasigna
                  ? <AntesAhora Icon={IconEquipo} antes={persona} ahora={s.responsableDestinoNombre} />
                  : <><AntesAhora Icon={IconCronograma} antes={rango(s.original)} ahora={rango(s.propuesta)} /><small>{persona}</small></>}
                {s.tambien?.length > 0 && <small>Con {s.tambien.length === 1 ? 'su micro' : `sus ${s.tambien.length} micros`}: {enLista(s.tambien.map((x) => x.nombre))}</small>}
                {s.lineaBaseAfectada && <small className="carga-ajuste-base"><IconHistorial aria-hidden="true" /> Cambia fechas del plan aprobado</small>}
                <span className="carga-ajuste-pie">
                  <Cambio tono="ok">{`${fmtDias(s.beneficio)} ${s.beneficio === 1 ? 'día' : 'días'} menos`}</Cambio>
                  <button type="button" className="btn-ghost" aria-label={`Revisar el cambio de ${s.tareaNombre}`} onClick={() => setPropuestaPendiente(s)}>Revisar</button>
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="carga-detalle-vacio">{plan.excesoTotal
          ? 'Ningún cambio alivia sin cargar otra semana. Hay que cambiar el alcance o acordar otra fecha con el cliente.'
          : sinCarga ? 'Sin actividades en este periodo' : 'Nadie tiene carga de más'}</p>
      )}
      {propuestaPendiente && detallePropuesta && (
        <Dialog
          isOpen
          onOpenChange={(open) => !open && setPropuestaPendiente(null)}
          purpose="form"
          width="var(--dialog-width-planning)"
        >
          <AppDialogHeader
            title={detallePropuesta.esReasignacion ? 'Confirmar reasignación' : 'Confirmar reprogramación'}
            subtitle="Revisa el cambio y su efecto antes de actualizar el cronograma"
            onClose={() => setPropuestaPendiente(null)}
          />
          <div className="astryx-dialog-cuerpo carga-review">
            <header className="carga-review-activity">
              <div className="carga-review-tags">
                <span className="chip chip--accent tnum">
                  {detallePropuesta.proyecto?.codigo ?? propuestaPendiente.proyectoCodigo}
                </span>
                <span className="micro-label">
                  Actividad {propuestaPendiente.kind === 'macro' ? 'macro' : 'micro'}
                </span>
              </div>
              <h3>{propuestaPendiente.tareaNombre}</h3>
              <p>{detallePropuesta.proyecto?.nombre}</p>
            </header>

            <div className="carga-review-change" aria-label="Antes y después del ajuste">
              <section>
                <span className="micro-label">Situación actual</span>
                <strong>{detallePropuesta.responsable?.nombre ?? 'Responsable'}</strong>
                <p className="tnum">
                  {fmtCorto(propuestaPendiente.original.inicio)} al {fmtCorto(propuestaPendiente.original.fin)}
                </p>
              </section>
              <span className="carga-review-arrow" aria-hidden="true">→</span>
              <section className="is-proposed">
                <span className="micro-label">Propuesta</span>
                <strong>
                  {detallePropuesta.esReasignacion
                    ? propuestaPendiente.responsableDestinoNombre
                    : detallePropuesta.responsable?.nombre ?? 'Responsable'}
                </strong>
                <p className="tnum">
                  {detallePropuesta.esReasignacion
                    ? `${fmtCorto(propuestaPendiente.original.inicio)} al ${fmtCorto(propuestaPendiente.original.fin)}, fechas sin cambio`
                    : `${fmtCorto(propuestaPendiente.propuesta.inicio)} al ${fmtCorto(propuestaPendiente.propuesta.fin)}`}
                </p>
              </section>
            </div>

            <dl className="carga-review-impact">
              <div>
                <dt>{detallePropuesta.esReasignacion ? 'Decisión' : 'Desplazamiento'}</dt>
                <dd>{detallePropuesta.esReasignacion ? 'Reasignar' : `+${contar(propuestaPendiente.desplazamientoDias, 'día', 'días')}`}</dd>
              </div>
              <div>
                <dt>Reduce</dt>
                <dd>−{fmtDias(propuestaPendiente.beneficio)} {propuestaPendiente.beneficio === 1 ? 'día' : 'días'}</dd>
              </div>
              <div>
                <dt>{detallePropuesta.esReasignacion ? `Carga de ${propuestaPendiente.responsableDestinoNombre ?? 'quien recibe'}` : 'Sobrecarga'}</dt>
                <dd>
                  {detallePropuesta.esReasignacion
                    ? `${fmtDias(propuestaPendiente.cargaDestinoDespues)}/${propuestaPendiente.capacidadDestinoDias ?? SOBRECARGA_DIAS} días`
                    : `De ${fmtDias(propuestaPendiente.excesoPersonaAntes)} a ${fmtDias(propuestaPendiente.excesoPersonaDespues)} días`}
                </dd>
              </div>
            </dl>

            {propuestaPendiente.tambien?.length > 0 && (
              <p className="carga-review-audit">También se mueve: {propuestaPendiente.tambien.map((x) => `${x.nombre}, al ${fmtCorto(addDays(x.fecha, propuestaPendiente.desplazamientoDias))}`).join('. ')}.</p>
            )}
            {propuestaPendiente.lineaBaseAfectada && (
              <div className="carga-review-warning" role="note">
                <IconHistorial aria-hidden="true" />
                <p>
                  <strong>Cambia fechas del plan aprobado.</strong> La diferencia se verá en el seguimiento del proyecto.
                </p>
              </div>
            )}

            <p className="carga-review-audit">
              Al confirmar, ArtTracker actualizará la {propuestaPendiente.kind === 'macro' ? 'macro' : 'micro'} y registrará automáticamente la decisión en la bitácora.
            </p>
            <div className="dialog-actions">
              <Button label="Cancelar" variant="ghost" onClick={() => setPropuestaPendiente(null)} />
              <Button
                label={detallePropuesta.esReasignacion ? 'Confirmar reasignación' : 'Confirmar reprogramación'}
                variant="primary"
                onClick={aplicarPropuesta}
              />
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
