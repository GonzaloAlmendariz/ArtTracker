// Lecciones aprendidas (pedido del dueño): la Bitácora sigue libre; aquí se
// destila lo que un proyecto deja para los siguientes, ubicado en una etapa del
// proceso. Leer es la tarjeta; editar pide el lápiz.
import { useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import AvisoFaltante, { motivoFaltante } from '../../components/AvisoFaltante.jsx';
import { marcaElegida, opcionProyecto, renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';
import { EmptyState, IconButton, ViewRegion, ViewSwitch, estiloAsignable } from '../../components/ui.jsx';
import { ETAPA_ESTUDIO_LABEL, ETAPAS_ESTUDIO, fmtCorto, hoyISO } from '../../lib/domain.js';
import { autorDeRegistro } from '../../lib/enfoque.js';
import {
  addLeccion, APRENDIZAJE_LABEL, delLeccion, leccionesPorEtapa, TIPO_LECCION_LABEL, updLeccion,
} from '../../lib/lecciones.js';
import { IconEditar, IconEliminar, IconHecha, IconLibro, IconRehacer } from '../../lib/icons.js';
import './lecciones.css';

const ICONO_TIPO = { repetir: IconHecha, mejorar: IconRehacer };

function FormularioLeccion({ data, mutate, leccion = null, proyectoInicial, onCerrar }) {
  const toast = useToast();
  const proyectos = data.proyectos;
  const proyectoBase = leccion?.proyectoId ?? proyectoInicial ?? proyectos[0]?.id ?? '';
  const [form, setForm] = useState({
    proyectoId: proyectoBase,
    etapa: leccion?.etapa ?? proyectos.find((p) => p.id === proyectoBase)?.etapaEstudio ?? 'inicio',
    tipo: leccion?.tipo ?? 'mejorar',
    titulo: leccion?.titulo ?? '',
    quepaso: leccion?.quepaso ?? '',
    aprendizaje: leccion?.aprendizaje ?? '',
    fecha: leccion?.fecha ?? hoyISO(),
  });
  const cambiar = (patch) => setForm((actual) => ({ ...actual, ...patch }));
  const opcionesProyecto = proyectos.map(opcionProyecto);
  const opcionesEtapa = ETAPAS_ESTUDIO.map((etapa, i) => ({ value: etapa, label: `${i + 1}. ${ETAPA_ESTUDIO_LABEL[etapa]}` }));
  const faltantes = [!form.titulo.trim() && 'el título', !form.proyectoId && 'el proyecto'];
  const guardar = () => {
    const campos = { ...form, autorId: leccion?.autorId ?? autorDeRegistro(data) };
    mutate(leccion ? updLeccion(leccion.id, campos) : addLeccion(campos));
    toast({ body: leccion ? 'Lección actualizada' : 'Lección registrada', uniqueID: 'leccion' });
    onCerrar();
  };
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="form"
      width="var(--dialog-width-import)" maxHeight="calc(100vh - var(--space-8))">
      <AppDialogHeader
        title={leccion ? 'Editar lección' : 'Registrar lección aprendida'}
        subtitle="Lecciones por etapa para los próximos proyectos"
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo leccion-form">
        <ViewSwitch
          className="leccion-form-tipo"
          label="La lección es sobre algo que"
          value={form.tipo}
          onChange={(tipo) => cambiar({ tipo })}
          options={[{ id: 'repetir', label: 'Funcionó bien' }, { id: 'mejorar', label: 'Hay que mejorar' }]}
        />
        <TextInput label="Título" value={form.titulo} hasAutoFocus maxLength={140}
          placeholder={form.tipo === 'repetir' ? 'Por ejemplo: piloto en dos distritos antes del despliegue' : 'Por ejemplo: la base del cliente llegó tarde'}
          onChange={(titulo) => cambiar({ titulo })} />
        <div className="form-inline is-arriba leccion-form-ubicacion">
          <div className="leccion-form-proyecto">
            <Selector label="Proyecto" options={opcionesProyecto} renderOption={renderOpcionTarjeta}
              startIcon={marcaElegida(opcionesProyecto, form.proyectoId)}
              value={form.proyectoId} onChange={(proyectoId) => cambiar({ proyectoId })} />
          </div>
          <div className="leccion-form-etapa">
            <Selector label="Etapa del proceso" options={opcionesEtapa} value={form.etapa}
              onChange={(etapa) => cambiar({ etapa })} />
          </div>
          <AppDateField label="Fecha" value={form.fecha} onChange={(fecha) => cambiar({ fecha: fecha ?? hoyISO() })} />
        </div>
        <TextArea label="Qué pasó" rows={3} maxLength={2000} value={form.quepaso}
          placeholder="El hecho, en una o dos frases"
          onChange={(quepaso) => cambiar({ quepaso })} />
        <TextArea label={APRENDIZAJE_LABEL[form.tipo]} rows={3} maxLength={2000} value={form.aprendizaje}
          placeholder={form.tipo === 'repetir' ? 'Qué conviene hacer igual en el próximo proyecto' : 'Qué cambiaremos la próxima vez'}
          onChange={(aprendizaje) => cambiar({ aprendizaje })} />
        <div className="dialog-actions">
          <AvisoFaltante id="faltante-leccion" accion={leccion ? 'guardar' : 'registrarla'} faltantes={faltantes} />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label={leccion ? 'Guardar cambios' : 'Registrar lección'} variant="primary"
            {...motivoFaltante('faltante-leccion', faltantes)}
            isDisabled={faltantes.some(Boolean)} onClick={guardar} />
        </div>
      </div>
    </Dialog>
  );
}

function TarjetaLeccion({ leccion, proyecto, autor, onEditar, onEliminar, onAbrirProyecto }) {
  const Icono = ICONO_TIPO[leccion.tipo];
  return (
    <article className="leccion-card" data-tipo={leccion.tipo} aria-label={leccion.titulo}>
      <header className="leccion-card-cabeza">
        <span className="leccion-tipo"><Icono aria-hidden="true" />{TIPO_LECCION_LABEL[leccion.tipo]}</span>
        {proyecto && (
          <button type="button" className="leccion-proyecto" style={estiloAsignable(proyecto.color)}
            title={`Abrir ${proyecto.nombre}`} onClick={() => onAbrirProyecto?.(proyecto.id)}>
            {proyecto.codigo}
          </button>
        )}
        <time className="leccion-fecha tnum" dateTime={leccion.fecha}>{fmtCorto(leccion.fecha)}</time>
      </header>
      <h3 className="leccion-titulo">{leccion.titulo}</h3>
      {(leccion.quepaso || leccion.aprendizaje) && (
        <dl className="leccion-cuerpo">
          {leccion.quepaso && <div><dt>Qué pasó</dt><dd>{leccion.quepaso}</dd></div>}
          {leccion.aprendizaje && <div className="leccion-aprendizaje"><dt>{APRENDIZAJE_LABEL[leccion.tipo]}</dt><dd>{leccion.aprendizaje}</dd></div>}
        </dl>
      )}
      <footer className="leccion-card-pie">
        <span className="leccion-autor">{autor ? `Registró ${autor.nombre}` : 'Sin autor registrado'}</span>
        <span className="leccion-acciones">
          <IconButton label={`Editar lección: ${leccion.titulo}`} tooltip="Editar lección" Icon={IconEditar} onClick={onEditar} />
          <IconButton danger label={`Eliminar lección: ${leccion.titulo}`} tooltip="Eliminar lección" Icon={IconEliminar} onClick={onEliminar} />
        </span>
      </footer>
    </article>
  );
}

export default function LeccionesAprendidas({
  data, mutate, abrirProyecto, filtroProyecto = 'todos', registrando, onCerrarRegistro,
}) {
  const [etapa, setEtapa] = useState('todas');
  const [tipo, setTipo] = useState('todos');
  const [editando, setEditando] = useState(null);
  const [eliminando, setEliminando] = useState(null);
  const cuerpoRef = useRef(null);
  const lectura = useMemo(
    () => leccionesPorEtapa(data.lecciones, { etapa, tipo, proyectoId: filtroProyecto }),
    [data.lecciones, etapa, tipo, filtroProyecto],
  );
  const proyecto = (id) => data.proyectos.find((p) => p.id === id);
  const persona = (id) => data.responsables.find((r) => r.id === id);
  const hayFiltros = etapa !== 'todas' || tipo !== 'todos' || filtroProyecto !== 'todos';

  const totalLecciones = (data.lecciones ?? []).length;
  const meta = lectura.total === 0 ? null
    : lectura.total !== totalLecciones ? `${lectura.total} de ${totalLecciones}`
      : `${totalLecciones} ${totalLecciones === 1 ? 'lección' : 'lecciones'}`;
  // Mismo marco que las otras pestañas de la Bitácora (Gonzalo, 18 dic): una
  // región con cabecera y su cuenta a la derecha; el proceso por etapas va
  // dentro, y sin ninguna lección solo queda el vacío centrado.
  return (
    <div className="lecciones" ref={cuerpoRef}>
      <ViewRegion
        eyebrow="Por etapa del estudio"
        title="Lecciones aprendidas"
        meta={meta}
        actions={totalLecciones > 0 ? (
          <ViewSwitch
            label="Tipo de lección"
            value={tipo}
            onChange={setTipo}
            options={[{ id: 'todos', label: 'Todas' }, { id: 'repetir', label: 'Funcionó bien' }, { id: 'mejorar', label: 'Por mejorar' }]}
          />
        ) : null}
        className="lecciones-region"
        bodyClassName="lecciones-region-cuerpo"
        center={totalLecciones === 0}
      >
      {/* El proceso de punta a punta: cada etapa con cuántas lecciones tiene;
          elegir una deja solo esa, volver a elegirla muestra todas. */}
      {totalLecciones > 0 && (
      <nav className="lecciones-proceso" aria-label="Etapas del proceso">
        <ol>
          {ETAPAS_ESTUDIO.map((clave, i) => {
            const n = lectura.conteos[clave] ?? 0;
            return (
              <li key={clave}>
                <button type="button" aria-pressed={etapa === clave} data-vacia={n === 0 || undefined}
                  onClick={() => setEtapa(etapa === clave ? 'todas' : clave)}>
                  <span className="lecciones-proceso-num tnum">{i + 1}</span>
                  <span className="lecciones-proceso-nombre">{ETAPA_ESTUDIO_LABEL[clave]}</span>
                  {/* La etapa sin lecciones queda en el proceso, sin un «0» al lado. */}
                  {n > 0 ? <b className="tnum" aria-label={`${n} ${n === 1 ? 'lección' : 'lecciones'}`}>{n}</b> : <span className="sr-only">, sin lecciones</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      )}
      {lectura.total === 0 || lectura.grupos.length === 0 ? (
        <EmptyState
          Icon={IconLibro}
          title={hayFiltros ? 'Sin lecciones con estos filtros' : 'Todavía no hay lecciones aprendidas'}
          description={hayFiltros
            ? 'Elige otra etapa o tipo, o registra una lección nueva.'
            : 'Cuando algo funcione bien o haya que hacerlo distinto, regístralo en la etapa donde ocurrió.'}
          actions={etapa !== 'todas' || tipo !== 'todos'
            ? <button type="button" className="btn-ghost" onClick={() => { setEtapa('todas'); setTipo('todos'); }}>Ver todas las etapas</button>
            : null}
        />
      ) : (
        <div className="lecciones-grupos">
          {lectura.grupos.map((grupo) => (
            <section key={grupo.etapa} className="lecciones-grupo" aria-labelledby={`leccion-etapa-${grupo.etapa}`}>
              <h2 id={`leccion-etapa-${grupo.etapa}`} className="lecciones-grupo-titulo">
                <span className="lecciones-grupo-num tnum">{grupo.numero}</span>
                {grupo.nombre}
                {/* «1 lección» sobre una sola tarjeta no informa (18 dic). */}
                {grupo.lecciones.length > 1 && <span className="lecciones-grupo-n tnum">{grupo.lecciones.length} lecciones</span>}
              </h2>
              <div className="lecciones-tarjetas">
                {grupo.lecciones.map((leccion) => (
                  <TarjetaLeccion key={leccion.id} leccion={leccion} proyecto={proyecto(leccion.proyectoId)}
                    autor={persona(leccion.autorId)} onAbrirProyecto={abrirProyecto}
                    onEditar={() => setEditando(leccion)} onEliminar={() => setEliminando(leccion)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      </ViewRegion>

      {registrando && (
        <FormularioLeccion data={data} mutate={mutate}
          proyectoInicial={filtroProyecto !== 'todos' ? filtroProyecto : undefined} onCerrar={onCerrarRegistro} />
      )}
      {editando && (
        <FormularioLeccion data={data} mutate={mutate} leccion={editando} onCerrar={() => setEditando(null)} />
      )}
      {eliminando && (
        <ConfirmActionDialog
          title="Eliminar lección"
          subtitle={`Lecciones aprendidas, etapa ${ETAPA_ESTUDIO_LABEL[eliminando.etapa]}`}
          tone="destructive"
          confirmLabel="Eliminar lección"
          details={[
            { label: 'Lección', value: eliminando.titulo },
            { label: 'Proyecto', value: proyecto(eliminando.proyectoId)?.nombre ?? 'Sin proyecto' },
          ]}
          note="La lección se quitará de la lista. Esta acción no se puede deshacer."
          onClose={() => setEliminando(null)}
          onConfirm={() => { mutate(delLeccion(eliminando.id)); setEliminando(null); }}
        >
          Confirma que quieres eliminar esta lección.
        </ConfirmActionDialog>
      )}
    </div>
  );
}
