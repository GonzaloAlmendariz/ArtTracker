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
import { borrarBorrador, guardarBorrador, leerBorrador } from '../../lib/borrador.js';
import { fmtCorto, hoyISO } from '../../lib/domain.js';
import { useStoreOpcional } from '../../lib/store.jsx';
import { marcarPasoCierre, pasosDeCierre } from '../../lib/cierre-servicio.js';
import './project-closure-panel.css';

const formatearFechaHora = (valor) => new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'America/Lima',
}).format(new Date(valor));

const formatearFecha = (valor) => {
  if (!valor || !Number.isFinite(Date.parse(valor))) return 'Sin fecha final';
  // Mismo formato corto que el resto de la app («30 set», sin punto).
  return fmtCorto(valor);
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
  formalizado: 'Registrado',
  reabierto: 'Reabierto',
  incompleto: 'Sin acta',
  pendiente: 'Por cerrar',
};

// Lo escrito en el acta queda en este aparato hasta registrarla: cambiar de
// pestaña o recargar no la borra.
const CAMPOS_ACTA = ['resultado', 'desviaciones', 'aprendizajes'];
const claveActa = (proyecto) => `arttracker:borrador-cierre:${proyecto?.id}`;
const actaDejada = (proyecto) => {
  const dejada = leerBorrador(claveActa(proyecto), { campos: CAMPOS_ACTA });
  return dejada && Object.fromEntries(CAMPOS_ACTA.map((campo) => [campo, dejada[campo] ?? '']));
};

function CierreHistorico({ cierre, historial, proyecto, titleId, onSolicitarReapertura, reabriendo }) {
  return (
    <article className="project-closure-history" aria-labelledby={titleId}>
      <header className="project-closure-heading">
        <span className="project-closure-icon is-historic" aria-hidden="true"><IconHistorial /></span>
        <span className="project-closure-title">
          <span className="micro-label">Cierre registrado</span>
          <h2 id={titleId}>Acta de cierre</h2>
        </span>
        <span className="chip chip--success">Histórico</span>
      </header>

      <p className="project-closure-timestamp">
        Registrado el <time dateTime={cierre.formalizadoEn}>{formatearFechaHora(cierre.formalizadoEn)}</time>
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
        {/* La versión del formato del acta queda en los datos; en pantalla no
            decía nada a quien la lee («Formato v1»). */}
        <span />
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
  pendientes = null,
  onFormalizar,
  onReabrir,
  formalizando = false,
  reabriendo = false,
}) {
  const uid = useId();
  // Pasos de la plantilla de cierre (Ajustes del espacio): se marcan aquí.
  const store = useStoreOpcional();
  const pasos = store?.data ? pasosDeCierre(store.data, proyecto) : [];
  const pasosHechos = pasos.filter((paso) => paso.hecho).length;
  const puedeMarcar = Boolean(store?.mutate) && !store?.soloLectura && !proyectoFinalizado(proyecto);
  const marcarPaso = (paso, hecho) => store.mutate(marcarPasoCierre({ proyectoId: proyecto.id, texto: paso.texto, hecho, fecha: hoyISO() }));
  const resultadoRef = useRef(null);
  const aprendizajesRef = useRef(null);
  const historial = useMemo(() => listarCierresFormalizadosProyecto(proyecto), [proyecto]);
  const cierre = useMemo(() => leerCierreFormalizadoProyecto(proyecto), [proyecto]);
  const inicial = useMemo(() => crearBorradorCierreProyecto(proyecto), [proyecto]);
  const [borrador, setBorrador] = useState(() => actaDejada(proyecto) ?? inicial);
  const [intentoEnvio, setIntentoEnvio] = useState(false);
  const [confirmandoReapertura, setConfirmandoReapertura] = useState(false);
  const [confirmandoCierre, setConfirmandoCierre] = useState(null);
  const pasosSinMarcar = pasos.length - pasosHechos;
  const hayPendientes = Boolean(pendientes && (pendientes.entregables > 0 || pendientes.actividades > 0)) || pasosSinMarcar > 0;
  const [accionInterna, setAccionInterna] = useState(null);
  const validacion = validarBorradorCierreProyecto(borrador);
  const estaFinalizado = proyectoFinalizado(proyecto);
  const mostrarFormulario = !cierre || !estaFinalizado;
  const camposCompletos = [borrador.resultado, borrador.aprendizajes].filter((valor) => String(valor ?? '').trim()).length;
  const preparacionCierre = Math.round((camposCompletos / 2) * 100);
  const ocupadoFormalizando = formalizando || accionInterna === 'formalizar';
  const ocupadoReabriendo = reabriendo || accionInterna === 'reabrir';
  useEffect(() => {
    setBorrador(actaDejada(proyecto) ?? inicial);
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

  const actualizar = (campo) => (valor) => {
    const siguiente = { ...borrador, [campo]: valor };
    setBorrador(siguiente);
    if (CAMPOS_ACTA.some((c) => siguiente[c] !== inicial[c])) guardarBorrador(claveActa(proyecto), siguiente, { campos: CAMPOS_ACTA });
    else borrarBorrador(claveActa(proyecto));
  };

  const formalizar = async (event) => {
    event.preventDefault();
    setIntentoEnvio(true);
    if (!validacion.valido) {
      if (validacion.errores.resultado) resultadoRef.current?.focus();
      else aprendizajesRef.current?.focus();
      return;
    }
    if (typeof onFormalizar !== 'function') return;
    // Con entregables o actividades abiertos, se pide confirmar viéndolos:
    // antes el proyecto pasaba a Finalizado con un clic aunque tuviera un
    // entregable atrasado.
    if (hayPendientes) {
      setConfirmandoCierre(validacion.valor);
      return;
    }
    await ejecutarCierre(validacion.valor);
  };

  const ejecutarCierre = async (valor) => {
    setAccionInterna('formalizar');
    try {
      await onFormalizar(valor);
      borrarBorrador(claveActa(proyecto));
      setConfirmandoCierre(null);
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
              <p>{proyecto?.cliente || 'Sin cliente'}, fecha final {formatearFecha(proyecto?.deadline)}</p>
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
                  <span className="micro-label">{cierre ? 'Proyecto reabierto' : 'Nueva acta'}</span>
                  <h2 id={formTitleId}>{cierre ? 'Revisar el acta de cierre' : 'Acta de cierre'}</h2>
                </span>
              </header>

          {estaFinalizado && !cierre && (
            <aside className="project-closure-warning" role="status">
              <IconAlerta aria-hidden="true" />
              <span className="project-closure-warning-body">
                <span>El proyecto figura finalizado, pero todavía no tiene un acta de cierre válida. Puedes reactivarlo para seguir trabajando en él, o registrar su acta abajo.</span>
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

          {/* En piezas, sin punto (dueño, 3 oct). */}
          <p className="project-closure-intro">
            <span>Resultado, desviaciones y aprendizajes del proyecto</span>
            <span>Al registrarla, el proyecto pasa a Finalizado y el acta queda en el historial</span>
          </p>

          <section className="project-closure-fields" aria-label="Contenido del acta">
                <TextArea
                  ref={resultadoRef}
                  label="Resultado (obligatorio)"
                  description="Describe el resultado entregado y su nivel de aceptación."
                  placeholder="Productos entregados, destinatario y conformidad"
                  value={borrador.resultado}
                  rows={3}
                  required
                  status={intentoEnvio && validacion.errores.resultado
                    ? { type: 'error', message: validacion.errores.resultado }
                    : undefined}
                  onChange={actualizar('resultado')}
                />
                <TextArea
                  label="Desviaciones (opcional)"
                  description="Registra cambios importantes de alcance, plazo, presupuesto o calidad."
                  placeholder="Sin desviaciones, o detalle de las diferencias frente al plan"
                  value={borrador.desviaciones}
                  rows={3}
                  onChange={actualizar('desviaciones')}
                />
                <TextArea
                  ref={aprendizajesRef}
                  label="Aprendizajes (obligatorio)"
                  description="Deja al menos una práctica que convenga repetir o evitar."
                  placeholder="Cambios sugeridos para el próximo proyecto"
                  value={borrador.aprendizajes}
                  rows={3}
                  required
                  status={intentoEnvio && validacion.errores.aprendizajes
                    ? { type: 'error', message: validacion.errores.aprendizajes }
                    : undefined}
                  onChange={actualizar('aprendizajes')}
                />
              </section>

          <footer className="project-closure-actions">
            {/* Sin frase de obligatorios: ya lo dicen la etiqueta de cada campo y
                «Requisitos para cerrar». */}
            <Button
              label="Registrar cierre"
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

      <aside className="documento-aside" aria-label="Requisitos para cerrar">
        <section className="panel project-closure-readiness" aria-label={`Avance del acta: ${preparacionCierre}%`}>
          <header><span><span className="micro-label">{estaFinalizado && cierre ? 'Cierre' : 'Requisitos para cerrar'}</span><strong>Avance del acta</strong></span><b className="tnum">{preparacionCierre}%</b></header>
          <span className="project-closure-readiness-bar" role="progressbar" aria-label="Avance del acta" aria-valuenow={preparacionCierre} aria-valuemin="0" aria-valuemax="100"><i style={{ '--closure-progress': preparacionCierre / 100 }} /></span>
          <ul>
            <li data-complete={String(borrador.resultado ?? '').trim() ? '' : undefined}><i aria-hidden="true" /><span><strong>Resultado</strong><small>Obligatorio</small></span></li>
            <li data-complete={String(borrador.aprendizajes ?? '').trim() ? '' : undefined}><i aria-hidden="true" /><span><strong>Aprendizajes</strong><small>Obligatorio</small></span></li>
            <li data-complete={String(borrador.desviaciones ?? '').trim() ? '' : undefined}><i aria-hidden="true" /><span><strong>Desviaciones</strong><small>Opcional</small></span></li>
          </ul>
          <footer>
            <strong>{estaFinalizado && cierre ? 'Acta registrada' : `${camposCompletos} de 2 campos obligatorios`}</strong>
            <span>{historial.length ? `${historial.length} ${historial.length === 1 ? 'acta conservada' : 'actas conservadas'}.` : 'Aún no hay actas: el acta queda guardada al finalizar el proyecto.'}</span>
          </footer>
        </section>
        {pasos.length > 0 && (
          <section className="panel project-closure-pasos" aria-label="Pasos para dar por cerrado">
            <header><span><span className="micro-label">Plantilla de cierre</span><strong>Pasos para dar por cerrado</strong></span><b className="tnum">{pasosHechos} de {pasos.length}</b></header>
            <ul>
              {pasos.map((paso) => (
                <li key={paso.texto}>
                  <label>
                    <input type="checkbox" checked={paso.hecho} disabled={!puedeMarcar} onChange={(event) => marcarPaso(paso, event.target.checked)} />
                    <span><strong>{paso.texto}</strong>{paso.fecha && <small>Hecho el {fmtCorto(paso.fecha)}</small>}</span>
                  </label>
                </li>
              ))}
            </ul>
            <footer><span>Los pasos se cambian en Ajustes del espacio.</span></footer>
          </section>
        )}
      </aside>

      {confirmandoCierre && (
        <ConfirmActionDialog
          title="Finalizar con pendientes"
          subtitle={`Cierre de ${proyecto.codigo ?? proyecto.nombre ?? 'el proyecto'}`}
          eyebrow="Revisa lo que sigue abierto"
          confirmLabel="Finalizar de todos modos"
          busy={ocupadoFormalizando}
          onClose={() => setConfirmandoCierre(null)}
          onConfirm={() => ejecutarCierre(confirmandoCierre)}
          details={[
            { label: 'Entregables sin entregar', value: String(pendientes?.entregables ?? 0) },
            { label: 'Actividades sin terminar', value: String(pendientes?.actividades ?? 0) },
            ...(pasosSinMarcar > 0 ? [{ label: 'Pasos de cierre sin marcar', value: String(pasosSinMarcar) }] : []),
          ]}
          note="El proyecto dejará las vistas diarias. Se puede reabrir desde aquí y el acta se conserva."
        >
          El proyecto pasará a Finalizado aunque todavía tiene trabajo abierto.
        </ConfirmActionDialog>
      )}

      {confirmandoReapertura && (cierre || estaFinalizado) && (
        <ConfirmActionDialog
          title={cierre ? 'Reabrir proyecto' : 'Reactivar proyecto'}
          subtitle={`Cambio de estado de ${proyecto.codigo ?? proyecto.nombre ?? 'el proyecto'}`}
          eyebrow={cierre ? 'El acta se conservará en el historial' : 'El proyecto volverá a Ejecución'}
          confirmLabel={cierre ? 'Reabrir proyecto' : 'Reactivar proyecto'}
          busy={ocupadoReabriendo}
          onClose={() => setConfirmandoReapertura(false)}
          onConfirm={confirmarReapertura}
          details={[
            { label: 'Proyecto', value: proyecto.nombre ?? 'Sin nombre' },
            ...(cierre ? [{ label: 'Cierre registrado', value: formatearFechaHora(cierre.formalizadoEn) }] : []),
            { label: 'Estado siguiente', value: 'Ejecución' },
          ]}
          note={cierre
            ? 'La reapertura no borra el resultado, las desviaciones ni los aprendizajes registrados en el cierre.'
            : 'El proyecto volverá a Ejecución y a aparecer en las vistas diarias. No se pierde ninguna información.'}
        >
          {cierre
            ? 'El proyecto volverá a Ejecución. Podrás revisar el acta y registrar de nuevo el cierre cuando corresponda.'
            : 'El proyecto volverá a Ejecución. Podrás registrar su acta de cierre más adelante.'}
        </ConfirmActionDialog>
      )}
    </section>
  );
}
