// Bitácora — dueño único del registro transversal. Registro por diálogo
// profesional, filtros como chips con conteo, pulso de 14 días y el diario
// agrupado por día llenando todo el alto disponible.
import { senalar } from '../../app/llegada.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { TIPO_LABEL, hoyISO, addDays, fmtLargo, fmtCorto } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { EmptyState, FiltroProyecto, IconButton, PageHeader, ViewGrid, ViewRegion, ViewSwitch, ViewToolbar } from '../../components/ui.jsx';
import { ColumnasPorDia, LeyendaDistribucion, PillApilada } from '../../components/graficos.jsx';
import SeguimientoBitacora from '../../components/SeguimientoBitacora.jsx';
import FiltroEnfoque, { useEnfoqueEnUrl } from '../../components/FiltroEnfoque.jsx';
import { autorDeRegistro, AVISO_QUIEN_REGISTRA, filtrarPorEnfoque } from '../../lib/enfoque.js';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { useToast } from '@astryxdesign/core/Toast';
import { IconBitacora, IconAgregar, IconEditar, IconEliminar } from '../../lib/icons.js';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import { iniciarMedicionOperativa, registrarMedicionOperativa } from '../../lib/operational-metrics.js';
import { responsablesActivos } from '../../lib/team-management.js';
import { alternarCompromiso, PLANTILLA_REUNION } from '../../lib/bitacora-format.js';
import { compromisosDeEntrada } from '../../lib/compromisos.js';
import { proyectoOperativo, proyectosOperativos } from '../../lib/project-lifecycle.js';
import BitacoraEditor from './BitacoraEditor.jsx';
import { actividadesDeProyecto } from '../../lib/reuniones.js';
import BitacoraEntryCard from './BitacoraEntryCard.jsx';
import LeccionesAprendidas from './LeccionesAprendidas.jsx';
import AvisoFaltante, { motivoFaltante } from '../../components/AvisoFaltante.jsx';
import './bitacora.css';
import { marcaElegida, opcionPersona, opcionProyecto, renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';

// Diálogo profesional de registro: tipo como segmentos semánticos, detalle
// multilínea, proyecto/autor/fecha explícitos.
export function FormularioEntrada({ data, mutate, proyectoInicial, entrada = null, onCerrar, restoreFocusRef = null }) {
  const toast = useToast();
  const autoresActivos = responsablesActivos(data);
  // Con «Soy yo» elegido no se pregunta el autor: una entrada nueva es tuya y
  // una editada conserva a quien la escribió.
  const autorFijo = autorDeRegistro(data);
  const autorHistorico = entrada?.autorId
    ? data.responsables.find((persona) => persona.id === entrada.autorId && persona.estado === 'retirado')
    : null;
  const proyectosVivos = proyectosOperativos(data.proyectos);
  const medicionRef = useRef(iniciarMedicionOperativa('bitacora.registrar'));
  const [form, setForm] = useState({
    proyectoId: entrada?.proyectoId ?? proyectoInicial ?? proyectosVivos[0]?.id,
    tipo: entrada?.tipo ?? 'avance',
    autorId: entrada?.autorId ?? autorFijo ?? autoresActivos.find((r) => r.rol === 'analista')?.id ?? autoresActivos[0]?.id,
    fecha: entrada?.fecha ?? hoyISO(),
    texto: entrada?.texto ?? '',
  });
  // Opciones como tarjeta: chip del proyecto con su color; avatar con el
  // color del cargo (sin «nombre — detalle» en una sola línea).
  const opcionesProyecto = proyectosVivos.map(opcionProyecto);
  const opcionesAutor = [
    ...autoresActivos.map((r) => opcionPersona(r)),
    ...(autorHistorico ? [opcionPersona(autorHistorico, 'Ya no está en el equipo')] : []),
  ];
  const registrar = () => {
    const campos = { ...form, texto: form.texto.trim() };
    mutate(entrada ? mut.updEntrada(entrada.id, campos) : mut.addEntrada(campos));
    if (!entrada) registrarMedicionOperativa(window.localStorage, medicionRef.current);
    toast({ body: entrada ? 'Entrada actualizada' : 'Entrada registrada', uniqueID: entrada ? 'entrada-editada' : 'entrada' });
    onCerrar();
  };
  return (
    <Dialog
      isOpen
      onOpenChange={(open) => !open && onCerrar()}
      purpose="form"
      width="var(--dialog-width-import)"
      maxHeight="calc(100vh - var(--space-8))"
    >
      <AppDialogHeader
        title={entrada ? 'Editar entrada' : 'Registrar entrada'}
        subtitle={entrada ? 'Solo cambia esta entrada' : 'Anota avances, reuniones, acuerdos, dificultades, observaciones o decisiones'}
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
      />
      <div className="astryx-dialog-cuerpo bitacora-form">
        <div className="registro-tipos" role="radiogroup" aria-label="Tipo de entrada">
          {Object.entries(TIPO_LABEL).map(([k, v]) => (
            <button key={k} role="radio" aria-checked={form.tipo === k}
              className={`registro-tipo ${form.tipo === k ? 'is-activo' : ''}`} data-tipo={k}
              onClick={() => setForm((actual) => ({
                ...actual,
                tipo: k,
                texto: k === 'reunion' && !actual.texto.trim() ? PLANTILLA_REUNION : actual.texto,
              }))}>
              {v}
            </button>
          ))}
        </div>
        {form.tipo === 'reunion' && (
          <div className="bitacora-plantilla-nota" role="note">
            <span>
              {form.texto === PLANTILLA_REUNION
                ? 'Se aplicó la plantilla de reunión: objetivo, temas, acuerdos y próximos pasos.'
                : 'Puedes partir de la plantilla de reunión: objetivo, temas, acuerdos y próximos pasos.'}
            </span>
            <button
              type="button"
              className="bitacora-template-btn"
              disabled={form.texto === PLANTILLA_REUNION}
              onClick={() => setForm((actual) => ({ ...actual, texto: PLANTILLA_REUNION }))}
            >
              {form.texto.trim() && form.texto !== PLANTILLA_REUNION ? 'Reemplazar con plantilla' : 'Aplicar plantilla'}
            </button>
          </div>
        )}
        <BitacoraEditor
          value={form.texto}
          tipo={form.tipo}
          personas={responsablesActivos(data)}
          entregables={data.proyectos.find((p) => p.id === form.proyectoId)?.entregables ?? []}
          actividades={actividadesDeProyecto(data, form.proyectoId)}
          onChange={(texto) => setForm((actual) => ({ ...actual, texto }))}
        />
        <div className="form-inline bitacora-form-meta">
          <div style={{ flex: 1, minWidth: 'var(--field-min-standard)' }}>
            <Selector label="Proyecto"
              options={opcionesProyecto}
              renderOption={renderOpcionTarjeta}
              startIcon={marcaElegida(opcionesProyecto, form.proyectoId)}
              value={form.proyectoId}
              onChange={(v) => setForm({ ...form, proyectoId: v })} />
          </div>
          {!autorFijo && (
            <div style={{ flex: 1, minWidth: 'var(--field-min-compact)' }}>
              <Selector label="Autor"
                description={AVISO_QUIEN_REGISTRA}
                options={opcionesAutor}
                renderOption={renderOpcionTarjeta}
                startIcon={marcaElegida(opcionesAutor, form.autorId)}
                value={form.autorId}
                onChange={(v) => setForm({ ...form, autorId: v })} />
            </div>
          )}
          <AppDateField label="Fecha" value={form.fecha}
            onChange={(value) => setForm({ ...form, fecha: value ?? hoyISO() })} />
        </div>
        <div className="dialog-actions">
          <AvisoFaltante id="faltante-entrada" accion={entrada ? 'guardar' : 'registrarla'} faltantes={[!form.texto.trim() && 'el contenido', !form.proyectoId && 'el proyecto']} />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label={entrada ? 'Guardar cambios' : 'Registrar entrada'} variant="primary"
            {...motivoFaltante('faltante-entrada', [!form.texto.trim() && 'el contenido', !form.proyectoId && 'el proyecto'])}
            isDisabled={!form.texto.trim() || !form.proyectoId} onClick={registrar} />
        </div>
      </div>
    </Dialog>
  );
}

const etiquetaDia = (fecha) => {
  const hoy = hoyISO();
  if (fecha === hoy) return 'Hoy';
  if (fecha === addDays(hoy, -1)) return 'Ayer';
  return fmtLargo(fecha);
};

export default function Bitacora({
  abrirProyecto, bitacoraProyectoId, bitacoraEntradaId = null, bitacoraSeccion = 'registro', onCambiarSeccion,
}) {
  const { data, mutate } = useStore();
  const toastBitacora = useToast();
  // Marcar un compromiso desde la tarjeta es un cambio de un clic, como en el
  // acta de Reuniones: no hace falta abrir la entrada para cerrarlo.
  const alternarTarea = (entrada, indice) => {
    const texto = alternarCompromiso(entrada.texto, indice);
    if (texto === entrada.texto) return;
    mutate(mut.updEntrada(entrada.id, { texto }));
    const cumplido = compromisosDeEntrada({ ...entrada, texto }).find((item) => item.indice === indice)?.completada;
    toastBitacora({ body: cumplido ? 'Compromiso marcado como cumplido' : 'Compromiso abierto de nuevo', uniqueID: 'compromiso-cumplido' });
  };
  const seccion = ['seguimiento', 'lecciones'].includes(bitacoraSeccion) ? bitacoraSeccion : 'registro';
  const [registrandoLeccion, setRegistrandoLeccion] = useState(false);
  // Llega pre-filtrada cuando se salta desde Proyectos.
  const [filtroProyecto, setFiltroProyecto] = useState(bitacoraProyectoId ?? 'todos');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [registrando, setRegistrando] = useState(false);
  const [editando, setEditando] = useState(null);
  const [eliminando, setEliminando] = useState(null);
  const registrarRef = useRef(null);
  const accionesRef = useRef(new Map());

  useEffect(() => {
    setFiltroProyecto(bitacoraProyectoId ?? 'todos');
  }, [bitacoraProyectoId]);

  useEffect(() => {
    if (seccion === 'seguimiento') setRegistrando(false);
  }, [seccion]);

  const delProyecto = useMemo(
    () => data.bitacora.filter((e) => filtroProyecto === 'todos' || e.proyectoId === filtroProyecto),
    [data, filtroProyecto]
  );

  // Seguimiento (F5): «Todo / Mi equipo / Yo» por quien sigue el asunto
  // (o, sin responsable de seguimiento, quien lo registró), como en Alertas.
  const enfoque = useEnfoqueEnUrl();
  const delEnfoque = useMemo(() => filtrarPorEnfoque(delProyecto, data, {
    alcance: enfoque.alcance,
    responsablesDe: (entrada) => [entrada.seguimientoResponsableId ?? entrada.autorId],
  }), [delProyecto, data, enfoque.alcance]);

  const conteos = useMemo(() => {
    const c = { todos: delProyecto.length, avance: 0, dificultad: 0, observacion: 0, decision: 0, reunion: 0 };
    for (const e of delProyecto) c[e.tipo] = (c[e.tipo] ?? 0) + 1;
    return c;
  }, [delProyecto]);

  const porDia = useMemo(() => {
    const filtradas = delProyecto
      .filter((e) => filtroTipo === 'todos' || e.tipo === filtroTipo)
      .sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    const grupos = [];
    for (const e of filtradas) {
      const ultimo = grupos[grupos.length - 1];
      if (ultimo?.fecha === e.fecha) ultimo.entradas.push(e);
      else grupos.push({ fecha: e.fecha, entradas: [e] });
    }
    return grupos;
  }, [delProyecto, filtroTipo]);

  const nEntradas = porDia.reduce((s, g) => s + g.entradas.length, 0);

  // Al llegar con una entrada en la URL (p. ej. «Abrir la nota» del Registro
  // de decisiones), se lleva la vista hasta ella y se le da el foco.
  // La señal de llegada una sola vez por entrada: si luego cambian los datos,
  // no vuelve a saltar.
  const entradaSenaladaRef = useRef(null);
  useEffect(() => {
    if (seccion !== 'registro' || !bitacoraEntradaId || entradaSenaladaRef.current === bitacoraEntradaId) return undefined;
    const frame = requestAnimationFrame(() => {
      const objetivo = [...(document.querySelectorAll('.bitacora-diario [data-entrada-id]'))]
        .find((elemento) => elemento.dataset.entradaId === bitacoraEntradaId);
      if (!objetivo) return;
      entradaSenaladaRef.current = bitacoraEntradaId;
      senalar(objetivo);
    });
    return () => cancelAnimationFrame(frame);
  }, [seccion, bitacoraEntradaId, porDia]);
  const entradaEditable = (entrada) => mut.entradaBitacoraEditable(entrada)
    && data.proyectos.some((proyecto) => proyecto.id === entrada.proyectoId && proyectoOperativo(proyecto));

  // Pulso de los últimos 14 días (apilado por tipo, colores semánticos)
  const COLOR_TIPO = {
    avance: 'var(--success)', dificultad: 'var(--warn)',
    observacion: 'var(--primary)', decision: 'var(--tipo-decision, var(--signal))', reunion: 'var(--data-neutral)',
  };
  const pulso = useMemo(() => {
    const hoy = hoyISO();
    return Array.from({ length: 14 }, (_, i) => {
      const fecha = addDays(hoy, i - 13);
      const delDia = delProyecto.filter((e) => e.fecha === fecha);
      return {
        etiqueta: fmtCorto(fecha),
        esHoy: fecha === hoy,
        partes: Object.keys(COLOR_TIPO).map((t) => ({
          nombre: TIPO_LABEL[t],
          valor: delDia.filter((e) => e.tipo === t).length,
          color: COLOR_TIPO[t],
        })),
      };
    });
  }, [delProyecto]);
  const resumenPulso = useMemo(() => {
    const totales = pulso.map((dia) => dia.partes.reduce((suma, parte) => suma + parte.valor, 0));
    return {
      entradas: totales.reduce((suma, total) => suma + total, 0),
      diasActivos: totales.filter((total) => total > 0).length,
    };
  }, [pulso]);

  return (
    <div className="page-frame has-toolbar bitacora-frame">
      {/* El título es la sección; Entradas y Seguimiento son modos de la barra. */}
      <PageHeader
        eyebrow="Gestión del área"
        title="Bitácora"
        meta={seccion === 'registro' ? `${nEntradas} ${nEntradas === 1 ? 'entrada' : 'entradas'}`
          : seccion === 'lecciones' ? `${(data.lecciones ?? []).length} ${(data.lecciones ?? []).length === 1 ? 'lección' : 'lecciones'}` : null}
        action={seccion === 'registro' ? (
          <button ref={registrarRef} className="btn-cta" onClick={() => setRegistrando(true)}>
            <IconAgregar aria-hidden="true" /> Registrar entrada
          </button>
        ) : seccion === 'lecciones' ? (
          <button className="btn-cta" onClick={() => setRegistrandoLeccion(true)}>
            <IconAgregar aria-hidden="true" /> Registrar lección
          </button>
        ) : null}
      />
      <ViewToolbar
        as="section"
        className="page-frame-toolbar bitacora-filtros"
        label="Vista y filtros de la bitácora"
        modes={(
          <ViewSwitch
            label="Modo de la bitácora"
            value={seccion}
            onChange={(valor) => onCambiarSeccion?.(valor)}
            options={[{ id: 'registro', label: 'Entradas' }, { id: 'seguimiento', label: 'Seguimiento' }, { id: 'lecciones', label: 'Lecciones aprendidas' }]}
          />
        )}
        filters={seccion === 'registro' ? (
          <>
            <span className="filter-chips" role="group" aria-label="Filtrar por tipo">
              {['todos', 'avance', 'dificultad', 'observacion', 'decision', 'reunion'].map((t) => (
                <button
                  type="button"
                  key={t}
                  className="filter-chip"
                  data-tipo={t}
                  aria-pressed={filtroTipo === t}
                  onClick={() => setFiltroTipo(filtroTipo === t && t !== 'todos' ? 'todos' : t)}
                >
                  {t === 'todos' ? 'Todas' : TIPO_LABEL[t]} <b className="tnum">{conteos[t] ?? 0}</b>
                </button>
              ))}
            </span>
            <FiltroProyecto proyectos={data.proyectos} value={filtroProyecto} onChange={setFiltroProyecto} />
          </>
        ) : seccion === 'lecciones' ? (
          <FiltroProyecto proyectos={data.proyectos} value={filtroProyecto} onChange={setFiltroProyecto} />
        ) : (
          <FiltroEnfoque data={data} alcance={enfoque.alcance} onAlcance={enfoque.setAlcance} />
        )}
      />
      {seccion === 'registro' ? (
        <div className="page-frame-body es-workbench bitacora-body">
          <ViewGrid template="rows-band-main" className="bitacora-grid">
            <section className="bitacora-pulso" aria-label="Entradas de los últimos 14 días">
              <div className="bitacora-pulso-head">
                <div className="bitacora-pulso-copy">
                  <span className="micro-label">Actividad de los últimos 14 días</span>
                  <span className="bitacora-pulso-resumen">
                    <strong className="tnum">{resumenPulso.entradas}</strong>
                    {resumenPulso.entradas === 1 ? ' entrada' : ' entradas'}
                    {' '}<strong className="tnum bitacora-pulso-pieza">{resumenPulso.diasActivos}</strong>
                    {resumenPulso.diasActivos === 1 ? ' día activo' : ' días activos'}
                  </span>
                </div>
              </div>
              <div className="bitacora-pulso-visual">
                <ColumnasPorDia dias={pulso} size="compact" />
                <aside aria-label="Entradas por tipo">
                  <span><span className="micro-label">Entradas por tipo</span><strong>{delProyecto.length} {delProyecto.length === 1 ? 'entrada' : 'entradas'} en total</strong></span>
                  <PillApilada
                    size="prominent"
                    titulo="Entradas de bitácora por tipo"
                    partes={Object.keys(COLOR_TIPO).map((tipo) => ({ nombre: TIPO_LABEL[tipo], valor: conteos[tipo] ?? 0, color: COLOR_TIPO[tipo] }))}
                  />
                  <LeyendaDistribucion
                    label="Leyenda de entradas por tipo"
                    items={Object.keys(COLOR_TIPO).map((tipo) => ({
                      id: tipo, nombre: TIPO_LABEL[tipo], valor: conteos[tipo] ?? 0, color: COLOR_TIPO[tipo],
                    }))}
                  />
                </aside>
              </div>
            </section>
            <ViewRegion
              eyebrow="Bitácora del área"
              title="Entradas por fecha"
              meta={`${nEntradas} ${nEntradas === 1 ? 'entrada' : 'entradas'}`}
              label="Entradas de la bitácora por fecha"
              className="bitacora-region"
              center={nEntradas === 0}
              bodyClassName="bitacora-diario"
            >
              {porDia.map((g) => (
                <section key={g.fecha} className="bitacora-dia" aria-label={etiquetaDia(g.fecha)}>
                  <h2 className="bitacora-dia-titulo">
                    <span className="micro-label">{etiquetaDia(g.fecha)}</span>
                    <span
                      className="bitacora-dia-n tnum"
                      aria-label={`${g.entradas.length} ${g.entradas.length === 1 ? 'entrada' : 'entradas'}`}
                    >
                      {g.entradas.length}
                    </span>
                    <span className="bitacora-dia-linea" aria-hidden="true" />
                  </h2>
                  <div className="bitacora-lista">
                    {g.entradas.map((e) => {
                      const p = data.proyectos.find((x) => x.id === e.proyectoId);
                      return (
                        <BitacoraEntryCard
                          key={e.id}
                          entrada={e}
                          resp={data.responsables.find((r) => r.id === e.autorId)}
                          proyecto={p}
                          resaltada={e.id === bitacoraEntradaId}
                          onToggleTarea={(indice) => alternarTarea(e, indice)}
                          acciones={<div className="bitacora-item-acciones">
                            {!entradaEditable(e) ? (
                              <span className="chip bitacora-origen" title="Esta entrada la creó otra sección de ArtTracker, como la reunión de estatus de proyectos, y no se puede editar.">Entrada automática</span>
                            ) : <>
                              <IconButton
                                buttonRef={(elemento) => {
                                  if (elemento) accionesRef.current.set(e.id, elemento);
                                  else accionesRef.current.delete(e.id);
                                }}
                                label={`Editar entrada: ${e.texto}`}
                                tooltip="Editar entrada"
                                Icon={IconEditar}
                                onClick={() => setEditando(e)}
                              />
                              <IconButton danger label={`Eliminar entrada: ${e.texto}`} tooltip="Eliminar entrada" Icon={IconEliminar} onClick={() => setEliminando(e)} />
                            </>}
                            {p && (
                              <button className="chip bitacora-abrir" onClick={() => abrirProyecto(p.id)}
                                title={`Abrir ${p.nombre}`}>
                                Ver proyecto
                              </button>
                            )}
                          </div>}
                        />
                      );
                    })}
                  </div>
                </section>
              ))}
              {nEntradas === 0 && (
                <EmptyState
                  Icon={IconBitacora}
                  title={filtroTipo !== 'todos' || filtroProyecto !== 'todos' ? 'Nada por aquí con estos filtros' : 'Todavía no hay entradas'}
                  description={filtroTipo !== 'todos' || filtroProyecto !== 'todos'
                    ? 'Ajusta el proyecto o el tipo, quita los filtros o usa «Registrar entrada».'
                    : 'Usa «Registrar entrada» para anotar la primera.'}
                  actions={filtroTipo !== 'todos' || filtroProyecto !== 'todos'
                    ? <button type="button" className="btn-ghost" onClick={() => { setFiltroTipo('todos'); setFiltroProyecto('todos'); }}>Quitar filtros</button>
                    : null}
                />
              )}
            </ViewRegion>
          </ViewGrid>
        </div>
      ) : seccion === 'lecciones' ? (
        <div className="page-frame-body es-workbench bitacora-lecciones-body">
          <LeccionesAprendidas
            data={data}
            mutate={mutate}
            abrirProyecto={abrirProyecto}
            filtroProyecto={filtroProyecto}
            registrando={registrandoLeccion}
            onCerrarRegistro={() => setRegistrandoLeccion(false)}
          />
        </div>
      ) : (
        <div className="page-frame-body es-workbench bitacora-seguimiento-body">
          <SeguimientoBitacora
            data={data}
            entradas={delEnfoque}
            mutate={mutate}
            abrirProyecto={abrirProyecto}
            entradaSeleccionadaId={bitacoraEntradaId}
          />
        </div>
      )}
      {seccion === 'registro' && registrando && (
        <FormularioEntrada
          data={data}
          mutate={mutate}
          proyectoInicial={filtroProyecto !== 'todos' ? filtroProyecto : undefined}
          onCerrar={() => setRegistrando(false)}
        />
      )}
      {seccion === 'registro' && editando && entradaEditable(editando) && (
        <FormularioEntrada
          data={data}
          mutate={mutate}
          entrada={editando}
          restoreFocusRef={{ current: accionesRef.current.get(editando.id) ?? registrarRef.current }}
          onCerrar={() => setEditando(null)}
        />
      )}
      {seccion === 'registro' && eliminando && entradaEditable(eliminando) && (
        <ConfirmActionDialog
          title="Eliminar entrada"
          subtitle="Bitácora · entrada manual"
          tone="destructive"
          confirmLabel="Eliminar entrada"
          restoreFocusRef={registrarRef}
          details={[
            { label: 'Fecha', value: fmtCorto(eliminando.fecha) },
            { label: 'Tipo', value: TIPO_LABEL[eliminando.tipo] },
          ]}
          note="La entrada se quitará de la bitácora del proyecto. Esta acción no se puede deshacer."
          onClose={() => setEliminando(null)}
          onConfirm={() => {
            mutate(mut.delEntrada(eliminando.id));
            setEliminando(null);
          }}
        >
          Confirma que quieres eliminar esta entrada.
        </ConfirmActionDialog>
      )}
    </div>
  );
}
