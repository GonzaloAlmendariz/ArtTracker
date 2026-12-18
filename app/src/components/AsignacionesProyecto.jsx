import { useEffect, useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import {
  RESPONSABILIDAD_LABEL, RESPONSABILIDADES_PROYECTO, asignacionesDe, hoyISO,
} from '../lib/domain.js';
import * as mut from '../lib/mutators.js';
import { proyectoFinalizado } from '../lib/project-lifecycle.js';
import { responsablesActivos } from '../lib/team-management.js';
import { IconAgregar, IconCerrar, IconParticipantes } from '../lib/icons.js';
import { Avatar, IconButton, PeopleGroup } from './ui.jsx';
import ConfirmActionDialog from './ConfirmActionDialog.jsx';
import './asignaciones-proyecto.css';
import { colorPintado } from '../lib/colorProyecto.js';

const DETALLE = {
  coordina: 'Plan, riesgos y decisiones',
  ejecuta: 'Producción operativa',
  campo: 'Recojo y supervisión',
  cuali: 'Componente cualitativo',
  informa: 'Cliente y entregables',
  recopilador: 'Plataforma o persona que recopila',
  procesamiento: 'Herramienta o persona que procesa',
};

const FUNCIONES_CON_RECURSO = new Set(['recopilador', 'procesamiento']);
const recursoLimpio = (valor) => String(valor ?? '').trim().slice(0, 120);
const claveAsignacion = (item) => `${item.responsabilidad}:${item.responsableId
  ? `persona:${item.responsableId}`
  : `recurso:${recursoLimpio(item.recurso)}`}`;

export default function AsignacionesProyecto({ data, proyecto, mutate }) {
  const lectura = proyectoFinalizado(proyecto);
  const personasActivas = responsablesActivos(data);
  const actuales = asignacionesDe(data, proyecto.id);
  const claveActuales = actuales.map(claveAsignacion).sort().join('|');
  const [borrador, setBorrador] = useState(actuales);
  const [recursos, setRecursos] = useState({ recopilador: '', procesamiento: '' });
  const [confirmando, setConfirmando] = useState(false);
  useEffect(() => {
    setBorrador(actuales);
    setRecursos({ recopilador: '', procesamiento: '' });
    setConfirmando(false);
  }, [proyecto.id, claveActuales]);
  const asignaciones = borrador;
  const cambios = useMemo(() => {
    const antes = new Set(actuales.map(claveAsignacion));
    const despues = new Set(borrador.map(claveAsignacion));
    return {
      agregadas: borrador.filter((item) => !antes.has(claveAsignacion(item))),
      retiradas: actuales.filter((item) => !despues.has(claveAsignacion(item))),
    };
  }, [actuales, borrador]);
  const hayCambios = cambios.agregadas.length > 0 || cambios.retiradas.length > 0;
  const personasAsignadas = [...new Set(asignaciones.map((a) => a.responsableId))]
    .map((id) => data.responsables.find((r) => r.id === id)).filter(Boolean);
  const recursosAsignados = asignaciones.filter((item) => !item.responsableId && recursoLimpio(item.recurso));
  const rolesCubiertos = new Set(asignaciones.map((a) => a.responsabilidad)).size;

  const agregar = (responsabilidad, responsableId) => {
    if (lectura || !responsableId || asignaciones.some((a) =>
      a.responsabilidad === responsabilidad && a.responsableId === responsableId)) return;
    setBorrador([
      ...asignaciones,
      { responsableId, responsabilidad, sujetoTipo: 'persona', recurso: null },
    ]);
  };
  const agregarRecurso = (responsabilidad) => {
    if (lectura || !FUNCIONES_CON_RECURSO.has(responsabilidad)) return;
    const recurso = recursoLimpio(recursos[responsabilidad]);
    if (!recurso) return;
    const nueva = { responsabilidad, sujetoTipo: 'recurso', responsableId: null, recurso };
    if (!asignaciones.some((item) => claveAsignacion(item) === claveAsignacion(nueva))) {
      setBorrador([...asignaciones, nueva]);
    }
    setRecursos((actual) => ({ ...actual, [responsabilidad]: '' }));
  };
  const quitar = (asignacion) => {
    if (lectura) return;
    const clave = claveAsignacion(asignacion);
    setBorrador(asignaciones.filter((item) => claveAsignacion(item) !== clave));
  };
  const guardar = () => {
    if (lectura || !hayCambios) return;
    mutate(mut.actualizarAsignacionesProyecto({
      proyectoId: proyecto.id,
      asignaciones: borrador,
      fecha: hoyISO(),
    }));
    setConfirmando(false);
  };

  return (
    <>
    <section className="panel ficha-panel asignaciones-panel" style={{ '--p-color': colorPintado(proyecto.color) }}>
      <header className="asignaciones-head">
        <div>
          {/* Dos piezas sin punto (dueño, 3 oct). */}
          <p className="asignaciones-ayuda"><span>Quién o qué herramienta cubre cada función</span><span>Solo se cambia aquí</span></p>
        </div>
        <div className="asignaciones-resumen" title={`${rolesCubiertos} funciones con responsables`}>
          {/* Sin nadie asignado, el grupo vacío pintaba un «—» suelto. */}
          {personasAsignadas.length > 0 && <span className="asignaciones-stack">
            <PeopleGroup people={personasAsignadas} limit={4} />
          </span>}
          <span><strong className="tnum">{personasAsignadas.length}</strong> personas</span>
          {recursosAsignados.length > 0 && <span><strong className="tnum">{recursosAsignados.length}</strong> recursos</span>}
          <span><strong className="tnum">{rolesCubiertos}</strong> funciones</span>
        </div>
        {lectura && (
          <aside className="asignaciones-readonly" role="status">
            Proyecto finalizado · las funciones quedan en solo lectura. Reabre el proyecto desde Cierre para cambiarlas.
          </aside>
        )}
      </header>

      <div className="asignaciones-matriz">
        {RESPONSABILIDADES_PROYECTO.map((responsabilidad) => {
          const delRol = asignaciones.filter((a) => a.responsabilidad === responsabilidad);
          const admiteRecurso = FUNCIONES_CON_RECURSO.has(responsabilidad);
          const disponibles = personasActivas.filter((r) =>
            !delRol.some((a) => a.responsableId === r.id));
          return (
            <div className="asignacion-fila" data-responsabilidad={responsabilidad} data-empty={delRol.length === 0 ? '' : undefined} key={responsabilidad}>
              <span className="asignacion-rol">
                <i aria-hidden="true" />
                <span><strong>{RESPONSABILIDAD_LABEL[responsabilidad]}</strong><small>{DETALLE[responsabilidad]}</small></span>
                {/* Con cero lo dice «Sin responsable» debajo (17 dic): el 0 ámbar repetía el aviso. */}
                {delRol.length > 0 && <b className="asignacion-coverage tnum" title={`${delRol.length} asignaciones en esta función`}>{delRol.length}</b>}
              </span>
              <span className="asignacion-personas">
                {delRol.map((a, index) => {
                  const persona = data.responsables.find((r) => r.id === a.responsableId);
                  const recurso = !a.responsableId ? recursoLimpio(a.recurso) : '';
                  const nombre = persona?.nombre ?? (recurso || 'Persona no disponible');
                  return <span className={`asignacion-chip ${recurso ? 'is-resource' : ''}`} key={`${claveAsignacion(a)}:${index}`}>
                    {persona ? <Avatar resp={persona} /> : <span className="asignacion-resource-mark" aria-hidden="true">R</span>}
                    <span>{nombre}</span>
                    {!lectura && <IconButton danger className="asignacion-quitar"
                      label={`Quitar ${nombre} de ${RESPONSABILIDAD_LABEL[responsabilidad]}`}
                      tooltip="Quitar asignación" Icon={IconCerrar}
                      onClick={() => quitar(a)} />}
                  </span>;
                })}
                {/* Al editar, «Asignar persona…» justo debajo ya dice que falta
                    alguien (18 dic): el aviso ámbar se repetía en cada función
                    vacía. En lectura, sin ese control, sí se dice. */}
                {delRol.length === 0 && lectura && <span className="asignacion-vacia">Sin responsable</span>}
              </span>
              {!lectura && <div className="asignacion-add-group">
                <label className="asignacion-add">
                  <IconAgregar aria-hidden="true" />
                  <span className="sr-only">Asignar persona a {RESPONSABILIDAD_LABEL[responsabilidad]}</span>
                  <select value="" onChange={(e) => agregar(responsabilidad, e.target.value)} disabled={disponibles.length === 0}
                    aria-label={`Asignar persona a ${RESPONSABILIDAD_LABEL[responsabilidad]}`}>
                    <option value="">{disponibles.length ? 'Asignar persona…' : 'Sin personas disponibles'}</option>
                    {disponibles.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                  </select>
                </label>
                {admiteRecurso && <form className="asignacion-resource-add" onSubmit={(event) => {
                  event.preventDefault();
                  agregarRecurso(responsabilidad);
                }}>
                  <label className="sr-only" htmlFor={`recurso-${proyecto.id}-${responsabilidad}`}>
                    Recurso técnico para {RESPONSABILIDAD_LABEL[responsabilidad]}
                  </label>
                  <input
                    id={`recurso-${proyecto.id}-${responsabilidad}`}
                    value={recursos[responsabilidad]}
                    maxLength={120}
                    placeholder={responsabilidad === 'recopilador' ? 'Ej. herramienta de recolección' : 'Ej. plataforma de seguimiento'}
                    onChange={(event) => setRecursos((actual) => ({ ...actual, [responsabilidad]: event.target.value }))}
                  />
                  <button type="submit" disabled={!recursoLimpio(recursos[responsabilidad])}
                    title={recursoLimpio(recursos[responsabilidad]) ? 'Añadir recurso técnico' : 'Escribe el nombre del recurso para añadirlo'}
                    aria-label={`Añadir recurso técnico a ${RESPONSABILIDAD_LABEL[responsabilidad]}`}>
                    <IconAgregar aria-hidden="true" />
                  </button>
                </form>}
              </div>}
            </div>
          );
        })}
      </div>

      {/* El pie solo habla cuando hay algo que decir (18 dic): sin cambios,
          «Estas asignaciones se usan en…» era una frase de relleno fija. */}
      {(lectura || hayCambios || proyecto.fuente?.tipo === 'referencia_pulso') && (
      <footer className="asignaciones-foot">
        <IconParticipantes aria-hidden="true" />
        <span>{lectura
          ? 'Asignaciones en solo lectura mientras el proyecto esté finalizado'
          : hayCambios
          ? `${cambios.agregadas.length} nuevas y ${cambios.retiradas.length} retiradas, revisa antes de guardar`
            : `Asignaciones iniciales tomadas de ${proyecto.fuente.archivo}, puedes cambiarlas`}</span>
        {!lectura && hayCambios && <div className="asignaciones-actions">
          <Button label="Descartar cambios" variant="ghost" onClick={() => setBorrador(actuales)} />
          <Button label="Revisar y guardar" variant="primary" onClick={() => setConfirmando(true)} />
        </div>}
      </footer>
      )}
    </section>
    {!lectura && confirmando && (
      <ConfirmActionDialog
        title="Guardar funciones"
        subtitle={`Revisa los cambios de ${proyecto.codigo} antes de guardar`}
        confirmLabel="Confirmar y registrar"
        onClose={() => setConfirmando(false)}
        onConfirm={guardar}
        details={[
          { label: 'Funciones cubiertas', value: `${rolesCubiertos} de ${RESPONSABILIDADES_PROYECTO.length}` },
          { label: 'Nuevas asignaciones', value: cambios.agregadas.length },
          { label: 'Asignaciones retiradas', value: cambios.retiradas.length },
        ]}
        note="Los cambios se verán en el calendario y en Equipo, y quedarán registrados en la bitácora."
      >
        Las personas que quites de una función seguirán figurando en el historial del proyecto.
      </ConfirmActionDialog>
    )}
    </>
  );
}
