// Lecciones aprendidas (pedido del dueño): lo que un proyecto deja para los
// siguientes, por la etapa del estudio en que pasó. Se leen con la misma forma
// que las notas; editar pide el lápiz.
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '@astryxdesign/core/Toast';
import ConfirmActionDialog from '../../components/ConfirmActionDialog.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import MenuMas from '../../components/MenuMas.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { Avatar, EmptyState, IconButton, ViewToolbar } from '../../components/ui.jsx';
import { fmtCorto } from '../../lib/domain.js';
import { APRENDIZAJE_LABEL, delLeccion, leccionesPorEtapa, proyectosDeLeccion, TIPO_LECCION_LABEL, TIPOS_LECCION } from '../../lib/lecciones.js';
import { IconCerrar, IconEditar, IconEliminar, IconHecha, IconLibro, IconProyectos, IconRehacer } from '../../lib/icons.js';
import { marcaRecien, useRecienAgregados } from '../../lib/use-recien-agregados.js';
import { quitarLeccionDe } from './quitar-leccion.js';
import FormularioLeccion from './FormularioLeccion.jsx';
import LeccionesPorRegistrar from './LeccionesPorRegistrar.jsx';
import ProyectosEnBarra, { conColor } from './ProyectosEnBarra.jsx';
import Buscar from './notas/Buscar.jsx';
import './notas/notas.css';
import './lecciones.css';

const ICONO_TIPO = { repetir: IconHecha, mejorar: IconRehacer };

// Hasta aquí se leen de un vistazo y buscar sobra.
const CABEN_SIN_BUSCAR = 6;
// La misma forma que una nota: de qué proyecto es arriba y, debajo, lo escrito.
// Con ancho, lo que pasó y lo que se aprendió van uno al lado del otro.
function Leccion({ leccion, sirveA, proyecto, autor, acciones, recientes }) {
  const Icono = ICONO_TIPO[leccion.tipo];
  const textos = [
    leccion.quepaso && ['Situación', leccion.quepaso],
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
          ...(sirveA.length ? [...sirveA.map((p) => ({ label: `No aplica a ${p.codigo || p.nombre}`, icon: <IconCerrar aria-hidden="true" />, onClick: () => acciones.noAplica(leccion, p) })), { type: 'divider' }] : []),
          { label: 'Eliminar', icon: <IconEliminar aria-hidden="true" />, onClick: () => acciones.eliminar(leccion) },
        ]} />
      </header>
      <h3>{leccion.titulo}</h3>
      {textos.length > 0 && <dl>{textos.map(([rotulo, texto]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{texto}</dd></div>)}</dl>}
      {sirveA.length > 0 && (
        <div className="lec-sirve">
          <span>{sirveA.length === 1 ? 'Proyecto que llega a esta etapa' : 'Proyectos que llegan a esta etapa'}</span>
          {sirveA.map((p) => <button key={p.id} type="button" style={conColor(p)} title={`Ver ${p.nombre}`} onClick={() => acciones.abrirProyecto?.(p.id)}><IconoProyecto proyecto={p} size="compacto" /><span>{p.nombre}</span></button>)}
        </div>
      )}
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
  const acciones = { abrirProyecto, editar: setEditando, eliminar: setEliminando, noAplica: (leccion, proyecto) => quitarLeccionDe({ data, mutate, toast, leccion, proyecto }) };

  return (
    <>
      <ViewToolbar as="section" className="page-frame-toolbar bitacora-filtros" label="Vista y proyecto" modes={modos}
        filters={conLeccion.length > 1 && <ProyectosEnBarra proyectos={conLeccion} elegido={proyectoId} alElegir={(id) => cambiar('proyecto', id)} />} />
      <div className="page-frame-body es-workbench nt-cuerpo">
        <LeccionesPorRegistrar data={data} mutate={mutate} proyectoId={proyectoId} />
        {delProyecto.length === 0 ? (
          <EmptyState Icon={IconLibro} title={proyectoId ? 'Todavía no hay lecciones de este proyecto' : 'Todavía no hay lecciones aprendidas'}
            description={'También se registran al escribir "Lección:" en una nota.'} />
        ) : (
          <div className="lecciones">
            <div className="nt-filtros">
              {tipos.length > 1 && (
                <div className="filter-chips" role="group" aria-label="Filtrar lecciones">
                  {['todos', ...tipos].map((t) => <button key={t} type="button" className="filter-chip" aria-pressed={tipo === t} onClick={() => cambiar('tipo', t === 'todos' ? null : t)}>{TIPO_LECCION_LABEL[t] ?? 'Todas'}</button>)}
                </div>
              )}
              {(delProyecto.length > CABEN_SIN_BUSCAR || buscar) && <Buscar valor={buscar} alCambiar={setBuscar} dice="Buscar una lección" />}
            </div>
            {grupos.map((g) => (
              <section key={g.etapa} className="nt-dia lec-etapa" aria-labelledby={`lec-${g.etapa}`}>
                <h2 id={`lec-${g.etapa}`} className="nt-fecha"><span className="es-sola">{g.nombre}</span></h2>
                <div className="nt-hoja">
                  {g.lecciones.map((l) => <Leccion key={l.id} leccion={l} sirveA={proyectosDeLeccion(data, l)} proyecto={proyectos.get(l.proyectoId)} autor={personas.get(l.autorId)} acciones={acciones} recientes={recientes} />)}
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
