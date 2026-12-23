// Lecciones aprendidas (pedido del dueño): lo que un proyecto deja para los
// siguientes, por la etapa del estudio en que pasó. Se leen con la misma forma
// que las notas; editar pide el lápiz.
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import IconoProyecto from '../../components/IconoProyecto.jsx';
import MenuMas from '../../components/MenuMas.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { Avatar, EmptyState, IconButton, ViewSwitch, ViewToolbar } from '../../components/ui.jsx';
import { ETAPA_ESTUDIO_LABEL, ETAPAS_ESTUDIO, fmtCorto, hoyISO } from '../../lib/domain.js';
import { autorDeRegistro } from '../../lib/enfoque.js';
import {
  addLeccion, APRENDIZAJE_LABEL, delLeccion, leccionesPorEtapa, LIMITE_TEXTO, LIMITE_TITULO, TIPO_LECCION_LABEL, TIPOS_LECCION, updLeccion,
} from '../../lib/lecciones.js';
import { IconEditar, IconEliminar, IconHecha, IconLibro, IconProyectos, IconRehacer } from '../../lib/icons.js';
import { marcaRecien, useRecienAgregados } from '../../lib/use-recien-agregados.js';
import ProyectosEnBarra, { conColor } from './ProyectosEnBarra.jsx';
import Buscar from './notas/Buscar.jsx';
import './notas/notas.css';
import './lecciones.css';

const ICONO_TIPO = { repetir: IconHecha, mejorar: IconRehacer };

// Hasta aquí se leen de un vistazo y buscar sobra.
const CABEN_SIN_BUSCAR = 6;
// La cuenta de letras sale recién cuando falta poco; si se pasa, basta el aviso.
const tope = (texto) => (texto.length > LIMITE_TEXTO * 0.8 ? LIMITE_TEXTO : undefined);
// Lo que no cabe se dice y no se guarda: al guardar se cortaría sin avisar.
const sobran = (texto, limite) => {
  const n = texto.trim().length - limite;
  return n > 0 ? { type: 'error', message: n === 1 ? 'Sobra 1 letra' : `Sobran ${n} letras` } : undefined;
};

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
  const opcionesEtapa = ETAPAS_ESTUDIO.map((etapa) => ({ value: etapa, label: ETAPA_ESTUDIO_LABEL[etapa] }));
  const faltantes = [!form.titulo.trim() && 'el título', !form.proyectoId && 'el proyecto'];
  const deMas = { titulo: sobran(form.titulo, LIMITE_TITULO), quepaso: sobran(form.quepaso, LIMITE_TEXTO), aprendizaje: sobran(form.aprendizaje, LIMITE_TEXTO) };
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
        title={leccion ? 'Editar lección' : 'Registrar lección'}
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo leccion-form">
        <ViewSwitch
          className="leccion-form-tipo"
          label="La lección es sobre algo que"
          value={form.tipo}
          onChange={(tipo) => cambiar({ tipo })}
          options={TIPOS_LECCION.map((id) => ({ id, label: TIPO_LECCION_LABEL[id] }))}
        />
        <TextInput label="Título" value={form.titulo} hasAutoFocus status={deMas.titulo}
          placeholder={form.tipo === 'repetir' ? 'Piloto en dos distritos' : 'La base del cliente llegó tarde'}
          onChange={(titulo) => cambiar({ titulo })} />
        <div className="form-inline is-arriba leccion-form-ubicacion">
          <div className="leccion-form-proyecto">
            <Selector label="Proyecto" options={opcionesProyecto} renderOption={renderOpcionTarjeta}
              startIcon={marcaElegida(opcionesProyecto, form.proyectoId)}
              value={form.proyectoId} onChange={(proyectoId) => cambiar({ proyectoId })} />
          </div>
          <div className="leccion-form-etapa">
            <Selector label="Etapa del estudio" options={opcionesEtapa} value={form.etapa}
              onChange={(etapa) => cambiar({ etapa })} />
          </div>
          <AppDateField label="Fecha" value={form.fecha} onChange={(fecha) => cambiar({ fecha: fecha ?? hoyISO() })} />
        </div>
        <TextArea label="Qué pasó" rows={3} maxLength={deMas.quepaso ? undefined : tope(form.quepaso)} status={deMas.quepaso} value={form.quepaso}
          placeholder="El hecho, en una o dos frases"
          onChange={(quepaso) => cambiar({ quepaso })} />
        <TextArea label={APRENDIZAJE_LABEL[form.tipo]} rows={3} maxLength={deMas.aprendizaje ? undefined : tope(form.aprendizaje)} status={deMas.aprendizaje} value={form.aprendizaje}
          placeholder={form.tipo === 'repetir' ? 'Qué conviene hacer igual en el próximo proyecto' : 'Qué cambiaremos la próxima vez'}
          onChange={(aprendizaje) => cambiar({ aprendizaje })} />
        <div className="dialog-actions">
          <AvisoFaltante id="faltante-leccion" accion={leccion ? 'guardar' : 'registrarla'} faltantes={faltantes} />
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button label={leccion ? 'Guardar cambios' : 'Registrar lección'} variant="primary"
            {...motivoFaltante('faltante-leccion', faltantes)}
            isDisabled={faltantes.some(Boolean) || Object.values(deMas).some(Boolean)} onClick={guardar} />
        </div>
      </div>
    </Dialog>
  );
}

// La misma forma que una nota: de qué proyecto es arriba y, debajo, lo escrito.
// Con ancho, lo que pasó y lo que se aprendió van uno al lado del otro.
function Leccion({ leccion, proyecto, autor, acciones, recientes }) {
  const Icono = ICONO_TIPO[leccion.tipo];
  const textos = [
    leccion.quepaso && ['Qué pasó', leccion.quepaso],
    leccion.aprendizaje && [APRENDIZAJE_LABEL[leccion.tipo], leccion.aprendizaje],
  ].filter(Boolean);
  return (
    <article className="nt-nota lec" data-tipo={leccion.tipo} style={conColor(proyecto)} {...marcaRecien(recientes, leccion.id)}>
      <header>
        {proyecto && <IconoProyecto proyecto={proyecto} size="compacto" />}
        <span className="lec-proyecto">{proyecto?.nombre ?? 'Proyecto no disponible'}</span>
        <span className="lec-marca">
          <span className="lec-tipo"><Icono aria-hidden="true" />{TIPO_LECCION_LABEL[leccion.tipo]}</span>
          <time dateTime={leccion.fecha}>{fmtCorto(leccion.fecha)}</time>
        </span>
        {autor && <Avatar resp={autor} title={autor.nombre} />}
        <IconButton label={`Editar la lección: ${leccion.titulo}`} tooltip="Editar" Icon={IconEditar} onClick={() => acciones.editar(leccion)} />
        <MenuMas label={`Más acciones de la lección: ${leccion.titulo}`} items={[
          ...(proyecto ? [{ label: 'Ver el proyecto', icon: <IconProyectos aria-hidden="true" />, onClick: () => acciones.abrirProyecto?.(proyecto.id) }, { type: 'divider' }] : []),
          { label: 'Eliminar', icon: <IconEliminar aria-hidden="true" />, onClick: () => acciones.eliminar(leccion) },
        ]} />
      </header>
      <h3>{leccion.titulo}</h3>
      {textos.length > 0 && <dl>{textos.map(([rotulo, texto]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{texto}</dd></div>)}</dl>}
    </article>
  );
}

const sinTildes = (texto) => String(texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');

export default function LeccionesAprendidas({ data, mutate, modos, proyectoId, abrirProyecto, registrando, onCerrarRegistro }) {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const cambiar = (clave, valor) => {
    const siguientes = new URLSearchParams(params);
    if (valor) siguientes.set(clave, valor); else siguientes.delete(clave);
    setParams(siguientes, { replace: true });
  };
  const [buscar, setBuscar] = useState('');
  const [editando, setEditando] = useState(null);
  const [eliminando, setEliminando] = useState(null);
  const lecciones = useMemo(() => data.lecciones ?? [], [data.lecciones]);
  const proyectos = useMemo(() => new Map(data.proyectos.map((p) => [p.id, p])), [data.proyectos]);
  const personas = useMemo(() => new Map(data.responsables.map((r) => [r.id, r])), [data.responsables]);
  const conLeccion = data.proyectos.filter((p) => p.id === proyectoId || lecciones.some((l) => l.proyectoId === p.id));
  const delProyecto = lecciones.filter((l) => !proyectoId || l.proyectoId === proyectoId);
  // Solo se ofrece filtrar por tipo si hay de los dos.
  const tipos = TIPOS_LECCION.filter((t) => delProyecto.some((l) => l.tipo === t));
  const tipo = tipos.length > 1 && tipos.includes(params.get('tipo')) ? params.get('tipo') : 'todos';
  const buscado = sinTildes(buscar).trim();
  const { grupos } = leccionesPorEtapa(
    buscado ? delProyecto.filter((l) => sinTildes([l.titulo, l.quepaso, l.aprendizaje].join(' ')).includes(buscado)) : delProyecto,
    { tipo },
  );
  const recientes = useRecienAgregados(lecciones.map((l) => l.id));
  const acciones = { abrirProyecto, editar: setEditando, eliminar: setEliminando };

  return (
    <>
      <ViewToolbar as="section" className="page-frame-toolbar bitacora-filtros" label="Vista y proyecto" modes={modos}
        filters={conLeccion.length > 1 && <ProyectosEnBarra proyectos={conLeccion} elegido={proyectoId} alElegir={(id) => cambiar('proyecto', id)} />} />
      <div className="page-frame-body es-workbench nt-cuerpo">
        {delProyecto.length === 0 ? (
          <EmptyState Icon={IconLibro} title={proyectoId ? 'Todavía no hay lecciones de este proyecto' : 'Todavía no hay lecciones aprendidas'}
            description={'También se registran al escribir "Lección:" en una nota.'} />
        ) : (
          <div className="lecciones">
            <div className="nt-filtros">
              {tipos.length > 1 && (
                <div className="filter-chips" role="group" aria-label="Qué lecciones ver">
                  {['todos', ...tipos].map((t) => <button key={t} type="button" className="filter-chip" aria-pressed={tipo === t} onClick={() => cambiar('tipo', t === 'todos' ? null : t)}>{TIPO_LECCION_LABEL[t] ?? 'Todas'}</button>)}
                </div>
              )}
              {(delProyecto.length > CABEN_SIN_BUSCAR || buscar) && <Buscar valor={buscar} alCambiar={setBuscar} dice="Buscar una lección" />}
            </div>
            {grupos.map((g) => (
              <section key={g.etapa} className="nt-dia lec-etapa" aria-labelledby={`lec-${g.etapa}`}>
                <h2 id={`lec-${g.etapa}`} className="nt-fecha"><span className="es-sola">{g.nombre}</span></h2>
                <div className="nt-hoja">
                  {g.lecciones.map((l) => <Leccion key={l.id} leccion={l} proyecto={proyectos.get(l.proyectoId)} autor={personas.get(l.autorId)} acciones={acciones} recientes={recientes} />)}
                </div>
              </section>
            ))}
            {grupos.length === 0 && <EmptyState title={`Nada con "${buscar}"`} actions={<button type="button" className="btn-ghost" onClick={() => setBuscar('')}>Borrar lo buscado</button>} />}
          </div>
        )}
      </div>

      {registrando && <FormularioLeccion data={data} mutate={mutate} proyectoInicial={proyectoId ?? undefined} onCerrar={onCerrarRegistro} />}
      {editando && <FormularioLeccion data={data} mutate={mutate} leccion={editando} onCerrar={() => setEditando(null)} />}
      {eliminando && (
        <ConfirmActionDialog
          title="Eliminar lección"
          subtitle={proyectos.get(eliminando.proyectoId)?.nombre}
          tone="destructive"
          confirmLabel="Eliminar lección"
          details={[{ label: 'Lección', value: eliminando.titulo }]}
          onClose={() => setEliminando(null)}
          onConfirm={() => {
            aplicarConDeshacer({ toast, mutate, cambio: delLeccion(eliminando.id), colecciones: ['lecciones'], mensaje: 'Lección eliminada', uniqueID: 'leccion-eliminada' });
            setEliminando(null);
          }}
        >
          ¿Eliminar esta lección?
        </ConfirmActionDialog>
      )}
    </>
  );
}
