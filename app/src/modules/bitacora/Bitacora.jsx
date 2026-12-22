// Bitácora — dueño único del registro transversal. Registro por diálogo
// profesional, filtros como chips con conteo, pulso de 14 días y el diario
// agrupado por día llenando todo el alto disponible.
import { senalar } from '../../app/llegada.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../../lib/store.jsx';
import { TIPO_LABEL, hoyISO, addDays, fmtLargo, fmtCorto } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { MODOS_BITACORA } from '../../lib/modos-bitacora.js';
import { EmptyState, FiltroProyecto, IconButton, PageHeader, ViewGrid, ViewRegion, ViewSwitch, ViewToolbar } from '../../components/ui.jsx';
import { ColumnasPorDia, LeyendaDistribucion, PillApilada } from '../../components/graficos.jsx';
import SeguimientoBitacora from '../../components/SeguimientoBitacora.jsx';
import FiltroEnfoque, { useEnfoqueEnUrl } from '../../components/FiltroEnfoque.jsx';
import { filtrarPorEnfoque } from '../../lib/enfoque.js';
import { useToast } from '@astryxdesign/core/Toast';
import { useRecienAgregados } from '../../lib/use-recien-agregados.js';
import { IconBitacora, IconAgregar, IconPegarReporte, IconCronograma, IconEditar, IconEliminar } from '../../lib/icons.js';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import { alternarCompromiso } from '../../lib/bitacora-format.js';
import { compromisosDeEntrada } from '../../lib/compromisos.js';
import { proyectoOperativo } from '../../lib/project-lifecycle.js';
import BitacoraEntryCard from './BitacoraEntryCard.jsx';
import LeccionesAprendidas from './LeccionesAprendidas.jsx';
import RevisarEntrada from './RevisarEntrada.jsx';
import PegarYAnotar from '../../components/PegarYAnotar.jsx';
import EscribirConPlan from './escribir/EscribirConPlan.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { aplicarLote } from '../../lib/operaciones/index.js';
import { automaticasEnBitacora, devolverAutomaticas } from '../../lib/operaciones/historial-sistema.js';
import './bitacora.css';

export { FormularioEntrada } from './FormularioEntrada.jsx';
import { FormularioEntrada } from './FormularioEntrada.jsx';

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
  // Lo que la app escribió sola (importaciones, funciones) sale a un
  // historial aparte; la bitácora queda con lo que escribe la persona.
  const automaticas = useMemo(() => automaticasEnBitacora(data).total, [data]);
  const separarAutomaticas = () => {
    const pedidos = [{ op: 'bitacora.separar_automaticas', args: {} }];
    const ctx = { canal: 'interfaz' };
    if (!aplicarLote(data, pedidos, ctx).ok) return;
    // Deshacer después de otro cambio (p. ej. guardar una nota): vuelven
    // justo las que se movieron y lo escrito después se queda.
    const movidas = automaticasEnBitacora(data).ids;
    aplicarConDeshacer({
      toast: toastBitacora,
      mutate,
      cambio: (d) => {
        const r = aplicarLote(d, pedidos, ctx);
        return r.ok ? r.datos : d;
      },
      siCambioDespues: devolverAutomaticas({ ids: movidas }),
      mensaje: automaticas === 1 ? 'Se pasó 1 entrada automática al historial aparte' : `Se pasaron ${automaticas} entradas automáticas al historial aparte`,
      uniqueID: 'separar-automaticas',
    });
  };
  const toastBitacora = useToast();
  // La entrada recién registrada (aquí, desde Hoy o al pegar un correo)
  // llega con una marca y queda a la vista.
  const recientes = useRecienAgregados(data.bitacora.map((e) => e.id), { desplazar: bitacoraSeccion !== 'escribir' });
  // Marcar un compromiso desde la tarjeta es un cambio de un clic, como en el
  // acta de Reuniones: no hace falta abrir la entrada para cerrarlo.
  const alternarTarea = (entrada, indice) => {
    const texto = alternarCompromiso(entrada.texto, indice);
    if (texto === entrada.texto) return;
    mutate(mut.updEntrada(entrada.id, { texto }));
    const cumplido = compromisosDeEntrada({ ...entrada, texto }).find((item) => item.indice === indice)?.completada;
    toastBitacora({ body: cumplido ? 'Compromiso marcado como hecho' : 'Compromiso abierto de nuevo', uniqueID: 'compromiso-cumplido' });
  };
  const seccion = ['escribir', 'seguimiento', 'lecciones'].includes(bitacoraSeccion) ? bitacoraSeccion : 'registro';
  const [registrandoLeccion, setRegistrandoLeccion] = useState(false);
  // Llega pre-filtrada cuando se salta desde Proyectos.
  const [filtroProyecto, setFiltroProyecto] = useState(bitacoraProyectoId ?? 'todos');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [registrando, setRegistrando] = useState(false);
  const [editando, setEditando] = useState(null);
  // Revisar lo acordado de una entrada ya guardada (U11b del loop de ingreso).
  const [revisando, setRevisando] = useState(null);
  const [eliminando, setEliminando] = useState(null);
  const registrarRef = useRef(null);
  const pegarRef = useRef(null);
  // Escribir es una sección de Notas. Los enlaces guardados con ?escribir=1
  // (antes abrían un diálogo) llegan a ella.
  const [parametros, setParametros] = useSearchParams();
  const irAEscribir = (proyectoId, opciones) => {
    const siguientes = new URLSearchParams(parametros);
    siguientes.delete('escribir');
    siguientes.delete('entrada');
    siguientes.set('modo', 'escribir');
    if (proyectoId) siguientes.set('proyecto', proyectoId); else siguientes.delete('proyecto');
    setParametros(siguientes, opciones);
  };
  useEffect(() => {
    if (parametros.get('escribir') === '1') irAEscribir(parametros.get('proyecto'), { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parametros]);
  const [pegando, setPegando] = useState(false);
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

  // Sin ninguna entrada, el pulso de 14 días y los chips quedaban en cero:
  // ruido alrededor del estado vacío. Vuelven con la primera nota.
  const bitacoraVacia = data.bitacora.length === 0;

  const conteos = useMemo(() => {
    const c = { todos: delProyecto.length, avance: 0, dificultad: 0, observacion: 0, decision: 0, reunion: 0, reporte: 0 };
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
    observacion: 'var(--primary)', decision: 'var(--tipo-decision, var(--signal))', reunion: 'var(--data-neutral)', reporte: 'var(--tipo-reporte, var(--info-fg))',
  };
  const pulso = useMemo(() => {
    const hoy = hoyISO();
    return Array.from({ length: 14 }, (_, i) => {
      const fecha = addDays(hoy, i - 13);
      const delDia = delProyecto.filter((e) => e.fecha === fecha);
      return {
        etiqueta: fmtCorto(fecha),
        // Bajo cada columna va solo el número del día: «3 dic» no cabía y se
        // cortaba en «3 …». La fecha completa sigue en el globo.
        corta: String(Number(fecha.slice(8, 10))),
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

  const modos = (
    <ViewSwitch
      label="Modo de la bitácora"
      value={seccion}
      onChange={(valor) => onCambiarSeccion?.(valor)}
      options={MODOS_BITACORA}
    />
  );

  return (
    <div className="page-frame has-toolbar bitacora-frame">
      {/* El título es la sección; Entradas y Seguimiento son modos de la barra. */}
      <PageHeader
        eyebrow="Notas"
        title="Bitácora"
        // En Entradas el conteo ya va en «Entradas por fecha»; repetirlo aquí lo
        // bajaba a una segunda fila bajo los botones en 1180 px.
        action={seccion === 'registro' ? (
          <>
            {automaticas > 0 && (
              <button className="btn-ghost" onClick={separarAutomaticas}
                title="Las entradas que escribió la app (importación del cronograma, funciones del equipo) pasan a un historial aparte. No se borran y se puede deshacer.">
                Sacar {automaticas} {automaticas === 1 ? 'entrada automática' : 'entradas automáticas'}
              </button>
            )}
            <button ref={pegarRef} className="btn-ghost" onClick={() => setPegando(true)}>
              <IconPegarReporte aria-hidden="true" /> Pegar un correo
            </button>
            <button ref={registrarRef} className="btn-cta" onClick={() => irAEscribir(filtroProyecto !== 'todos' ? filtroProyecto : null)}>
              <IconAgregar aria-hidden="true" /> Escribir nota
            </button>
          </>
        ) : seccion === 'lecciones' ? (
          <button className="btn-cta" onClick={() => setRegistrandoLeccion(true)}>
            <IconAgregar aria-hidden="true" /> Registrar lección
          </button>
        ) : null}
      />
      {seccion === 'escribir' ? (
        <EscribirConPlan data={data} mutate={mutate} proyectoInicial={bitacoraProyectoId} modos={modos} />
      ) : (
      <ViewToolbar
        as="section"
        className="page-frame-toolbar bitacora-filtros"
        label="Vista y filtros de la bitácora"
        modes={modos}
        filters={seccion === 'registro' ? (bitacoraVacia ? null : (
          <>
            <span className="filter-chips" role="group" aria-label="Filtrar por tipo">
              {/* Un tipo sin entradas no filtra nada: su chip en cero solo empujaba
                  el selector de proyecto fuera de la fila en el iPad. */}
              {['todos', 'avance', 'dificultad', 'observacion', 'decision', 'reunion', 'reporte']
                .filter((t) => t === 'todos' || t === filtroTipo || (conteos[t] ?? 0) > 0)
                .map((t) => (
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
        )) : seccion === 'lecciones' ? (
          <FiltroProyecto proyectos={data.proyectos} value={filtroProyecto} onChange={setFiltroProyecto} />
        ) : (
          // Mismos filtros que las demás pestañas: primero el proyecto.
          <>
            <FiltroProyecto proyectos={data.proyectos} value={filtroProyecto} onChange={setFiltroProyecto} />
            <FiltroEnfoque data={data} alcance={enfoque.alcance} onAlcance={enfoque.setAlcance} />
          </>
        )}
      />
      )}
      {seccion === 'registro' ? (
        <div className="page-frame-body es-workbench bitacora-body">
          <ViewGrid template="rows-band-main" className={`bitacora-grid${bitacoraVacia ? ' is-vacia' : ''}`}>
            {!bitacoraVacia && (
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
                  {/* Sin «N entradas en total»: ya lo dicen el pulso, los filtros y la región (18 dic). */}
                  <span className="micro-label">Entradas por tipo</span>
                  <PillApilada
                    size="prominent"
                    titulo="Entradas de bitácora por tipo"
                    partes={Object.keys(COLOR_TIPO).map((tipo) => ({ nombre: TIPO_LABEL[tipo], valor: conteos[tipo] ?? 0, color: COLOR_TIPO[tipo] }))}
                  />
                  <LeyendaDistribucion
                    label="Leyenda de entradas por tipo"
                    // Solo los tipos que tienen entradas: «Observación 0» no dice nada.
                    items={Object.keys(COLOR_TIPO).filter((tipo) => conteos[tipo] > 0).map((tipo) => ({
                      id: tipo, nombre: TIPO_LABEL[tipo], valor: conteos[tipo], color: COLOR_TIPO[tipo],
                    }))}
                  />
                </aside>
              </div>
            </section>
            )}
            <ViewRegion
              eyebrow="Bitácora del área"
              title="Entradas por fecha"
              meta={nEntradas > 0 ? `${nEntradas} ${nEntradas === 1 ? 'entrada' : 'entradas'}` : null}
              label="Entradas de la bitácora por fecha"
              className="bitacora-region"
              center={nEntradas === 0}
              bodyClassName="bitacora-diario"
            >
              {porDia.map((g) => (
                <section key={g.fecha} className="bitacora-dia" aria-label={etiquetaDia(g.fecha)}>
                  <h2 className="bitacora-dia-titulo">
                    <span className="micro-label">{etiquetaDia(g.fecha)}</span>
                    {/* Un «1» junto a un día con una sola entrada no informa
                        (18 dic): la cuenta sale desde dos. */}
                    {g.entradas.length > 1 && (
                    <span
                      className="bitacora-dia-n tnum"
                      aria-label={`${g.entradas.length} entradas`}
                    >
                      {g.entradas.length}
                    </span>
                    )}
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
                          recien={recientes.has(e.id)}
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
                              <IconButton label={`Revisar lo acordado: ${e.texto}`} tooltip="Revisar lo acordado" Icon={IconCronograma} onClick={() => setRevisando(e)} />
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
                    ? 'Ajusta el proyecto o el tipo, quita los filtros o usa "Escribir nota".'
                    : 'Usa "Escribir nota" para anotar la primera.'}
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
      ) : seccion === 'seguimiento' && (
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
      {seccion === 'registro' && pegando && (
        <PegarYAnotar
          data={data}
          mutate={mutate}
          proyectoInicial={filtroProyecto !== 'todos' ? filtroProyecto : ''}
          restoreFocusRef={pegarRef}
          onCerrar={() => setPegando(false)}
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
      {seccion === 'registro' && revisando && entradaEditable(revisando) && (
        <RevisarEntrada data={data} mutate={mutate} entrada={revisando} onCerrar={() => setRevisando(null)} />
      )}
      {seccion === 'registro' && eliminando && entradaEditable(eliminando) && (
        <ConfirmActionDialog
          title="Eliminar entrada"
          subtitle="Entrada manual"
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
