import { useMemo, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { useStore } from '../lib/store.jsx';
import * as mut from '../lib/mutators.js';
import { hoyISO } from '../lib/domain.js';
import { IconAbrir, IconControl } from '../lib/icons.js';
import { construirMatrizResponsabilidades } from '../lib/responsibility-governance.js';
import MatrizResponsabilidades from './MatrizResponsabilidades.jsx';
import ConfirmActionDialog from './ConfirmActionDialog.jsx';
import { IconButton } from './ui.jsx';
import IconoProyecto from './IconoProyecto.jsx';
import './gobernanza-cartera.css';

const ESTADO_LABEL = {
  completo: 'Completo',
  por_formalizar: 'Por formalizar',
  incompleto: 'Brecha',
  revisar: 'Revisar',
  sin_conduccion: 'Sin conducción',
};

export default function GobernanzaCartera({ data, gobernanza, abrirProyecto }) {
  const [vista, setVista] = useState('proyectos');
  const [formalizacionPendiente, setFormalizacionPendiente] = useState(null);
  const { mutate } = useStore();
  const toast = useToast();
  const proyectoPorId = new Map(data.proyectos.map((proyecto) => [proyecto.id, proyecto]));
  const matriz = useMemo(() => construirMatrizResponsabilidades(data), [data]);
  const formalizar = (lectura, proyecto, propuestas) => setFormalizacionPendiente({ lectura, proyecto, propuestas });
  const confirmarFormalizacion = () => {
    if (!formalizacionPendiente) return;
    const { lectura, propuestas } = formalizacionPendiente;
    mutate(mut.formalizarGobernanzaProyecto({ proyectoId: lectura.proyectoId, propuestas, fecha: hoyISO() }));
    setFormalizacionPendiente(null);
    toast({ body: 'Responsabilidades formalizadas y registradas en bitácora', uniqueID: `governance-${lectura.proyectoId}` });
  };
  return (
    <div className="gobernanza-cartera">
      <nav className="gobernanza-vistas" aria-label="Cambiar lectura de responsabilidades">
        <div className="seg-switch" role="group" aria-label="Lectura de responsabilidades">
          <button type="button" aria-pressed={vista === 'proyectos'} className={vista === 'proyectos' ? 'is-active' : ''} onClick={() => setVista('proyectos')}>Por proyecto</button>
          <button type="button" aria-pressed={vista === 'matriz'} className={vista === 'matriz' ? 'is-active' : ''} onClick={() => setVista('matriz')}>Matriz transversal</button>
        </div>
        <span>{vista === 'proyectos' ? 'Cobertura, brechas y formalización por estudio' : 'Funciones y concentración simultánea por persona'}</span>
      </nav>
      {vista === 'proyectos' ? <>
      <div className="gobernanza-cabecera" aria-hidden="true">
        <span>Proyecto</span><span>Estado</span><span>Funciones esenciales</span><span>Lectura</span><span />
      </div>
      <div className="gobernanza-lista" role="list" aria-label="Cobertura de responsabilidades por proyecto">
        {gobernanza.proyectos.map((lectura) => {
          const proyecto = proyectoPorId.get(lectura.proyectoId);
          const propuestas = lectura.esperadas.filter((funcion) => !funcion.cubierta && funcion.sugerido).map((funcion) => ({
            responsabilidad: funcion.id,
            responsableId: funcion.sugerido.responsableId,
            label: funcion.label,
            nombre: funcion.sugerido.nombre,
          }));
          return (
            <article className="gobernanza-proyecto" data-estado={lectura.estado} role="listitem" key={lectura.proyectoId}>
              <div className="gobernanza-identidad">
                <IconoProyecto proyecto={proyecto ?? {}} size="compacto" />
                <span><strong>{proyecto?.nombre ?? 'Proyecto'}</strong><small className="tnum">{proyecto?.codigo ?? 'S/C'} · {proyecto?.responsableIds?.length ?? 0} personas</small></span>
              </div>
              <div className="gobernanza-estado">
                <span>{ESTADO_LABEL[lectura.estado]}</span>
                {lectura.cobertura == null
                  ? <small>Asignación implícita</small>
                  : <><small className="tnum">{lectura.cobertura}% cubierto</small><i aria-hidden="true"><span style={{ width: `${lectura.cobertura}%` }} /></i></>}
              </div>
              <div className="gobernanza-funciones">
                {lectura.esperadas.map((funcion) => {
                  const implicita = lectura.modo === 'implicito';
                  const textoPersona = funcion.responsables.join(', ') || funcion.sugerido?.nombre || 'Sin sugerencia';
                  return (
                    <span key={funcion.id} className={funcion.cubierta ? 'is-covered' : implicita ? 'is-implicit' : 'is-missing'} title={`${funcion.label}: ${textoPersona}`}>
                      <b>{funcion.label}</b>
                      <small>{funcion.cubierta ? funcion.responsables.map((nombre) => nombre.split(' ')[0]).join(', ') : implicita ? 'Formalizar' : funcion.sugerido ? `Sug. ${funcion.sugerido.nombre.split(' ')[0]}` : 'Sin asignar'}</small>
                    </span>
                  );
                })}
              </div>
              <div className="gobernanza-lectura">
                <IconControl aria-hidden="true" />
                <span><strong>{lectura.recomendacion}</strong>{lectura.alertas[0] && <small>{lectura.alertas.join(' · ')}</small>}</span>
                {propuestas.length > 0 && <button type="button" onClick={() => formalizar(lectura, proyecto, propuestas)}>
                  {lectura.modo === 'implicito' ? `Formalizar ${propuestas.length}` : `Completar ${propuestas.length}`}
                </button>}
              </div>
              <IconButton className="gobernanza-abrir" label={`Abrir responsabilidades de ${proyecto?.nombre ?? 'proyecto'}`} tooltip="Abrir proyecto y editar responsabilidades" Icon={IconAbrir} onClick={() => abrirProyecto(lectura.proyectoId)} />
            </article>
          );
        })}
      </div>
      <footer className="gobernanza-footer">
        <span><i className="is-covered" /> Cubierta y explícita</span>
        <span><i className="is-implicit" /> Histórica por formalizar</span>
        <span><i className="is-missing" /> Función faltante</span>
        <strong>Las sugerencias requieren confirmación y quedan en bitácora.</strong>
      </footer>
      </> : <MatrizResponsabilidades matriz={matriz} abrirProyecto={abrirProyecto} />}
      {formalizacionPendiente && (
        <ConfirmActionDialog
          title="Formalizar responsabilidades"
          subtitle="Revisa la distribución antes de incorporarla al proyecto"
          confirmLabel="Formalizar funciones"
          onClose={() => setFormalizacionPendiente(null)}
          onConfirm={confirmarFormalizacion}
          details={[
            { label: 'Proyecto', value: formalizacionPendiente.proyecto.nombre },
            ...formalizacionPendiente.propuestas.map((item) => ({ label: item.label, value: item.nombre })),
          ]}
          note="Las funciones se incorporarán a la ficha del proyecto y la decisión quedará registrada en la bitácora."
        >
          Solo se completarán funciones todavía vacantes; las responsabilidades ya formalizadas se conservarán.
        </ConfirmActionDialog>
      )}
    </div>
  );
}
