import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from './DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import {
  fmtCorto, hoyISO, OPORTUNIDAD_ESTADOS, OPORTUNIDAD_ESTADO_LABEL, uid,
} from '../lib/domain.js';
import * as mut from '../lib/mutators.js';
import { validarOportunidad as validarContratoOportunidad } from '../lib/opportunity-validation.js';
import { responsablesActivos } from '../lib/team-management.js';
import { Avatar, DetailPanel, MetadataList, ViewGrid, ViewRegion } from './ui.jsx';
import AppDialogHeader from './AppDialogHeader.jsx';
import SelectorFecha from './SelectorFecha.jsx';
import ConfirmActionDialog from './ConfirmActionDialog.jsx';
import { aplicarConDeshacer } from './avisoDeshacer.jsx';
import { IconAgregar, IconEditar, IconEliminar, IconOportunidades, IconProyecto } from '../lib/icons.js';
import AvisoFaltante, { motivoFaltante } from './AvisoFaltante.jsx';
import './oportunidades-cartera.css';

const TIPO_CLIENTE = {
  interno: 'Interno', externo_publico: 'Sector público',
  externo_privado: 'Sector privado', externo_otro: 'Otro externo',
};
const ENFOQUE = { cualitativo: 'Cualitativo', cuantitativo: 'Cuantitativo', mixto: 'Mixto' };
// El paso siguiente del flujo comercial; los cierres (ganada, no continuar,
// no ganada) no tienen siguiente.
const SIGUIENTE_ESTADO = { identificada: 'evaluacion', evaluacion: 'expediente', expediente: 'presentada', presentada: 'ganada' };
const MOTIVOS_NO_PRESENTADA = {
  plazo: 'Plazo insuficiente', experiencia_presupuestal: 'Experiencia / presupuesto',
  equipo_consultor: 'Equipo consultor', alcance: 'Alcance', otro: 'Otro',
};
const MOTIVOS_NO_GANADA = { presupuestal: 'Aspecto presupuestal', tecnico: 'Aspecto técnico', otro: 'Otro' };
const MONEDA = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 0 });

function validarOportunidad(oportunidad, { requiereFecha = true } = {}) {
  const errores = { ...validarContratoOportunidad(oportunidad).errores };
  if (requiereFecha && !oportunidad?.fechaIdentificada) errores.fechaIdentificada = 'Indica cuándo se identificó la oportunidad.';
  return errores;
}

function ErrorCampo({ id, children }) {
  if (!children) return null;
  return <small id={id} role="alert" style={{ color: 'var(--danger-fg)', fontSize: 'var(--text-micro)', fontWeight: 600, letterSpacing: 0, textTransform: 'none' }}>{children}</small>;
}

export default function OportunidadesCartera({ data, mutate, abrirProyecto, seleccionadaInicialId = null }) {
  const toast = useToast();
  const oportunidades = data.oportunidades ?? [];
  const responsablesDisponibles = responsablesActivos(data);
  const [seleccionadaId, setSeleccionadaId] = useState(null);
  const [formNueva, setFormNueva] = useState(null);
  // Seleccionar muestra el expediente; editar abre un diálogo con un borrador.
  const [borradorEdicion, setBorradorEdicion] = useState(null);
  const edicionBase = useRef(null);
  const [oportunidadEliminar, setOportunidadEliminar] = useState(null);
  const [colDestino, setColDestino] = useState(null);
  const [mostrarTodasEtapas, setMostrarTodasEtapas] = useState(false);
  const tarjetasRef = useRef(new Map());
  const nuevaOportunidadRef = useRef(null);
  useEffect(() => setSeleccionadaId(seleccionadaInicialId), [seleccionadaInicialId]);
  const seleccionada = oportunidades.find((o) => o.id === seleccionadaId) ?? null;
  useEffect(() => setBorradorEdicion(null), [seleccionadaId]);
  const erroresSeleccionada = borradorEdicion ? validarOportunidad(borradorEdicion) : {};
  const erroresGuardados = seleccionada ? validarOportunidad(seleccionada) : {};
  const erroresNueva = formNueva ? validarOportunidad(formNueva) : {};
  const edicionCambio = Boolean(seleccionada && borradorEdicion
    && JSON.stringify(borradorEdicion) !== JSON.stringify(seleccionada));
  const hoy = hoyISO();
  const stats = useMemo(() => {
    const activas = oportunidades.filter((o) => !['ganada', 'no_continuar', 'no_ganada'].includes(o.estado));
    const presentadas = oportunidades.filter((o) => ['presentada', 'ganada', 'no_ganada'].includes(o.estado));
    const ganadas = oportunidades.filter((o) => o.estado === 'ganada').length;
    const valor = activas.reduce((acc, o) => acc + Number(o.valorEstimado || 0), 0);
    const proxima = activas.filter((o) => o.fechaLimitePropuesta >= hoy).sort((a, b) => a.fechaLimitePropuesta.localeCompare(b.fechaLimitePropuesta))[0];
    return { activas: activas.length, presentadas: presentadas.length, ganadas, valor, proxima };
  }, [oportunidades, hoy]);
  const estadosConCasos = useMemo(
    () => new Set(oportunidades.map((o) => o.estado)),
    [oportunidades],
  );
  const estadosVisibles = mostrarTodasEtapas
    ? OPORTUNIDAD_ESTADOS
    : OPORTUNIDAD_ESTADOS.filter((estado) => estadosConCasos.has(estado));

  const cambiarEstado = (o, estado) => aplicarConDeshacer({
    toast,
    mutate,
    cambio: mut.updOportunidad(o.id, {
      estado,
      ...(estado === 'ganada' ? { resultado: 'ganada' } : {}),
      ...(estado === 'no_ganada' ? { resultado: 'no_ganada' } : {}),
      ...(['presentada', 'ganada', 'no_ganada'].includes(estado) ? { presentada: true } : {}),
    }),
    colecciones: ['oportunidades'],
    mensaje: `"${o.nombre || 'La oportunidad'}" pasó a ${(OPORTUNIDAD_ESTADO_LABEL[estado] ?? estado).toLocaleLowerCase('es')}`,
    uniqueID: 'estado-oportunidad',
  });

  const soltarEn = (estado, oportunidadId) => {
    const oportunidad = oportunidades.find((o) => o.id === oportunidadId);
    setColDestino(null);
    if (!oportunidad || oportunidad.estado === estado) return;
    cambiarEstado(oportunidad, estado);
    setSeleccionadaId(oportunidadId);
  };

  const faltantesNueva = formNueva ? [!formNueva.nombre.trim() && 'nombre', !formNueva.cliente.trim() && 'cliente', !formNueva.fechaIdentificada && 'fecha identificada'] : [];
  const crear = () => {
    if (!formNueva || Object.keys(validarOportunidad(formNueva)).length > 0) return;
    const id = uid('op');
    mutate(mut.addOportunidad({ ...formNueva, id, nombre: formNueva.nombre.trim(), cliente: formNueva.cliente.trim() }));
    setSeleccionadaId(id);
    setFormNueva(null);
  };

  const convertir = (o) => {
    if (!o.fechaEntregaEstimada || Object.keys(validarOportunidad(o)).length > 0) return;
    const proyectoId = uid('p');
    mutate(mut.convertirOportunidadEnProyecto(o.id, proyectoId));
    abrirProyecto(proyectoId);
  };
  const abrirNueva = () => setFormNueva({
    nombre: '', cliente: '', estado: 'identificada', fechaIdentificada: hoy,
    fechaLimitePropuesta: '', fechaEntregaEstimada: '', responsableId: '',
    tipoCliente: 'externo_publico', enfoque: 'cuantitativo', valorEstimado: '', notas: '',
  });
  const cerrarInspector = () => {
    const id = seleccionadaId;
    setSeleccionadaId(null);
    setBorradorEdicion(null);
    requestAnimationFrame(() => tarjetasRef.current.get(id)?.focus());
  };

  const abrirEdicion = () => {
    edicionBase.current = seleccionada;
    setBorradorEdicion(seleccionada ? { ...seleccionada } : null);
  };
  const cerrarEdicion = () => setBorradorEdicion(null);
  const guardarEdicion = () => {
    if (!seleccionada || !borradorEdicion || Object.keys(validarOportunidad(borradorEdicion)).length) return;
    const { id: _id, proyectoId: _proyectoId, ...campos } = borradorEdicion;
    const limpio = { ...campos, nombre: campos.nombre.trim(), cliente: campos.cliente.trim() };
    // Solo lo que cambió aquí: lo demás pudo cambiarlo otra persona mientras tanto.
    const patch = Object.fromEntries(Object.entries(limpio).filter(([campo, valor]) => valor !== edicionBase.current?.[campo]));
    mutate(mut.updOportunidad(seleccionada.id, patch));
    setBorradorEdicion(null);
  };

  return (
    <ViewGrid template="rows-band-main" className="oportunidades-page">
      <header className="view-toolbar oportunidades-toolbar">
        <div className="oportunidades-context"><IconOportunidades aria-hidden="true" /><span><small>Oportunidades comerciales</small><strong>{oportunidades.length ? `${oportunidades.length} ${oportunidades.length === 1 ? 'oportunidad registrada' : 'oportunidades registradas'}` : 'Sin oportunidades registradas'}</strong></span></div>
        {/* Sin oportunidades, las cinco cifras eran ceros y «Ninguna»: se muestran desde la primera. */}
        {oportunidades.length > 0 && <div className="oportunidades-kpis">
          <span><small>Activas</small><strong className="tnum">{stats.activas}</strong></span>
          <span><small>Presentadas</small><strong className="tnum">{stats.presentadas}</strong></span>
          <span><small>Ganadas</small><strong className="tnum">{stats.ganadas}</strong></span>
          <span><small>Valor abierto</small><strong className="tnum">{MONEDA.format(stats.valor)}</strong></span>
          <span><small>Próxima propuesta</small><strong className="tnum">{stats.proxima ? fmtCorto(stats.proxima.fechaLimitePropuesta) : 'Ninguna'}</strong></span>
        </div>}
        <button ref={nuevaOportunidadRef} className="btn-cta" onClick={abrirNueva}><IconAgregar aria-hidden="true" /> Nueva oportunidad</button>
      </header>

      {oportunidades.length > 0 && <ViewGrid template={seleccionada ? 'cols-main-aside-wide' : undefined} className="oportunidades-workbench">
        <ViewRegion
          eyebrow="Oportunidades comerciales"
          title="Flujo de oportunidades"
          meta={`${estadosVisibles.length} de ${OPORTUNIDAD_ESTADOS.length} etapas visibles`}
          actions={(
            <button
              type="button"
              className="oportunidades-vista-toggle"
              aria-pressed={mostrarTodasEtapas}
              onClick={() => setMostrarTodasEtapas((actual) => !actual)}
            >
              {mostrarTodasEtapas ? 'Ver solo etapas con casos' : 'Mostrar las 7 etapas'}
            </button>
          )}
          flush
          bodyClassName="oportunidades-flujo-scroll"
          label="Flujo de oportunidades"
        >
        <section className="oportunidades-flujo" aria-label="Etapas del flujo de oportunidades">
          {estadosVisibles.map((estado) => {
            const items = oportunidades.filter((o) => o.estado === estado);
            return (
              <div
                className={`oportunidad-col ${colDestino === estado ? 'es-destino' : ''}`}
                data-estado={estado}
                key={estado}
                onDragOver={(e) => { e.preventDefault(); setColDestino(estado); }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setColDestino(null); }}
                onDrop={(e) => { e.preventDefault(); soltarEn(estado, e.dataTransfer.getData('text/oportunidad-id')); }}
              >
                <header><span className="micro-label">{OPORTUNIDAD_ESTADO_LABEL[estado]}</span><b className="tnum">{items.length}</b></header>
                <div>
                  {items.map((o) => {
                    const responsable = data.responsables.find((r) => r.id === o.responsableId);
                    return <button
                      className={`oportunidad-card ${o.id === seleccionadaId ? 'is-active' : ''}`}
                      draggable
                      key={o.id}
                      data-destacable={`oportunidad:${o.id}`}
                      ref={(elemento) => {
                        if (elemento) tarjetasRef.current.set(o.id, elemento);
                        else tarjetasRef.current.delete(o.id);
                      }}
                      onClick={() => setSeleccionadaId(o.id)}
                      onDragStart={(e) => {
                        setMostrarTodasEtapas(true);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/oportunidad-id', o.id);
                      }}
                      onDragEnd={() => setColDestino(null)}
                    >
                      <span className="oportunidad-card-top"><strong>{o.nombre}</strong>{responsable && <Avatar resp={responsable} />}</span>
                      <span>{o.cliente || 'Cliente por definir'}</span>
                      <span className="oportunidad-card-tags"><i>{ENFOQUE[o.enfoque] ?? 'Sin enfoque'}</i><i>{TIPO_CLIENTE[o.tipoCliente] ?? 'Sin segmento'}</i></span>
                      <span className="oportunidad-card-foot"><b className="tnum">{o.valorEstimado ? MONEDA.format(Number(o.valorEstimado)) : 'Sin monto'}</b><em className="tnum">{o.fechaLimitePropuesta ? fmtCorto(o.fechaLimitePropuesta) : 'Sin fecha'}</em></span>
                    </button>;
                  })}
                  {items.length === 0 && <p>Suelta el próximo caso aquí</p>}
                </div>
              </div>
            );
          })}
        </section>
        </ViewRegion>

        {seleccionada && (
          <DetailPanel
            className="oportunidad-inspector"
            eyebrow="Oportunidad"
            title={seleccionada.nombre || 'Oportunidad sin nombre'}
            closeLabel="Cerrar detalle"
            onClose={cerrarInspector}
            footer={<>
              {seleccionada.proyectoId
                ? <span className="panel-hint">Vinculada a un proyecto: su historial comercial se conserva.</span>
                : <button className="btn-ghost oportunidad-eliminar" onClick={() => setOportunidadEliminar(seleccionada)}><IconEliminar aria-hidden="true" /> Eliminar</button>}
              <span className="oportunidad-edicion-acciones">
                <button className="btn-ghost" onClick={abrirEdicion}><IconEditar aria-hidden="true" /> Editar</button>
                {/* Avanzar al paso siguiente sin abrir la edición: antes solo
                    se podía con el select de Estado o arrastrando la tarjeta. */}
                {!seleccionada.proyectoId && SIGUIENTE_ESTADO[seleccionada.estado] && (
                  <button className="btn-ghost" onClick={() => cambiarEstado(seleccionada, SIGUIENTE_ESTADO[seleccionada.estado])}>
                    Pasar a {OPORTUNIDAD_ESTADO_LABEL[SIGUIENTE_ESTADO[seleccionada.estado]].toLocaleLowerCase('es')}
                  </button>
                )}
                {seleccionada.proyectoId ? <button className="btn-cta" onClick={() => abrirProyecto(seleccionada.proyectoId)}><IconProyecto aria-hidden="true" /> Abrir proyecto</button>
                  : seleccionada.estado === 'ganada' && <button className="btn-cta" disabled={!seleccionada.fechaEntregaEstimada || Object.keys(erroresGuardados).length > 0} title={seleccionada.fechaEntregaEstimada && Object.keys(erroresGuardados).length === 0 ? 'Crear ficha del proyecto' : 'Edita la oportunidad: define la entrega estimada y corrige los datos'} onClick={() => convertir(seleccionada)}><IconProyecto aria-hidden="true" /> Convertir en proyecto</button>}
              </span>
            </>}
          >
            {/* Por qué no se puede convertir todavía, a la vista y no solo en
                el tooltip del botón deshabilitado. */}
            {!seleccionada.proyectoId && seleccionada.estado === 'ganada' && !seleccionada.fechaEntregaEstimada && (
              <p className="oportunidad-aviso" role="note">Para convertirla en proyecto falta la entrega estimada: usa "Editar".</p>
            )}
            <MetadataList
              className="oportunidad-expediente"
              label="Datos de la oportunidad"
              items={[
                { label: 'Cliente', value: seleccionada.cliente || null },
                { label: 'Estado', value: OPORTUNIDAD_ESTADO_LABEL[seleccionada.estado] },
                { label: 'Responsable', value: data.responsables.find((r) => r.id === seleccionada.responsableId)?.nombre ?? 'Sin asignar' },
                { label: 'Identificada', value: seleccionada.fechaIdentificada ? fmtCorto(seleccionada.fechaIdentificada) : null, numeric: true },
                { label: 'Límite de propuesta', value: seleccionada.fechaLimitePropuesta ? fmtCorto(seleccionada.fechaLimitePropuesta) : null, numeric: true },
                { label: 'Presentación', value: seleccionada.fechaPresentacion ? fmtCorto(seleccionada.fechaPresentacion) : null, numeric: true },
                { label: 'Entrega estimada', value: seleccionada.fechaEntregaEstimada ? fmtCorto(seleccionada.fechaEntregaEstimada) : null, numeric: true },
                { label: 'Segmento', value: TIPO_CLIENTE[seleccionada.tipoCliente] ?? null },
                { label: 'Enfoque', value: ENFOQUE[seleccionada.enfoque] ?? null },
                { label: 'Valor estimado', value: seleccionada.valorEstimado ? MONEDA.format(Number(seleccionada.valorEstimado)) : null, numeric: true },
                ...(seleccionada.estado === 'no_continuar' ? [{ label: 'Motivo de no presentación', value: MOTIVOS_NO_PRESENTADA[seleccionada.motivoNoPresentada] ?? null }] : []),
                ...(seleccionada.estado === 'no_ganada' ? [{ label: 'Motivo del resultado', value: MOTIVOS_NO_GANADA[seleccionada.motivoResultado] ?? null }] : []),
              ]}
            />
            <section className="oportunidad-notas" aria-label="Notas y riesgos">
              <span className="micro-label">Notas y riesgos</span>
              <p>{seleccionada.notas?.trim() || 'Sin notas registradas.'}</p>
            </section>
          </DetailPanel>
        )}
      </ViewGrid>}

      {oportunidades.length === 0 && (
        <section className="panel oportunidades-empty">
          <article className="oportunidades-empty-copy">
            <div className="oportunidades-empty-intro"><IconOportunidades aria-hidden="true" /><span><span className="micro-label">Pasos</span><h2>De solicitud a proyecto</h2><p>Registra la evaluación, el responsable, las fechas y el resultado de cada oportunidad.</p></span></div>
            <ol className="oportunidades-empty-steps">
              <li><span>01</span><div><strong>Calificar</strong><p>Alcance, segmento, enfoque y valor estimado.</p></div></li>
              <li><span>02</span><div><strong>Decidir</strong><p>Viabilidad, equipo disponible, riesgos y plazo.</p></div></li>
              <li><span>03</span><div><strong>Convertir</strong><p>Una oportunidad ganada se convierte en proyecto.</p></div></li>
            </ol>
            <p className="oportunidades-empty-note"><strong>Empieza con "Nueva oportunidad".</strong><span>Registra la solicitud para evaluarla. El proyecto se crea solo si la oportunidad se gana.</span></p>
          </article>
          <figure className="oportunidades-radar" role="img" aria-label="Pasos de una oportunidad: solicitud, viabilidad, propuesta y proyecto">
            <i className="oportunidades-radar-ring radar-ring-outer" aria-hidden="true" />
            <i className="oportunidades-radar-ring radar-ring-middle" aria-hidden="true" />
            <i className="oportunidades-radar-ring radar-ring-inner" aria-hidden="true" />
            <span className="oportunidades-radar-axis" aria-hidden="true" />
            <span className="oportunidades-radar-node radar-node-solicitud" aria-hidden="true">Solicitud</span>
            <span className="oportunidades-radar-node radar-node-viabilidad" aria-hidden="true">Viabilidad</span>
            <span className="oportunidades-radar-node radar-node-propuesta" aria-hidden="true">Propuesta</span>
            <span className="oportunidades-radar-node radar-node-proyecto" aria-hidden="true">Proyecto</span>
            <span className="oportunidades-radar-center" aria-hidden="true"><IconOportunidades /><small>ArtTracker</small><strong>Comercial</strong></span>
            <figcaption>Cada oportunidad se sigue desde la solicitud hasta el proyecto.</figcaption>
          </figure>
        </section>
      )}

      {seleccionada && borradorEdicion && (
        <Dialog isOpen onOpenChange={(open) => !open && cerrarEdicion()} purpose="form" width="var(--dialog-width-opportunity)">
          <AppDialogHeader title="Editar oportunidad" subtitle={seleccionada.nombre || 'Oportunidad sin nombre'} onClose={cerrarEdicion} />
          <div className="astryx-dialog-cuerpo oportunidad-inspector-grid">
            <label className="ancho">Nombre<input autoFocus aria-invalid={!!erroresSeleccionada.nombre} aria-describedby={erroresSeleccionada.nombre ? 'op-error-nombre' : undefined} value={borradorEdicion.nombre} onChange={(e) => setBorradorEdicion({ ...borradorEdicion, nombre: e.target.value })} /><ErrorCampo id="op-error-nombre">{erroresSeleccionada.nombre}</ErrorCampo></label>
            <label className="ancho">Cliente<input aria-invalid={!!erroresSeleccionada.cliente} aria-describedby={erroresSeleccionada.cliente ? 'op-error-cliente' : undefined} value={borradorEdicion.cliente} onChange={(e) => setBorradorEdicion({ ...borradorEdicion, cliente: e.target.value })} /><ErrorCampo id="op-error-cliente">{erroresSeleccionada.cliente}</ErrorCampo></label>
            <label>Estado<select value={borradorEdicion.estado} onChange={(e) => setBorradorEdicion({ ...borradorEdicion, estado: e.target.value })}>{OPORTUNIDAD_ESTADOS.map((v) => <option key={v} value={v}>{OPORTUNIDAD_ESTADO_LABEL[v]}</option>)}</select></label>
            <label>Responsable<select value={borradorEdicion.responsableId ?? ''} onChange={(e) => setBorradorEdicion({ ...borradorEdicion, responsableId: e.target.value || null })}><option value="">Sin asignar</option>{data.responsables.filter((r) => r.estado !== 'retirado' || r.id === borradorEdicion.responsableId).map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select></label>
            <label>Identificada<SelectorFecha etiqueta="Identificada" permiteVaciar invalido={!!erroresSeleccionada.fechaIdentificada} describedBy={erroresSeleccionada.fechaIdentificada ? 'op-error-identificada' : undefined} valor={borradorEdicion.fechaIdentificada || null} onCambio={(v) => setBorradorEdicion({ ...borradorEdicion, fechaIdentificada: v ?? '' })} /><ErrorCampo id="op-error-identificada">{erroresSeleccionada.fechaIdentificada}</ErrorCampo></label>
            <label>Límite de propuesta<SelectorFecha etiqueta="Límite de propuesta" permiteVaciar invalido={!!erroresSeleccionada.fechaLimitePropuesta} describedBy={erroresSeleccionada.fechaLimitePropuesta ? 'op-limite-ayuda op-error-limite' : 'op-limite-ayuda'} valor={borradorEdicion.fechaLimitePropuesta || null} onCambio={(v) => setBorradorEdicion({ ...borradorEdicion, fechaLimitePropuesta: v ?? '' })} /><small id="op-limite-ayuda" className="oportunidad-ayuda">Último día para enviar la propuesta. Genera una alerta.</small><ErrorCampo id="op-error-limite">{erroresSeleccionada.fechaLimitePropuesta}</ErrorCampo></label>
            <label>Presentación<SelectorFecha etiqueta="Presentación" permiteVaciar invalido={!!erroresSeleccionada.fechaPresentacion} describedBy={erroresSeleccionada.fechaPresentacion ? 'op-error-presentacion' : undefined} valor={borradorEdicion.fechaPresentacion || null} onCambio={(v) => setBorradorEdicion({ ...borradorEdicion, fechaPresentacion: v ?? '' })} /><ErrorCampo id="op-error-presentacion">{erroresSeleccionada.fechaPresentacion}</ErrorCampo></label>
            <label>Entrega estimada<SelectorFecha etiqueta="Entrega estimada" permiteVaciar invalido={!!erroresSeleccionada.fechaEntregaEstimada} describedBy={erroresSeleccionada.fechaEntregaEstimada ? 'op-error-entrega' : undefined} valor={borradorEdicion.fechaEntregaEstimada || null} onCambio={(v) => setBorradorEdicion({ ...borradorEdicion, fechaEntregaEstimada: v ?? '' })} /><ErrorCampo id="op-error-entrega">{erroresSeleccionada.fechaEntregaEstimada}</ErrorCampo></label>
            <label>Segmento<select value={borradorEdicion.tipoCliente ?? ''} onChange={(e) => setBorradorEdicion({ ...borradorEdicion, tipoCliente: e.target.value })}>{Object.entries(TIPO_CLIENTE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label>Enfoque<select value={borradorEdicion.enfoque ?? ''} onChange={(e) => setBorradorEdicion({ ...borradorEdicion, enfoque: e.target.value })}>{Object.entries(ENFOQUE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label className="ancho">Valor estimado<input type="number" min="0" aria-invalid={!!erroresSeleccionada.valorEstimado} aria-describedby={erroresSeleccionada.valorEstimado ? 'op-error-valor' : undefined} value={borradorEdicion.valorEstimado ?? ''} onChange={(e) => setBorradorEdicion({ ...borradorEdicion, valorEstimado: e.target.value })} /><ErrorCampo id="op-error-valor">{erroresSeleccionada.valorEstimado}</ErrorCampo></label>
            {borradorEdicion.estado === 'no_continuar' && <label className="ancho">Motivo de no presentación<select value={borradorEdicion.motivoNoPresentada ?? ''} onChange={(e) => setBorradorEdicion({ ...borradorEdicion, motivoNoPresentada: e.target.value })}><option value="">Selecciona un motivo</option>{Object.entries(MOTIVOS_NO_PRESENTADA).map(([v, l]) => <option value={v} key={v}>{l}</option>)}</select></label>}
            {borradorEdicion.estado === 'no_ganada' && <label className="ancho">Motivo del resultado<select value={borradorEdicion.motivoResultado ?? ''} onChange={(e) => setBorradorEdicion({ ...borradorEdicion, motivoResultado: e.target.value })}><option value="">Selecciona un motivo</option>{Object.entries(MOTIVOS_NO_GANADA).map(([v, l]) => <option value={v} key={v}>{l}</option>)}</select></label>}
            <label className="ancho">Notas y riesgos<textarea value={borradorEdicion.notas ?? ''} onChange={(e) => setBorradorEdicion({ ...borradorEdicion, notas: e.target.value })} placeholder="Viabilidad técnica, económica, penalidades, consultas y acuerdos" /></label>
            <div className="dialog-actions ancho"><Button label="Cancelar" variant="ghost" onClick={cerrarEdicion} /><Button label="Guardar cambios" variant="primary" isDisabled={!edicionCambio || Object.keys(erroresSeleccionada).length > 0} onClick={guardarEdicion} /></div>
          </div>
        </Dialog>
      )}
      {formNueva && (
        <Dialog isOpen onOpenChange={(open) => !open && setFormNueva(null)} purpose="form" width="var(--dialog-width-opportunity)">
          <AppDialogHeader title="Nueva oportunidad" subtitle="Registro inicial para evaluación técnica, económica y estratégica" onClose={() => setFormNueva(null)} />
          <div className="astryx-dialog-cuerpo oportunidad-form-nueva">
            <label className="ancho">Oportunidad<input autoFocus value={formNueva.nombre} onChange={(e) => setFormNueva({ ...formNueva, nombre: e.target.value })} placeholder="Nombre breve del requerimiento" /></label>
            <label className="ancho">Cliente<input value={formNueva.cliente} onChange={(e) => setFormNueva({ ...formNueva, cliente: e.target.value })} placeholder="Organización solicitante" /></label>
            <label>Fecha identificada<SelectorFecha etiqueta="Fecha identificada" valor={formNueva.fechaIdentificada || null} onCambio={(v) => setFormNueva({ ...formNueva, fechaIdentificada: v ?? '' })} /></label>
            <label>Límite de propuesta<SelectorFecha etiqueta="Límite de propuesta" permiteVaciar describedBy="oportunidad-limite-ayuda" valor={formNueva.fechaLimitePropuesta || null} onCambio={(v) => setFormNueva({ ...formNueva, fechaLimitePropuesta: v ?? '' })} /><small id="oportunidad-limite-ayuda" className="oportunidad-ayuda">Último día para enviar la propuesta. Genera una alerta.</small></label>
            <label>Segmento<select value={formNueva.tipoCliente} onChange={(e) => setFormNueva({ ...formNueva, tipoCliente: e.target.value })}>{Object.entries(TIPO_CLIENTE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label>Enfoque<select value={formNueva.enfoque} onChange={(e) => setFormNueva({ ...formNueva, enfoque: e.target.value })}>{Object.entries(ENFOQUE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label className="ancho">Responsable<select value={formNueva.responsableId} onChange={(e) => setFormNueva({ ...formNueva, responsableId: e.target.value })}><option value="">Sin asignar</option>{responsablesDisponibles.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select></label>
            <div className="dialog-actions ancho">
              <AvisoFaltante id="faltante-oportunidad" accion="registrarla" faltantes={faltantesNueva} />
              <Button label="Cancelar" variant="ghost" onClick={() => setFormNueva(null)} />
              <Button label="Registrar oportunidad" variant="primary" isDisabled={faltantesNueva.some(Boolean)} {...motivoFaltante('faltante-oportunidad', faltantesNueva)} onClick={crear} />
            </div>
          </div>
        </Dialog>
      )}
      {oportunidadEliminar && !oportunidadEliminar.proyectoId && (
        <ConfirmActionDialog
          title="Eliminar oportunidad"
          subtitle="Oportunidades comerciales"
          tone="destructive"
          confirmLabel="Eliminar oportunidad"
          details={[
            { label: 'Oportunidad', value: oportunidadEliminar.nombre },
            { label: 'Cliente', value: oportunidadEliminar.cliente },
          ]}
          note="Se borra su historial comercial y no se puede deshacer."
          restoreFocusRef={nuevaOportunidadRef}
          onClose={() => setOportunidadEliminar(null)}
          onConfirm={() => {
            if (oportunidadEliminar.proyectoId) return;
            mutate(mut.delOportunidad(oportunidadEliminar.id));
            setSeleccionadaId(null);
            setOportunidadEliminar(null);
          }}
        >
          Confirma que esta oportunidad ya no debe quedar registrada.
        </ConfirmActionDialog>
      )}
    </ViewGrid>
  );
}
