import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Avatar } from '../../components/ui.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import { cambioDeshacible } from '../../lib/deshacer.js';
import { ROL_LABEL } from '../../lib/domain.js';
import { arbolEquipo, aCargoDe, cadenaDeMando, jefeDirecto, puedeReportarA } from '../../lib/jerarquia.js';
import * as mut from '../../lib/mutators.js';
import JornadaPersona from '../../components/JornadaPersona.jsx';
import './estructura-equipo.css';

// Estructura del equipo (U33, pedido del dueño 2026-09-26): quién es jefe(a)
// de quién, en una ventana interactiva que se abre desde Integrantes (el dueño
// pidió que no fuera una sección propia). Una persona se suelta sobre otra
// para reportarle; un grupo se suelta sobre una persona para que lo dirija.
// Cada cambio deja aviso con Deshacer dentro de la ventana (un aviso flotante
// quedaría detrás del modal). El panel de la derecha hace lo mismo con el
// teclado (elegir en listas), sin arrastrar.
const TIPO = 'application/x-arttracker-estructura';

export default function EstructuraEquipo({ data, mutate, activos, onCerrar }) {
  const [aviso, setAviso] = useState(null);
  const [seleccionId, setSeleccionId] = useState(null);
  // En el teléfono el panel queda debajo del árbol: al elegir a alguien se
  // acerca. Al lado del árbol ya está a la vista y no se mueve nada.
  const panel = useRef(null);
  useEffect(() => {
    if (!seleccionId) return;
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    panel.current?.scrollIntoView({ block: 'nearest', behavior: quieto ? 'auto' : 'smooth' });
  }, [seleccionId]);
  const [sobre, setSobre] = useState(null);
  const arbol = useMemo(() => arbolEquipo(data), [data]);
  const grupos = data.gruposEquipo ?? [];
  const nombre = (id) => activos.find((persona) => persona.id === id)?.nombre ?? 'alguien';
  const seleccion = activos.find((persona) => persona.id === seleccionId) ?? null;

  const cambiar = (cambio, mensaje) => {
    const deshacible = cambioDeshacible(cambio, { colecciones: ['responsables', 'gruposEquipo'] });
    mutate(deshacible.aplicar);
    setAviso({ mensaje, deshacible });
  };
  const avisar = (mensaje) => setAviso({ mensaje, error: true });
  const reportarA = (personaId, jefeId) => {
    if (!puedeReportarA(data, personaId, jefeId)) {
      avisar(`No se puede: ${nombre(jefeId)} responde a ${nombre(personaId)}.`);
      return;
    }
    cambiar(mut.asignarJefe(personaId, jefeId), jefeId
      ? `${nombre(personaId)} ahora responde a ${nombre(jefeId)}`
      : `${nombre(personaId)} ya no responde a nadie directamente`);
  };
  const dirigirGrupo = (grupoId, jefeId) => {
    const grupo = grupos.find((item) => item.id === grupoId);
    const siguiente = mut.asignarJefeDeGrupo(grupoId, jefeId)(data);
    if (siguiente === data && (grupo?.jefeId ?? null) !== (jefeId ?? null)) {
      avisar(`No se puede: ${nombre(jefeId)} responde a alguien de ${grupo?.nombre ?? 'ese grupo'}.`);
      return;
    }
    cambiar(mut.asignarJefeDeGrupo(grupoId, jefeId), jefeId
      ? `${grupo?.nombre ?? 'El grupo'} responde a ${nombre(jefeId)}`
      : `${grupo?.nombre ?? 'El grupo'} queda sin a quién responder`);
  };

  // Arrastrar: lo que se lleva y dónde se suelta.
  const arrastrable = (tipo, id) => ({
    draggable: true,
    onDragStart: (event) => { event.dataTransfer.setData(TIPO, JSON.stringify({ tipo, id })); event.dataTransfer.effectAllowed = 'move'; },
    onDragEnd: () => setSobre(null),
  });
  const zona = (destinoId) => ({
    'data-sobre': sobre === (destinoId ?? 'raiz') || undefined,
    onDragOver: (event) => {
      if (!event.dataTransfer.types.includes(TIPO)) return;
      event.preventDefault();
      event.stopPropagation();
      setSobre(destinoId ?? 'raiz');
    },
    onDragLeave: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setSobre(null); },
    onDrop: (event) => {
      event.preventDefault();
      event.stopPropagation();
      setSobre(null);
      let carga = null;
      try { carga = JSON.parse(event.dataTransfer.getData(TIPO)); } catch { carga = null; }
      if (!carga) return;
      if (carga.tipo === 'persona' && carga.id !== destinoId) reportarA(carga.id, destinoId ?? null);
      if (carga.tipo === 'grupo') dirigirGrupo(carga.id, destinoId ?? null);
    },
  });

  const pintarPersona = (nodo) => {
    const { persona } = nodo;
    const aCargo = aCargoDe(data, persona.id).size;
    return (
      <li className="estructura-nodo" key={persona.id}>
        <div className={`estructura-persona ${seleccionId === persona.id ? 'is-seleccionada' : ''}`.trim()} {...arrastrable('persona', persona.id)} {...zona(persona.id)}>
          <button type="button" className="estructura-persona-boton" onClick={() => setSeleccionId(persona.id)}
            aria-pressed={seleccionId === persona.id}
            title="Ver y cambiar a quién responde. Arrástrala sobre otra persona para que le responda">
            <Avatar resp={persona} />
            <span><strong>{persona.nombre}</strong><small>{ROL_LABEL[persona.rol] ?? 'Cargo por confirmar'}{aCargo ? `, le ${aCargo === 1 ? 'responde' : 'responden'} ${aCargo}` : ''}</small></span>
          </button>
        </div>
        {(nodo.grupos.length > 0 || nodo.reportes.length > 0) && (
          <ul className="estructura-hijos">
            {nodo.grupos.map(({ grupo, integrantes }) => (
              <li key={grupo.id} className="estructura-grupo">
                <span className="estructura-grupo-nombre" {...arrastrable('grupo', grupo.id)} title="Arrástralo sobre otra persona para que le responda">
                  {grupo.nombre}<small>responde a {persona.nombre}</small>
                </span>
                {integrantes.length > 0
                  ? <ul className="estructura-hijos">{integrantes.map((hijo) => pintarPersona(hijo))}</ul>
                  : <p className="estructura-vacio">Sin integrantes en el grupo.</p>}
              </li>
            ))}
            {nodo.reportes.map((hijo) => pintarPersona(hijo))}
          </ul>
        )}
      </li>
    );
  };

  // Raíces: quien no reporta a nadie. Los integrantes de un grupo sin
  // jefatura se muestran juntos, bajo el nombre del grupo.
  const raicesPorGrupo = new Map();
  const raicesSueltas = [];
  for (const nodo of arbol) {
    const grupo = grupos.find((item) => item.id === nodo.persona.grupoId && !activos.some((p) => p.id === item.jefeId));
    if (grupo) raicesPorGrupo.set(grupo.id, [...(raicesPorGrupo.get(grupo.id) ?? []), nodo]);
    else raicesSueltas.push(nodo);
  }
  const gruposSinJefe = grupos.filter((grupo) => !grupo.jefeId || !activos.some((p) => p.id === grupo.jefeId));
  const opcionesJefe = seleccion
    ? activos.filter((persona) => persona.id !== seleccion.id && puedeReportarA(data, seleccion.id, persona.id))
    : [];

  return (
    <Dialog isOpen onOpenChange={(open) => !open && onCerrar()} purpose="info" width="var(--dialog-width-wide)">
      <AppDialogHeader
        title="Estructura del equipo"
        subtitle={`${activos.length} ${activos.length === 1 ? 'integrante' : 'integrantes'}${grupos.length ? `, ${grupos.length} ${grupos.length === 1 ? 'grupo' : 'grupos'}` : ''}`}
        onClose={onCerrar}
      />
      <div className="astryx-dialog-cuerpo estructura-dialogo">
      <section className="estructura-lienzo" aria-label="Jefaturas">
        <div className="estructura-raiz" {...zona(null)} aria-label="Suelta aquí para que no responda a nadie">
          <p className="estructura-ayuda">Arrastra a una persona sobre otra para que le responda, o un grupo sobre una persona para que el grupo le responda. Suelta en un espacio libre de este recuadro para que no responda a nadie.</p>
          <ul className="estructura-arbol">
            {raicesSueltas.map((nodo) => pintarPersona(nodo))}
            {[...raicesPorGrupo].map(([grupoId, nodos]) => {
              const grupo = grupos.find((item) => item.id === grupoId);
              return (
                <li key={grupoId} className="estructura-grupo is-sin-jefe">
                  <span className="estructura-grupo-nombre" {...arrastrable('grupo', grupoId)} title="Arrástralo sobre una persona para que el grupo le responda">
                    {grupo.nombre}<small>no responde a nadie</small>
                  </span>
                  <ul className="estructura-hijos">{nodos.map((nodo) => pintarPersona(nodo))}</ul>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
      <aside ref={panel} className="estructura-panel" aria-label={seleccion ? `Ubicación de ${seleccion.nombre}` : 'Jefatura de cada grupo'}>
        <span className="micro-label">{seleccion ? 'Ubicación' : 'Grupos'}</span>
        <h3 className="estructura-panel-titulo">{seleccion ? seleccion.nombre : 'Jefatura de cada grupo'}</h3>
        {seleccion ? (
          <div className="estructura-edicion">
            <p className="estructura-cadena">
              {cadenaDeMando(data, seleccion.id).length
                ? <>Responde a {cadenaDeMando(data, seleccion.id).map(nombre).join(' → ')}</>
                : 'No responde a nadie.'}
              {aCargoDe(data, seleccion.id).size > 0 && <>, le responden {aCargoDe(data, seleccion.id).size}</>}
            </p>
            <label>Responde directamente a
              <select className="input" value={seleccion.jefeId ?? ''} onChange={(e) => reportarA(seleccion.id, e.target.value || null)}>
                <option value="">{jefeDirecto(data, seleccion.id) && !seleccion.jefeId ? `Por su grupo (${nombre(jefeDirecto(data, seleccion.id))})` : 'Nadie'}</option>
                {opcionesJefe.map((persona) => <option key={persona.id} value={persona.id}>{persona.nombre}</option>)}
              </select>
            </label>
            <fieldset>
              <legend>Grupos que le responden</legend>
              {grupos.map((grupo) => (
                <label key={grupo.id} className="estructura-check">
                  <input type="checkbox" checked={grupo.jefeId === seleccion.id}
                    onChange={(e) => dirigirGrupo(grupo.id, e.target.checked ? seleccion.id : null)} />
                  <span>{grupo.nombre}{grupo.jefeId && grupo.jefeId !== seleccion.id ? <small>Hoy responde a {nombre(grupo.jefeId)}</small> : null}</span>
                </label>
              ))}
            </fieldset>
            <JornadaPersona data={data} mutate={mutate} persona={seleccion} />
            <button type="button" className="btn-ghost" onClick={() => setSeleccionId(null)}>Ver todos los grupos</button>
          </div>
        ) : (
          <ul className="estructura-grupos-lista">
            {grupos.map((grupo) => (
              <li key={grupo.id}>
                <label>{grupo.nombre}
                  <select className="input" value={activos.some((p) => p.id === grupo.jefeId) ? grupo.jefeId : ''} onChange={(e) => dirigirGrupo(grupo.id, e.target.value || null)}>
                    <option value="">No responde a nadie</option>
                    {activos.map((persona) => <option key={persona.id} value={persona.id}>{persona.nombre}</option>)}
                  </select>
                </label>
              </li>
            ))}
            {gruposSinJefe.length > 0 && <li className="estructura-nota">{gruposSinJefe.length === 1 ? 'Un grupo no tiene' : `${gruposSinJefe.length} grupos no tienen`} a quién responder: sus integrantes aparecen sin nadie arriba.</li>}
            <li className="estructura-nota">Elige a una persona en el árbol para ver a quién responde y cambiarlo sin arrastrar.</li>
          </ul>
        )}
      </aside>
      </div>
      <div className="dialog-actions estructura-pie">
        {aviso ? (
          <p className={`estructura-aviso ${aviso.error ? 'is-error' : ''}`.trim()} role="status">
            {aviso.mensaje}
            {aviso.deshacible && (
              <button type="button" className="btn-ghost acts-mini" onClick={() => { mutate(aviso.deshacible.deshacer); setAviso(null); }}>Deshacer</button>
            )}
          </p>
        ) : <span className="estructura-aviso" />}
        <button type="button" className="btn-cta" onClick={onCerrar}>Listo</button>
      </div>
    </Dialog>
  );
}
