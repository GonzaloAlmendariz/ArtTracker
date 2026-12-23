// Carga — matriz semana×responsable con intensidad secuencial del primario.
// La sobrecarga real (>5 días-persona/semana) usa el semántico danger.
// Sirve para leer la carga paralela de hoy y planificar las semanas siguientes.
import ModosCarga from '../../components/ModosCarga.jsx';
import { useEffect, useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { useStore } from '../../lib/store.jsx';
import {
  contar, hoyISO, lunesDe, addDays, fmtCorto, SOBRECARGA_DIAS,
  responsablesDeActividad, responsablesMedibles,
} from '../../lib/domain.js';
import {
  analizarPlanCapacidad, capacidadEfectivaPorSemana,
} from '../../lib/capacity-planning.js';
import { responsablesActivos } from '../../lib/team-management.js';
import * as mut from '../../lib/mutators.js';
import { IconAlerta, IconCronograma, IconHistorial } from '../../lib/icons.js';
import { Cifras, PageHeader, ViewSwitch, ViewToolbar } from '../../components/ui.jsx';
import ProyectoIdentidad from '../../components/ProyectoIdentidad.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import CapacityDiagnosis from './CapacityDiagnosis.jsx';
import './carga.css';
import './capacity-planning.css';
import { ISOTIPO_MONO } from '../../lib/marca.js';

const HORIZONTES = [4, 8, 12];
const MODOS = [
  { id: 'carga', label: 'Ver carga' },
  { id: 'aliviar', label: 'Reducir sobrecarga' },
];
const modoDesdeSeccion = (seccion) => ['ajustes', 'ajustes-propuestos', 'aliviar'].includes(seccion) ? 'aliviar' : 'carga';

// Días de carga ponderados por esfuerzo (1 a 10; 5 = ×1): pueden ser
// fraccionarios; se formatean con 1 decimal cuando no son enteros.
const fmtDias = (valor) => (Number.isInteger(valor) ? String(valor) : valor.toFixed(1).replace('.', ','));

export default function Carga({
  abrirProyecto, capacidadSeccion = 'proyeccion-carga', modo: modoControlado = null, onCambiarModo = null,
}) {
  const { data, mutate } = useStore();
  const toast = useToast();
  const [horizonte, setHorizonte] = useState(8);
  const [propuestaPendiente, setPropuestaPendiente] = useState(null);
  // El modo es una pestaña visible de la barra y vive en la URL (?modo=aliviar)
  // cuando el anfitrión lo controla; aislado, se guarda en estado local.
  const [modoLocal, setModoLocal] = useState(() => modoDesdeSeccion(capacidadSeccion));
  const modo = modoControlado ?? modoLocal;
  const setModo = onCambiarModo ?? setModoLocal;
  const hoy = hoyISO();

  useEffect(() => {
    setModoLocal(modoDesdeSeccion(capacidadSeccion));
    setPropuestaPendiente(null);
  }, [capacidadSeccion]);

  const semanas = useMemo(() => {
    const inicio = lunesDe(hoy);
    return Array.from({ length: horizonte }, (_, i) => addDays(inicio, i * 7));
  }, [hoy, horizonte]);

  const datosOperativos = useMemo(() => {
    const proyectos = data.proyectos.filter((proyecto) => !['cerrado', 'finalizado'].includes(proyecto.estado));
    const proyectosActivos = new Set(proyectos.map((proyecto) => proyecto.id));
    return {
      ...data,
      proyectos,
      responsables: responsablesActivos(data),
      macros: data.macros.filter((actividad) => proyectosActivos.has(actividad.proyectoId)),
      micros: data.micros.filter((actividad) => proyectosActivos.has(actividad.proyectoId)),
    };
  }, [data]);
  // Medición acotada: la proyección solo mide al Equipo cuantitativo. El
  // roster son los responsables medibles y cada actividad conserva únicamente
  // sus asignados medibles (una actividad multi-persona carga a cada uno).
  // Los demás integrantes no reciben métricas: no aparecen en esta proyección.
  const datosFiltrados = useMemo(() => {
    const medibles = responsablesMedibles(datosOperativos);
    const idsMedibles = new Set(medibles.map((persona) => persona.id));
    const acotarActividad = (actividad) => {
      const asignados = responsablesDeActividad(actividad).filter((id) => idsMedibles.has(id));
      if (!asignados.length) return [];
      // Con un solo asignado medible la actividad vuelve a la forma simple
      // (`responsableId`): así los simuladores de reasignación de
      // capacity-planning siguen operando; con varios, la lista manda.
      return [{
        ...actividad,
        responsableIds: asignados.length > 1 ? asignados : [],
        responsableId: asignados[0],
      }];
    };
    return {
      ...datosOperativos,
      responsables: medibles,
      macros: datosOperativos.macros.flatMap(acotarActividad),
      micros: datosOperativos.micros.flatMap(acotarActividad),
    };
  }, [datosOperativos]);
  const responsablesFiltrados = datosFiltrados.responsables;
  const planCapacidad = useMemo(
    () => analizarPlanCapacidad(datosFiltrados, semanas),
    [datosFiltrados, semanas]
  );
  const matriz = planCapacidad.matriz;
  const capacidadPorSemana = useMemo(
    () => capacidadEfectivaPorSemana(datosFiltrados, responsablesFiltrados, semanas),
    [datosFiltrados, responsablesFiltrados, semanas]
  );

  const stats = useMemo(() => {
    const primera = matriz.get(semanas[0]);
    const diasSemana = [...(primera?.values() ?? [])].reduce((s, c) => s + c.dias, 0);
    const sobrecargas = planCapacidad.sobrecargas.length;
    // Capacidad efectiva de la semana en curso: respeta el override manual.
    const capacidad = capacidadPorSemana.get(semanas[0])?.efectiva ?? 0;
    const ocupacion = capacidad > 0 ? Math.round((diasSemana / capacidad) * 100) : 0;
    return { diasSemana, capacidad, sobrecargas, ocupacion };
  }, [capacidadPorSemana, matriz, planCapacidad.sobrecargas.length, semanas]);

  const aplicarPropuesta = () => {
    const sugerencia = propuestaPendiente;
    if (!sugerencia) return;
    const esReasignacion = sugerencia.tipoAjuste === 'reasignar';
    mutate(mut.aplicarReprogramacionCarga(sugerencia, hoy));
    setPropuestaPendiente(null);
    toast({ body: `${esReasignacion ? 'Reasignación' : 'Reprogramación'} aplicada y registrada en la bitácora`, uniqueID: 'capacity-reschedule' });
  };

  const detallePropuesta = propuestaPendiente ? {
    esReasignacion: propuestaPendiente.tipoAjuste === 'reasignar',
    responsable: responsablesFiltrados.find((item) => item.id === propuestaPendiente.responsableId),
    proyecto: datosFiltrados.proyectos.find((item) => item.id === propuestaPendiente.proyectoId),
  } : null;

  const diasEnHorizonte = [...matriz.values()].reduce((total, porResponsable) =>
    total + [...porResponsable.values()].reduce((suma, carga) => suma + carga.dias, 0), 0);
  const sinCargaHorizonte = diasEnHorizonte === 0;

  return (
    <div className="page-frame has-toolbar">
      <PageHeader
        eyebrow="Equipo"
        title="Carga"
        modes={<ModosCarga actual="proyeccion-carga" />}
        meta={<Cifras items={modo === 'carga'
          ? [
            // «23 de 25 días» y «92 %» decían lo mismo (18 dic): queda el
            // porcentaje con su semana; las sobrecargas, solo si las hay.
            { valor: `${stats.ocupacion}%`, etiqueta: 'de capacidad esta semana' },
            stats.sobrecargas > 0 && { valor: stats.sobrecargas, etiqueta: stats.sobrecargas === 1 ? 'sobrecarga' : 'sobrecargas', tono: 'critica' },
          ]
          : [
            planCapacidad.excesoTotal > 0 && { valor: fmtDias(planCapacidad.excesoTotal), etiqueta: planCapacidad.excesoTotal === 1 ? 'día de sobrecarga' : 'días de sobrecarga', tono: 'critica' },
            planCapacidad.celdasSobrecargadas > 0 && { valor: planCapacidad.celdasSobrecargadas, etiqueta: 'por resolver' },
            planCapacidad.sugerencias.length > 0 && { valor: planCapacidad.sugerencias.length, etiqueta: planCapacidad.sugerencias.length === 1 ? 'ajuste sugerido' : 'ajustes sugeridos' },
          ]} />}
      />
      <ViewToolbar
        className="page-frame-toolbar"
        label="Vista de la proyección de carga"
        modes={(
          <ViewSwitch
            value={modo}
            onChange={(siguiente) => { setModo(siguiente); setPropuestaPendiente(null); }}
            options={MODOS}
            label="Modo de la proyección"
          />
        )}
        filters={<span className="carga-alcance"><span>{responsablesFiltrados.length} {responsablesFiltrados.length === 1 ? 'integrante' : 'integrantes'}</span><span>Equipo cuantitativo</span></span>}
        end={(
          <div className="seg-switch" role="group" aria-label="Periodo">
            {HORIZONTES.map((h) => (
              <button
                key={h}
                className={h === horizonte ? 'is-active' : ''}
                aria-pressed={h === horizonte}
                onClick={() => { setHorizonte(h); setPropuestaPendiente(null); }}
              >
                {h} <span className="etq-corta">semanas</span><span className="carga-sem">sem</span>
              </button>
            ))}
          </div>
        )}
      />
      <div className="page-frame-body carga-body es-workbench">
        {responsablesFiltrados.length === 0 && datosOperativos.responsables.length > 0 && (
          <div className="empty-state empty-brand">
            <img className="empty-mark" src={ISOTIPO_MONO} alt="" />
            <h3>Nadie en el Equipo cuantitativo</h3>
            <p>La proyección de carga se calcula solo para el grupo Equipo cuantitativo. Asigna ese grupo a los integrantes desde Equipo › Integrantes.</p>
          </div>
        )}
        {responsablesFiltrados.length === 0 && datosOperativos.responsables.length === 0 && (
          <div className="empty-state empty-brand">
            <img className="empty-mark" src={ISOTIPO_MONO} alt="" />
            <h3>Sin integrantes activos</h3>
            <p>Registra o reactiva integrantes desde Equipo para proyectar su carga.</p>
          </div>
        )}
        {responsablesFiltrados.length > 0 && (<>
        {modo === 'carga' && (
          <CapacityDiagnosis data={datosFiltrados} semanas={semanas} matriz={matriz} abrirProyecto={abrirProyecto}
            onGuardarAjustes={(parcial) => mutate(mut.actualizarAjustesCarga(parcial))} />
        )}

        {modo === 'aliviar' && <section className={`panel carga-plan ${planCapacidad.excesoTotal ? 'is-tension' : 'is-balanced'}`} aria-labelledby="carga-plan-title">
          <header className="carga-plan-head">
            <span className="carga-plan-icon" aria-hidden="true">{planCapacidad.excesoTotal ? <IconAlerta /> : <IconCronograma />}</span>
            <div>
              <span className="micro-label">Calculados con el plan actual; no se guardan</span>
              <h2 id="carga-plan-title" className="section-title">Ajustes propuestos</h2>
              <p>{planCapacidad.excesoTotal
                ? `${fmtDias(planCapacidad.excesoTotal)} ${planCapacidad.excesoTotal === 1 ? 'día' : 'días'} de sobrecarga en el Equipo cuantitativo, repartidos en ${planCapacidad.celdasSobrecargadas} ${planCapacidad.celdasSobrecargadas === 1 ? 'semana' : 'semanas'} de sus integrantes.`
                : sinCargaHorizonte
                  ? 'No hay actividades del Equipo cuantitativo en este periodo.'
                  : 'La carga del Equipo cuantitativo cabe en su capacidad en este periodo.'}</p>
            </div>
            <span className="carga-plan-status tnum">{planCapacidad.sugerencias.length} {planCapacidad.sugerencias.length === 1 ? 'ajuste sugerido' : 'ajustes sugeridos'}</span>
          </header>

          {planCapacidad.sugerencias.length > 0 ? (
            <div className="carga-plan-lista">
              {planCapacidad.sugerencias.map((sugerencia) => {
                const responsable = responsablesFiltrados.find((item) => item.id === sugerencia.responsableId);
                const proyecto = datosFiltrados.proyectos.find((item) => item.id === sugerencia.proyectoId);
                const esReasignacion = sugerencia.tipoAjuste === 'reasignar';
                return (
                  <article className="carga-plan-fila" key={sugerencia.id}>
                    <div className="carga-plan-fila-copy">
                      <header>
                        <ProyectoIdentidad size="micro" mostrarCodigo={false} proyecto={proyecto ?? { nombre: sugerencia.proyectoCodigo, codigo: sugerencia.proyectoCodigo }} />
                        {proyecto?.codigo && <span className="carga-plan-codigo tnum">{proyecto.codigo}</span>}
                        <span>{sugerencia.kind === 'macro' ? 'Macro' : 'Micro'}</span>
                        {sugerencia.lineaBaseAfectada && <span className="carga-plan-baseline"><IconHistorial aria-hidden="true" /> Línea base</span>}
                      </header>
                      <h3 title={sugerencia.tareaNombre}>{sugerencia.tareaNombre}</h3>
                      <p>{esReasignacion
                        ? <>{responsable?.nombre ?? 'Responsable'} → <strong>{sugerencia.responsableDestinoNombre}</strong>, fechas sin cambio</>
                        : <>{responsable?.nombre ?? 'Responsable'}, {fmtCorto(sugerencia.original.inicio)}–{fmtCorto(sugerencia.original.fin)} → <strong>{fmtCorto(sugerencia.propuesta.inicio)}–{fmtCorto(sugerencia.propuesta.fin)}</strong></>}</p>
                    </div>
                    <dl className="carga-plan-cifras">
                      <div><dt>Ajuste</dt><dd className="tnum">{esReasignacion ? 'Reasignar' : `+${contar(sugerencia.desplazamientoDias, 'día', 'días')}`}</dd></div>
                      <div><dt>Reduce</dt><dd className="tnum">−{fmtDias(sugerencia.beneficio)} {sugerencia.beneficio === 1 ? 'día' : 'días'}</dd></div>
                      <div><dt>{esReasignacion ? 'Carga de quien recibe' : 'Su sobrecarga'}</dt><dd className="tnum">{esReasignacion ? `${fmtDias(sugerencia.cargaDestinoDespues)}/${sugerencia.capacidadDestinoDias ?? SOBRECARGA_DIAS} d` : `${fmtDias(sugerencia.excesoPersonaAntes)} → ${fmtDias(sugerencia.excesoPersonaDespues)} d`}</dd></div>
                    </dl>
                    <Button
                      label={esReasignacion ? 'Revisar reasignación' : 'Revisar ajuste'}
                      variant="secondary"
                      onClick={() => setPropuestaPendiente(sugerencia)}
                    />
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="carga-plan-empty">
              <IconCronograma aria-hidden="true" />
              <p>{planCapacidad.excesoTotal
                ? 'Ningún cambio de una o dos semanas reduce la sobrecarga sin crear otra o pasar una fecha final. Cambia el responsable, ajusta el alcance o registra un acuerdo con el cliente.'
                : sinCargaHorizonte
                  ? 'No hay sobrecarga que resolver en este periodo.'
                  : 'No hace falta mover nada. ArtTracker vuelve a calcular con cada cambio del cronograma.'}</p>
            </div>
          )}
        </section>}

        </>)}
      </div>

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
                  {fmtCorto(propuestaPendiente.original.inicio)}–{fmtCorto(propuestaPendiente.original.fin)}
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
                    ? `${fmtCorto(propuestaPendiente.original.inicio)}–${fmtCorto(propuestaPendiente.original.fin)}, fechas sin cambio`
                    : `${fmtCorto(propuestaPendiente.propuesta.inicio)}–${fmtCorto(propuestaPendiente.propuesta.fin)}`}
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
                <dt>{detallePropuesta.esReasignacion ? `Carga de ${propuestaPendiente.responsableDestinoNombre ?? 'quien recibe'}` : 'Su sobrecarga'}</dt>
                <dd>
                  {detallePropuesta.esReasignacion
                    ? `${fmtDias(propuestaPendiente.cargaDestinoDespues)}/${propuestaPendiente.capacidadDestinoDias ?? SOBRECARGA_DIAS} días`
                    : `${fmtDias(propuestaPendiente.excesoPersonaAntes)} → ${fmtDias(propuestaPendiente.excesoPersonaDespues)} días`}
                </dd>
              </div>
            </dl>

            {propuestaPendiente.lineaBaseAfectada && (
              <div className="carga-review-warning" role="note">
                <IconHistorial aria-hidden="true" />
                <p>
                  <strong>Impacta la línea base.</strong> El cambio quedará visible como desviación en el seguimiento del proyecto.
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
    </div>
  );
}
