import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextArea } from '@astryxdesign/core/TextArea';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import {
  crearBorradorCierreProyecto,
  leerCierreFormalizadoProyecto,
  listarCierresFormalizadosProyecto,
  validarBorradorCierreProyecto,
} from '../../lib/project-closure.js';
import {
  IconAlerta, IconCompuerta, IconHistorial, IconVolver,
} from '../../lib/icons.js';
import { proyectoFinalizado } from '../../lib/project-lifecycle.js';
import './project-closure-panel.css';

const formatearFechaHora = (valor) => new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'long',
  timeStyle: 'short',
}).format(new Date(valor));

const formatearFecha = (valor) => {
  if (!valor || !Number.isFinite(Date.parse(valor))) return 'Sin fecha objetivo';
  return new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' }).format(new Date(`${valor}T12:00:00`));
};

const anioProyecto = (proyecto) => {
  const desdeCodigo = String(proyecto?.codigo ?? '').match(/(?:^|_)(20\d{2})$/)?.[1];
  return desdeCodigo ?? String(proyecto?.deadline ?? '').match(/^(20\d{2})/)?.[1] ?? null;
};

const estadoCierreProyecto = (proyecto) => {
  const cierre = leerCierreFormalizadoProyecto(proyecto);
  if (cierre && proyectoFinalizado(proyecto)) return 'formalizado';
  if (cierre) return 'reabierto';
  if (proyectoFinalizado(proyecto)) return 'incompleto';
  return 'pendiente';
};

const ETIQUETA_ESTADO_CIERRE = {
  formalizado: 'Formalizado',
  reabierto: 'Reabierto',
  incompleto: 'Sin acta',
  pendiente: 'Por cerrar',
};

function ProyectoCierreRow({ proyecto, seleccionado, onSelect }) {
  const estado = estadoCierreProyecto(proyecto);
  const borrador = crearBorradorCierreProyecto(proyecto);
  const minimos = [borrador.resultado, borrador.aprendizajes].filter(Boolean).length;
  return (
    <li>
      <button
        type="button"
        className="project-closure-project"
        data-status={estado}
        aria-current={seleccionado ? 'page' : undefined}
        onClick={onSelect}
      >
        <span className="project-closure-project-state" aria-hidden="true" />
        <span className="project-closure-project-copy">
          <strong>{proyecto.nombre ?? 'Proyecto sin nombre'}</strong>
          <small>{proyecto.codigo ?? 'Sin código'} · {proyecto.cliente || 'Sin cliente'}</small>
        </span>
        <span className="project-closure-project-meta">
          <b>{ETIQUETA_ESTADO_CIERRE[estado]}</b>
          <small>{estado === 'formalizado' ? formatearFechaHora(leerCierreFormalizadoProyecto(proyecto).formalizadoEn) : `${minimos}/2 mínimos · ${formatearFecha(proyecto.deadline)}`}</small>
        </span>
      </button>
    </li>
  );
}

function CierreHistorico({ cierre, historial, proyecto, titleId, onSolicitarReapertura, reabriendo }) {
  return (
    <article className="project-closure-history" aria-labelledby={titleId}>
      <header className="project-closure-heading">
        <span className="project-closure-icon is-historic" aria-hidden="true"><IconHistorial /></span>
        <span className="project-closure-title">
          <span className="micro-label">Cierre formalizado</span>
          <h2 id={titleId}>Acta de cierre</h2>
        </span>
        <span className="chip chip--success">Histórico</span>
      </header>

      <p className="project-closure-timestamp">
        Formalizado <time dateTime={cierre.formalizadoEn}>{formatearFechaHora(cierre.formalizadoEn)}</time>
      </p>

      <dl className="project-closure-record">
        <dt>Resultado</dt>
        <dd>{cierre.resultado}</dd>
        <dt>Desviaciones</dt>
        <dd>{cierre.desviaciones || 'Sin desviaciones registradas.'}</dd>
        <dt>Aprendizajes</dt>
        <dd>{cierre.aprendizajes}</dd>
      </dl>

      {historial.length > 1 && (
        <section className="project-closure-revisions" aria-label="Historial de revisiones del cierre">
          <header><span className="micro-label">Revisiones conservadas</span><strong>{historial.length} actas</strong></header>
          <ol>
            {[...historial].reverse().map((revision) => (
              <li key={revision.revision} aria-current={revision.revision === cierre.revision ? 'true' : undefined}>
                <span className="tnum">R{revision.revision}</span>
                <div><strong>{revision.resultado}</strong><time dateTime={revision.formalizadoEn}>{formatearFechaHora(revision.formalizadoEn)}</time></div>
                <p>{revision.aprendizajes}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer className="project-closure-history-footer">
        <span className="project-closure-contract tnum">Contrato v{cierre.versionContrato}</span>
        {proyectoFinalizado(proyecto) && (
          <Button
            label="Reabrir proyecto"
            variant="secondary"
            size="sm"
            icon={<IconVolver aria-hidden="true" />}
            isDisabled={typeof onSolicitarReapertura !== 'function'}
            isLoading={reabriendo}
            onClick={onSolicitarReapertura}
          />
        )}
      </footer>
    </article>
  );
}

export default function ProjectClosurePanel({
  proyecto,
  onFormalizar,
  onReabrir,
  formalizando = false,
  reabriendo = false,
}) {
  const uid = useId();
  const resultadoRef = useRef(null);
  const aprendizajesRef = useRef(null);
  const historial = useMemo(() => listarCierresFormalizadosProyecto(proyecto), [proyecto]);
  const cierre = useMemo(() => leerCierreFormalizadoProyecto(proyecto), [proyecto]);
  const inicial = useMemo(() => crearBorradorCierreProyecto(proyecto), [proyecto]);
  const [borrador, setBorrador] = useState(inicial);
  const [intentoEnvio, setIntentoEnvio] = useState(false);
  const [confirmandoReapertura, setConfirmandoReapertura] = useState(false);
  const [accionInterna, setAccionInterna] = useState(null);
  const validacion = validarBorradorCierreProyecto(borrador);
  const estaFinalizado = proyectoFinalizado(proyecto);
  const mostrarFormulario = !cierre || !estaFinalizado;
  const camposCompletos = [borrador.resultado, borrador.aprendizajes].filter((valor) => String(valor ?? '').trim()).length;
  const preparacionCierre = Math.round((camposCompletos / 2) * 100);
  const ocupadoFormalizando = formalizando || accionInterna === 'formalizar';
  const ocupadoReabriendo = reabriendo || accionInterna === 'reabrir';
  useEffect(() => {
    setBorrador(inicial);
    setIntentoEnvio(false);
    setConfirmandoReapertura(false);
  }, [
    inicial.resultado,
    inicial.desviaciones,
    inicial.aprendizajes,
    proyecto?.id,
    proyecto?.estado,
    cierre?.formalizadoEn,
  ]);

  const actualizar = (campo) => (valor) => setBorrador((actual) => ({ ...actual, [campo]: valor }));

  const formalizar = async (event) => {
    event.preventDefault();
    setIntentoEnvio(true);
    if (!validacion.valido) {
      if (validacion.errores.resultado) resultadoRef.current?.focus();
      else aprendizajesRef.current?.focus();
      return;
    }
    if (typeof onFormalizar !== 'function') return;
    setAccionInterna('formalizar');
    try {
      await onFormalizar(validacion.valor);
    } finally {
      setAccionInterna(null);
    }
  };

  const confirmarReapertura = async () => {
    if (typeof onReabrir !== 'function') return;
    setAccionInterna('reabrir');
    try {
      await onReabrir();
      setConfirmandoReapertura(false);
    } finally {
      setAccionInterna(null);
    }
  };

  const historyTitleId = `${uid}-history-title`;
  const formTitleId = `${uid}-form-title`;

  return (
    <section
      className="project-closure-panel documento-frame documento-frame--with-aside"
      data-state={cierre && estaFinalizado ? 'formalizado' : cierre ? 'reabierto' : 'borrador'}
      aria-label="Cierre del proyecto"
    >
      <div className="panel project-closure-doc">
        <section className="project-closure-detail" aria-label="Acta del proyecto seleccionado">
          <header className="project-closure-detail-header">
            <span>
              <span className="micro-label">Proyecto seleccionado</span>
              <h2>{proyecto?.nombre ?? 'Proyecto'}</h2>
              <p>{proyecto?.codigo ?? 'Sin código'} · {proyecto?.cliente || 'Sin cliente'} · Fecha objetivo {formatearFecha(proyecto?.deadline)}</p>
            </span>
            <span className="project-closure-status" data-status={estadoCierreProyecto(proyecto)}>
              <i aria-hidden="true" />{ETIQUETA_ESTADO_CIERRE[estadoCierreProyecto(proyecto)]}
            </span>
          </header>

          {cierre && (
            <CierreHistorico
              cierre={cierre}
              historial={historial}
              proyecto={proyecto}
              titleId={historyTitleId}
              onSolicitarReapertura={typeof onReabrir === 'function'
                ? () => setConfirmandoReapertura(true)
                : undefined}
              reabriendo={ocupadoReabriendo}
            />
          )}

          {mostrarFormulario && (
            <form className="project-closure-form" aria-labelledby={formTitleId} noValidate onSubmit={formalizar}>
              <header className="project-closure-heading">
                <span className="project-closure-icon" aria-hidden="true"><IconCompuerta /></span>
                <span className="project-closure-title">
                  <span className="micro-label">{cierre ? 'Proyecto reabierto' : 'Preparación del acta'}</span>
                  <h2 id={formTitleId}>{cierre ? 'Revisar el acta de cierre' : 'Acta de cierre'}</h2>
                </span>
              </header>

          {estaFinalizado && !cierre && (
            <aside className="project-closure-warning" role="status">
              <IconAlerta aria-hidden="true" />
              <span className="project-closure-warning-body">
                <span>El proyecto figura finalizado, pero todavía no tiene un acta de cierre válida. Puedes reactivarlo para devolverlo al flujo operativo, o formalizar su acta abajo.</span>
                <Button
                  label="Reactivar proyecto"
                  variant="secondary"
                  size="sm"
                  icon={<IconVolver aria-hidden="true" />}
                  isDisabled={typeof onReabrir !== 'function'}
                  isLoading={ocupadoReabriendo}
                  onClick={() => setConfirmandoReapertura(true)}
                />
              </span>
            </aside>
          )}

          <p className="project-closure-intro">
            Resume qué se logró, qué se desvió y qué debe reutilizar el equipo. Al formalizar, el proyecto pasará a Finalizado y el registro quedará como histórico.
          </p>

          <section className="project-closure-fields" aria-label="Contenido del acta">
                <TextArea
                  ref={resultadoRef}
                  label="Resultado"
                  description="Describe el resultado entregado y su nivel de aceptación."
                  placeholder="Qué se entregó, a quién y con qué conformidad"
                  value={borrador.resultado}
                  rows={3}
                  isRequired
                  status={intentoEnvio && validacion.errores.resultado
                    ? { type: 'error', message: validacion.errores.resultado }
                    : undefined}
                  onChange={actualizar('resultado')}
                />
                <TextArea
                  label="Desviaciones"
                  description="Registra cambios materiales de alcance, plazo, presupuesto o calidad."
                  placeholder="Sin desviaciones, o detalle de las diferencias frente al plan"
                  value={borrador.desviaciones}
                  rows={3}
                  isOptional
                  onChange={actualizar('desviaciones')}
                />
                <TextArea
                  ref={aprendizajesRef}
                  label="Aprendizajes"
                  description="Deja al menos una práctica que convenga repetir o evitar."
                  placeholder="Qué debería hacer distinto el próximo proyecto"
                  value={borrador.aprendizajes}
                  rows={3}
                  isRequired
                  status={intentoEnvio && validacion.errores.aprendizajes
                    ? { type: 'error', message: validacion.errores.aprendizajes }
                    : undefined}
                  onChange={actualizar('aprendizajes')}
                />
              </section>

          <footer className="project-closure-actions">
            <span>Resultado y aprendizajes son obligatorios; las desviaciones son opcionales.</span>
            <Button
              label="Formalizar cierre"
              variant="primary"
              type="submit"
              icon={<IconCompuerta aria-hidden="true" />}
              isDisabled={typeof onFormalizar !== 'function' || ocupadoReabriendo}
              isLoading={ocupadoFormalizando}
            />
          </footer>
            </form>
          )}
        </section>
      </div>

      <aside className="documento-aside" aria-label="Compuerta de cierre">
        <section className="panel project-closure-readiness" aria-label={`Preparación del acta ${preparacionCierre}%`}>
          <header><span><span className="micro-label">Compuerta de cierre</span><strong>Preparación del acta</strong></span><b className="tnum">{preparacionCierre}%</b></header>
          <span className="project-closure-readiness-bar" role="progressbar" aria-valuenow={preparacionCierre} aria-valuemin="0" aria-valuemax="100"><i style={{ '--closure-progress': preparacionCierre / 100 }} /></span>
          <ul>
            <li data-complete={String(borrador.resultado ?? '').trim() ? '' : undefined}><i aria-hidden="true" /><span><strong>Resultado</strong><small>Obligatorio</small></span></li>
            <li data-complete={String(borrador.aprendizajes ?? '').trim() ? '' : undefined}><i aria-hidden="true" /><span><strong>Aprendizajes</strong><small>Obligatorio</small></span></li>
            <li data-complete={String(borrador.desviaciones ?? '').trim() ? '' : undefined}><i aria-hidden="true" /><span><strong>Desviaciones</strong><small>Opcional</small></span></li>
          </ul>
          <footer>
            <strong>{estaFinalizado && cierre ? 'Acta formalizada' : `${camposCompletos}/2 mínimos completos`}</strong>
            <span>{historial.length ? `${historial.length} ${historial.length === 1 ? 'acta conservada' : 'actas conservadas'}.` : 'La primera formalización iniciará el historial.'}</span>
          </footer>
        </section>
      </aside>

      {confirmandoReapertura && (cierre || estaFinalizado) && (
        <ConfirmActionDialog
          title={cierre ? 'Reabrir proyecto' : 'Reactivar proyecto'}
          subtitle={`${proyecto.codigo ?? proyecto.nombre ?? 'Proyecto'} · cambio explícito de ciclo`}
          eyebrow={cierre ? 'El acta se conservará como histórico' : 'El proyecto volverá al flujo operativo'}
          confirmLabel={cierre ? 'Reabrir proyecto' : 'Reactivar proyecto'}
          busy={ocupadoReabriendo}
          onClose={() => setConfirmandoReapertura(false)}
          onConfirm={confirmarReapertura}
          details={[
            { label: 'Proyecto', value: proyecto.nombre ?? 'Sin nombre' },
            ...(cierre ? [{ label: 'Cierre formalizado', value: formatearFechaHora(cierre.formalizadoEn) }] : []),
            { label: 'Estado siguiente', value: 'Ejecución' },
          ]}
          note={cierre
            ? 'La reapertura no borra el resultado, las desviaciones ni los aprendizajes registrados en el cierre.'
            : 'El proyecto volverá a Ejecución y reaparecerá en las vistas operativas. No se pierde ninguna información.'}
        >
          {cierre
            ? 'El proyecto volverá al flujo operativo y podrá revisar y formalizar nuevamente su cierre cuando corresponda.'
            : 'El proyecto volverá al flujo operativo. Podrás formalizar su acta de cierre más adelante cuando corresponda.'}
        </ConfirmActionDialog>
      )}
    </section>
  );
}
