import { useMemo, useState } from 'react';
import { contar, ETAPAS_ESTUDIO, ETAPA_ESTUDIO_LABEL, diffDays, fmtCorto, hoyISO } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { proyectoFinalizado } from '../../lib/project-lifecycle.js';
import { cambioDeEtapa } from '../../lib/estado-sigue-etapa.js';
import { ViewRegion } from '../../components/ui.jsx';
import { useToast } from '@astryxdesign/core/Toast';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { IconHecha, IconEnCurso, IconEtapaAnterior, IconEtapaSiguiente } from '../../lib/icons.js';
import './project-study-phase.css';

export default function ProjectStudyPhase({ proyecto, mutate }) {
  const [destinoArrastre, setDestinoArrastre] = useState(null);
  const [arrastrando, setArrastrando] = useState(false);
  const actual = ETAPAS_ESTUDIO.includes(proyecto.etapaEstudio) ? proyecto.etapaEstudio : 'inicio';
  const actualIndex = ETAPAS_ESTUDIO.indexOf(actual);
  const lectura = proyectoFinalizado(proyecto);
  // Dos cambios el mismo día: manda el que se registró después (el orden de
  // la lista), que es la etapa en curso.
  const historial = useMemo(() => (proyecto.historialEtapasEstudio ?? [])
    .map((item, orden) => ({ item, orden }))
    .sort((a, b) => String(b.item.fecha).localeCompare(String(a.item.fecha)) || b.orden - a.orden)
    .map(({ item }) => item), [proyecto.historialEtapasEstudio]);
  const diasPermanencia = historial[0]?.fecha ? Math.max(0, diffDays(historial[0].fecha, hoyISO())) : null;
  const umbralPermanencia = actual === 'campo' ? 21 : 30;
  const etapaEstancada = diasPermanencia != null && diasPermanencia > umbralPermanencia;
  // Barra comparativa permanencia vs. umbral: la pista cubre el mayor de los
  // dos valores reales; el tick marca el umbral (21 d Campo · 30 d resto).
  const pistaPermanencia = diasPermanencia != null ? Math.max(diasPermanencia, umbralPermanencia) : umbralPermanencia;
  const fraccionPermanencia = diasPermanencia != null ? diasPermanencia / pistaPermanencia : 0;
  const fraccionUmbral = umbralPermanencia / pistaPermanencia;

  // Timeline de permanencias: segmentos por fase con días reales derivados
  // exclusivamente del historial persistido (sin fabricar fechas).
  const segmentosPermanencia = useMemo(() => {
    const ascendente = [...(proyecto.historialEtapasEstudio ?? [])]
      .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
    return ascendente.map((item, indice) => {
      const fin = ascendente[indice + 1]?.fecha ?? hoyISO();
      return {
        id: item.id ?? `${item.fecha}-${item.hacia}`,
        etapa: item.hacia,
        inicio: item.fecha,
        fin,
        dias: Math.max(0, diffDays(item.fecha, fin)),
        enCurso: indice === ascendente.length - 1,
      };
    });
  }, [proyecto.historialEtapasEstudio]);
  const diasPorTransicion = useMemo(() => new Map(
    segmentosPermanencia.map((segmento) => [segmento.id, segmento]),
  ), [segmentosPermanencia]);
  // Permanencia registrada por etapa: la última visita a cada fase gana, para
  // rotular el recorrido con los días reales sin fabricar datos.
  const dwellPorEtapa = useMemo(() => {
    const mapa = new Map();
    segmentosPermanencia.forEach((segmento) => mapa.set(segmento.etapa, segmento));
    return mapa;
  }, [segmentosPermanencia]);
  const recorridas = actualIndex;

  const toast = useToast();
  const cambiar = (etapaEstudio) => {
    if (lectura || etapaEstudio === actual) return;
    // L3: el estado sigue a la etapa, igual que en la ficha.
    const { cambio, mensaje } = cambioDeEtapa(proyecto, etapaEstudio, hoyISO());
    aplicarConDeshacer({
      toast, mutate, cambio, mensaje,
      uniqueID: 'etapa-estudio',
      colecciones: ['proyectos'],
    });
  };
  const confirmarEtapa = () => {
    if (lectura || !proyecto.etapaEstudioRevisionPendiente) return;
    mutate(mut.confirmarEtapaImportada({ proyectoId: proyecto.id }));
  };
  const soltarEn = (event, etapaEstudio) => {
    event.preventDefault();
    setDestinoArrastre(null);
    setArrastrando(false);
    if (event.dataTransfer.getData('text/plain') === proyecto.id) cambiar(etapaEstudio);
  };

  return (
    <section className="study-phase" aria-labelledby="study-phase-title">
      <div className="study-phase-head">
        <header className="panel study-phase-summary">
          <span className="study-phase-summary-copy">
            <span className="micro-label">Etapa actual</span>
            <h2 id="study-phase-title" className="section-title">{ETAPA_ESTUDIO_LABEL[actual]}</h2>
            {lectura && <p>Proyecto finalizado: historial en solo lectura</p>}
            {proyecto.etapaEstudioRevisionPendiente && !lectura && (
              <button type="button" className="study-phase-confirm" onClick={confirmarEtapa}
                title="Confirma que la etapa importada es correcta y quita el aviso de revisión.">
                <IconHecha aria-hidden="true" />
                Confirmar etapa importada
              </button>
            )}
          </span>
          <span className="study-phase-position tnum" aria-label={`Etapa ${actualIndex + 1} de ${ETAPAS_ESTUDIO.length}${recorridas > 0 ? `, ${recorridas} ${recorridas === 1 ? 'completada' : 'completadas'}` : ''}`}>
            <strong>{String(actualIndex + 1).padStart(2, '0')}</strong>
            <small>de {ETAPAS_ESTUDIO.length} etapas</small>
            {recorridas > 0 && <small>{recorridas} {recorridas === 1 ? 'completada' : 'completadas'}</small>}
          </span>
        </header>

        <aside className="panel study-phase-dwell" data-stalled={etapaEstancada || undefined} aria-label="Tiempo en la etapa actual frente al máximo previsto">
          <span className="study-phase-dwell-copy">
            <span className="micro-label">Tiempo en la etapa</span>
            <strong className="tnum">{diasPermanencia != null ? contar(diasPermanencia, 'día', 'días') : 'Sin registro'}</strong>
            <small>{historial[0]?.fecha
              ? `Desde el ${fmtCorto(historial[0].fecha)}`
              : 'Sin fecha de ingreso. Se registrará en el próximo cambio de etapa'}</small>
          </span>
          <span className="study-phase-dwell-compare">
            <i className="study-phase-dwell-meter" role="img" aria-label={diasPermanencia != null
              ? `${contar(diasPermanencia, 'día', 'días')} en esta etapa (máximo previsto: ${umbralPermanencia})`
              : `Sin tiempo registrado. Máximo previsto: ${umbralPermanencia} días`}>
              <b style={{ '--dwell': fraccionPermanencia }} />
              {/* Al final de la barra la marca salía cortada por la curva; ahí el fin ya lo dice. */}
              {fraccionUmbral < 1 && <u style={{ '--umbral': fraccionUmbral }} aria-hidden="true" />}
            </i>
            <small className="tnum">Máximo previsto: {contar(umbralPermanencia, 'día', 'días')} {actual === 'campo' ? '(Campo)' : '(resto de etapas)'}</small>
            {etapaEstancada && <em>Supera lo previsto: más de {umbralPermanencia} días</em>}
            {proyecto.etapaEstudioRevisionPendiente && <em>Revisar etapa importada</em>}
          </span>
        </aside>
      </div>

      <div className="study-phase-main">
        <section className="panel study-phase-track" aria-label="Las diez etapas del estudio">
          <header className="study-phase-track-head">
            <div>
              <span className="micro-label">Etapas del estudio</span>
              <p>{lectura
                ? 'Solo lectura: las etapas ya no se pueden cambiar'
                : 'Avanza a la etapa recomendada o arrastra el proyecto a cualquier etapa'}</p>
            </div>
            {recorridas > 0 && <span className="study-phase-track-progress tnum" aria-hidden="true">{recorridas}/{ETAPAS_ESTUDIO.length}</span>}
          </header>
          <ol className="study-phase-steps" data-dragging={arrastrando || undefined}>
            {ETAPAS_ESTUDIO.map((etapa, index) => {
              const estado = index < actualIndex ? 'complete' : index === actualIndex ? 'current' : 'next';
              const direccion = index < actualIndex ? 'atras' : index > actualIndex ? 'adelante' : 'actual';
              const recomendada = index === actualIndex + 1;
              const dwell = dwellPorEtapa.get(etapa);
              const esDrop = destinoArrastre === etapa;
              const habilitarDrop = !lectura && estado !== 'current';
              return (
                <li
                  key={etapa}
                  className="study-phase-step"
                  data-state={estado}
                  data-dir={direccion}
                  data-recomendada={recomendada || undefined}
                  data-drop={esDrop || undefined}
                  aria-current={estado === 'current' ? 'step' : undefined}
                  onDragOver={habilitarDrop ? (event) => { event.preventDefault(); setDestinoArrastre(etapa); } : undefined}
                  onDragLeave={habilitarDrop ? (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDestinoArrastre(null); } : undefined}
                  onDrop={habilitarDrop ? (event) => soltarEn(event, etapa) : undefined}
                >
                  <span className="study-phase-step-spine" aria-hidden="true">
                    <i className="study-phase-step-dot" title={`${ETAPA_ESTUDIO_LABEL[etapa]}: ${estado === 'complete' ? 'completada' : estado === 'current' ? 'etapa actual' : recomendada ? 'siguiente' : 'más adelante'}`}>
                      {estado === 'complete'
                        ? <IconHecha />
                        : estado === 'current'
                          ? <IconEnCurso />
                          : null /* el número ya va en el título («05»): aquí se repetía */}
                    </i>
                  </span>
                  <span className="study-phase-step-copy">
                    <span className="study-phase-step-title">
                      <em className="tnum" aria-hidden="true">{String(index + 1).padStart(2, '0')}</em>
                      <strong>{ETAPA_ESTUDIO_LABEL[etapa]}</strong>
                    </span>
                    <small className="study-phase-step-state">
                      {/* Solo la inmediata es «Siguiente»; las demás no lo son todavía. */}
                      {estado === 'complete' ? 'Completada' : estado === 'current' ? 'Etapa actual' : recomendada ? 'Siguiente' : 'Más adelante'}
                    </small>
                  </span>
                  {dwell && (
                    <span className="study-phase-step-dwell tnum" data-en-curso={dwell.enCurso || undefined}>
                      {contar(dwell.dias, 'día', 'días')}
                    </span>
                  )}
                  <span className="study-phase-step-slot">
                    {estado === 'current' ? (
                      <span
                        className="study-phase-marker"
                        draggable={!lectura}
                        aria-label={`${proyecto.nombre} está en ${ETAPA_ESTUDIO_LABEL[etapa]}${lectura ? '' : '. Arrastra para cambiar de etapa'}`}
                        onDragStart={!lectura ? (event) => {
                          event.dataTransfer.setData('text/plain', proyecto.id);
                          event.dataTransfer.effectAllowed = 'move';
                          setArrastrando(true);
                        } : undefined}
                        onDragEnd={!lectura ? () => { setArrastrando(false); setDestinoArrastre(null); } : undefined}
                      >
                        {!lectura && <span className="study-phase-marker-grip" aria-hidden="true" />}
                        <span className="study-phase-marker-copy">
                          <strong>{proyecto.nombre}</strong>
                          <small>{proyecto.codigo}</small>
                        </span>
                      </span>
                    ) : !lectura ? (
                      <button
                        type="button"
                        className="study-phase-step-action"
                        data-dir={direccion}
                        onClick={() => cambiar(etapa)}
                      >
                        {direccion === 'atras'
                          ? <><IconEtapaAnterior aria-hidden="true" />Regresar aquí</>
                          : <><IconEtapaSiguiente aria-hidden="true" />{recomendada ? 'Avanzar aquí' : 'Mover aquí'}</>}
                      </button>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        <ViewRegion
          eyebrow="Tiempo por etapa"
          title="Historial de etapas"
          meta={`${historial.length} ${historial.length === 1 ? 'cambio' : 'cambios'}`}
          className="study-phase-history"
          bodyClassName={historial.length ? '' : 'view-region-body--center'}
          flush={Boolean(historial.length)}
          label="Historial de etapas del estudio"
        >
          {historial.length ? (
            <>
              <div className="study-phase-timeline" role="img" aria-label={`Tiempo en cada etapa: ${segmentosPermanencia.map((segmento) => `${ETAPA_ESTUDIO_LABEL[segmento.etapa] ?? segmento.etapa} ${contar(segmento.dias, 'día', 'días')}`).join(', ')}`}>
                {segmentosPermanencia.map((segmento) => (
                  <span
                    key={segmento.id}
                    className="study-phase-segment"
                    data-en-curso={segmento.enCurso || undefined}
                    style={{ flexGrow: Math.max(segmento.dias, 1) }}
                    title={`${ETAPA_ESTUDIO_LABEL[segmento.etapa] ?? segmento.etapa}: ${contar(segmento.dias, 'día', 'días')}, del ${fmtCorto(segmento.inicio)} ${segmento.enCurso ? 'a hoy' : `al ${fmtCorto(segmento.fin)}`}`}
                  >
                    <small>{ETAPA_ESTUDIO_LABEL[segmento.etapa] ?? segmento.etapa}</small>
                    <b className="tnum">{contar(segmento.dias, 'día', 'días')}</b>
                  </span>
                ))}
              </div>
              <ol>{historial.map((item) => {
                const segmento = diasPorTransicion.get(item.id ?? `${item.fecha}-${item.hacia}`);
                return (
                  <li key={item.id ?? `${item.fecha}-${item.hacia}`}>
                    <time dateTime={item.fecha}>{fmtCorto(item.fecha)}</time>
                    <span>
                      <strong>{ETAPA_ESTUDIO_LABEL[item.hacia] ?? item.hacia}</strong>
                      <small>desde {ETAPA_ESTUDIO_LABEL[item.desde] ?? 'sin etapa previa'}</small>
                    </span>
                    {segmento && (
                      <span className="study-phase-history-dias tnum" data-en-curso={segmento.enCurso || undefined}>
                        {contar(segmento.dias, 'día', 'días')}{segmento.enCurso ? ', en curso' : ''}
                      </span>
                    )}
                  </li>
                );
              })}</ol>
            </>
          ) : <p className="study-phase-empty">Aquí verás cada cambio de etapa y el tiempo que pasó en ella. Los datos importados no traen fechas de cambio.</p>}
        </ViewRegion>
      </div>
    </section>
  );
}
