// Bitácora — dueño único del registro transversal. Registro por diálogo
// profesional, filtros como chips con conteo, pulso de 14 días y el diario
// agrupado por día llenando todo el alto disponible.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../lib/store.jsx';
import { TIPO_LABEL, hoyISO, addDays, fmtLargo, fmtCorto, ROL_LABEL } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { EmptyState, IconButton, ModuleHeading, ViewGrid, ViewRegion, ViewToolbar } from '../../components/ui.jsx';
import { ColumnasPorDia, LeyendaDistribucion, PillApilada } from '../../components/graficos.jsx';
import SeguimientoBitacora from '../../components/SeguimientoBitacora.jsx';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { useToast } from '@astryxdesign/core/Toast';
import { IconBitacora, IconAgregar, IconEditar, IconEliminar } from '../../lib/icons.js';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import { iniciarMedicionOperativa, registrarMedicionOperativa } from '../../lib/operational-metrics.js';
import { responsablesActivos } from '../../lib/team-management.js';
import { PLANTILLA_REUNION } from '../../lib/bitacora-format.js';
import { proyectoOperativo, proyectosOperativos } from '../../lib/project-lifecycle.js';
import BitacoraEditor from './BitacoraEditor.jsx';
import { actividadesDeProyecto } from '../../lib/reuniones.js';
import BitacoraEntryCard from './BitacoraEntryCard.jsx';
import './bitacora.css';

// Diálogo profesional de registro: tipo como segmentos semánticos, detalle
// multilínea, proyecto/autor/fecha explícitos.
function FormularioEntrada({ data, mutate, proyectoInicial, entrada = null, onCerrar, restoreFocusRef = null }) {
  const toast = useToast();
  const autoresActivos = responsablesActivos(data);
  const autorHistorico = entrada?.autorId
    ? data.responsables.find((persona) => persona.id === entrada.autorId && persona.estado === 'retirado')
    : null;
  const proyectosVivos = proyectosOperativos(data.proyectos);
  const medicionRef = useRef(iniciarMedicionOperativa('bitacora.registrar'));
  const [form, setForm] = useState({
    proyectoId: entrada?.proyectoId ?? proyectoInicial ?? proyectosVivos[0]?.id,
    tipo: entrada?.tipo ?? 'avance',
    autorId: entrada?.autorId ?? autoresActivos.find((r) => r.rol === 'analista')?.id ?? autoresActivos[0]?.id,
    fecha: entrada?.fecha ?? hoyISO(),
    texto: entrada?.texto ?? '',
  });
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
        subtitle={entrada ? 'Actualiza únicamente el registro manual seleccionado' : 'Conserva avances, reuniones, acuerdos, dificultades, observaciones y decisiones'}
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
                ? 'La plantilla estructurada de reunión está aplicada: agenda, acuerdos y tareas.'
                : 'Las reuniones pueden partir de una plantilla estructurada con agenda, acuerdos y tareas.'}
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
              options={proyectosVivos.map((p) => ({ value: p.id, label: `${p.nombre} — ${p.codigo}` }))}
              value={form.proyectoId}
              onChange={(v) => setForm({ ...form, proyectoId: v })} />
          </div>
          <div style={{ flex: 1, minWidth: 'var(--field-min-compact)' }}>
            <Selector label="Autor"
              options={[
                ...autoresActivos.map((r) => ({ value: r.id, label: `${r.nombre} — ${ROL_LABEL[r.rol]}` })),
                ...(autorHistorico ? [{ value: autorHistorico.id, label: `${autorHistorico.nombre} — histórico` }] : []),
              ]}
              value={form.autorId}
              onChange={(v) => setForm({ ...form, autorId: v })} />
          </div>
          <AppDateField label="Fecha" value={form.fecha}
            onChange={(value) => setForm({ ...form, fecha: value ?? hoyISO() })} />
        </div>
        <div className="dialog-actions">
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label={entrada ? 'Guardar cambios' : 'Registrar entrada'} variant="primary"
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

export default function Bitacora({ abrirProyecto, bitacoraProyectoId, bitacoraEntradaId = null, bitacoraSeccion = 'registro' }) {
  const { data, mutate } = useStore();
  const seccion = bitacoraSeccion === 'seguimiento' ? 'seguimiento' : 'registro';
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
  const entradaEditable = (entrada) => mut.entradaBitacoraEditable(entrada)
    && data.proyectos.some((proyecto) => proyecto.id === entrada.proyectoId && proyectoOperativo(proyecto));

  // Pulso de los últimos 14 días (apilado por tipo, colores semánticos)
  const COLOR_TIPO = {
    avance: 'var(--success)', dificultad: 'var(--warn)',
    observacion: 'var(--primary)', decision: 'var(--signal)', reunion: 'var(--module-accent)',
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
    <div className={`page-frame ${seccion === 'registro' ? 'has-toolbar' : ''} bitacora-frame`.trim()}>
      <header className="page-frame-header bitacora-header">
        <ModuleHeading
          eyebrow="Bitácora"
          title={seccion === 'seguimiento' ? 'Seguimiento' : 'Registro'}
          Icon={IconBitacora}
        />
        {seccion === 'registro' && (
          <button ref={registrarRef} className="btn-cta" onClick={() => setRegistrando(true)}>
            <IconAgregar aria-hidden="true" /> Registrar entrada
          </button>
        )}
      </header>
      {seccion === 'registro' && (
        <ViewToolbar as="section" className="page-frame-toolbar bitacora-filtros" label="Filtros de la bitácora">
          <div className="bitacora-chips" role="group" aria-label="Filtrar por tipo">
            {['todos', 'avance', 'dificultad', 'observacion', 'decision', 'reunion'].map((t) => (
              <button
                key={t}
                className={`chip bitacora-chip ${filtroTipo === t ? 'is-activo' : ''}`}
                data-tipo={t}
                aria-pressed={filtroTipo === t}
                onClick={() => setFiltroTipo(t)}
              >
                {t === 'todos' ? 'Todas' : TIPO_LABEL[t]}
                <span className="tnum bitacora-chip-n">{conteos[t] ?? 0}</span>
              </button>
            ))}
          </div>
          <div className="field bitacora-filtro-proy">
            <label htmlFor="bf-proy" className="sr-only">Proyecto</label>
            <select id="bf-proy" className="select" value={filtroProyecto}
              onChange={(e) => setFiltroProyecto(e.target.value)}>
              <option value="todos">Todos los proyectos</option>
              {data.proyectos.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre} — {p.codigo}</option>
              ))}
            </select>
          </div>
          <span className="bitacora-conteo tnum">
            {nEntradas} {nEntradas === 1 ? 'entrada' : 'entradas'}
          </span>
        </ViewToolbar>
      )}
      {seccion === 'registro' ? (
        <div className="page-frame-body es-workbench bitacora-body">
          <ViewGrid template="rows-band-main" className="bitacora-grid">
            <section className="bitacora-pulso" aria-label="Entradas de los últimos 14 días">
              <div className="bitacora-pulso-head">
                <div className="bitacora-pulso-copy">
                  <span className="micro-label">Pulso de actividad · 14 días</span>
                  <span className="bitacora-pulso-resumen">
                    <strong className="tnum">{resumenPulso.entradas}</strong>
                    {resumenPulso.entradas === 1 ? ' entrada' : ' entradas'}
                    <span aria-hidden="true"> · </span>
                    <strong className="tnum">{resumenPulso.diasActivos}</strong>
                    {resumenPulso.diasActivos === 1 ? ' día activo' : ' días activos'}
                  </span>
                </div>
              </div>
              <div className="bitacora-pulso-visual">
                <ColumnasPorDia dias={pulso} size="compact" />
                <aside aria-label="Distribución histórica de entradas por tipo">
                  <span><span className="micro-label">Distribución histórica</span><strong>{delProyecto.length} registros filtrados</strong></span>
                  <PillApilada
                    size="prominent"
                    titulo="Entradas de bitácora por tipo"
                    partes={Object.keys(COLOR_TIPO).map((tipo) => ({ nombre: TIPO_LABEL[tipo], valor: conteos[tipo] ?? 0, color: COLOR_TIPO[tipo] }))}
                  />
                  <LeyendaDistribucion
                    label="Distribución histórica por tipo"
                    items={Object.keys(COLOR_TIPO).map((tipo) => ({
                      id: tipo, nombre: TIPO_LABEL[tipo], valor: conteos[tipo] ?? 0, color: COLOR_TIPO[tipo],
                    }))}
                  />
                </aside>
              </div>
            </section>
            <ViewRegion
              eyebrow="Memoria del área"
              title="Diario cronológico"
              meta={`${nEntradas} ${nEntradas === 1 ? 'entrada' : 'entradas'}`}
              label="Diario cronológico de la bitácora"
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
                          acciones={<div className="bitacora-item-acciones">
                            {!entradaEditable(e) ? (
                              <span className="chip bitacora-origen" title="Este registro conserva una decisión generada por otro flujo y no puede reescribirse.">Registro generado</span>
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
                  title="Nada por aquí con estos filtros"
                  description="Ajusta el proyecto o el tipo, o usa «Registrar entrada»."
                />
              )}
            </ViewRegion>
          </ViewGrid>
        </div>
      ) : (
        <div className="page-frame-body es-workbench bitacora-seguimiento-body">
          <SeguimientoBitacora
            data={data}
            entradas={delProyecto}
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
          subtitle="Bitácora · registro manual"
          tone="destructive"
          confirmLabel="Eliminar entrada"
          restoreFocusRef={registrarRef}
          details={[
            { label: 'Fecha', value: fmtCorto(eliminando.fecha) },
            { label: 'Tipo', value: TIPO_LABEL[eliminando.tipo] },
          ]}
          note="La entrada dejará de formar parte de la memoria del proyecto y esta acción no se puede deshacer."
          onClose={() => setEliminando(null)}
          onConfirm={() => {
            mutate(mut.delEntrada(eliminando.id));
            setEliminando(null);
          }}
        >
          Confirma que este registro manual ya no debe conservarse.
        </ConfirmActionDialog>
      )}
    </div>
  );
}
