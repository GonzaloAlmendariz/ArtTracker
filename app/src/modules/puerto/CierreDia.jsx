// Cierre del día — Panorama. Al final de la jornada el dueño pregunta a cada
// persona cómo va con lo que tiene entre manos (macros y micros en curso,
// compromisos de la bitácora) aunque venza en varios días, y deja constancia:
// «Va bien» o «No va bien» con el porqué. Una tarjeta por persona, cada una
// con su propio scroll (arquetipo Workbench).
import { useEffect, useMemo, useState } from 'react';
import { contar, fmtCorto } from '../../lib/domain.js';
import {
  ESTADO_CIERRE_LABEL, ajustesCierreDia, esDiaDeCierre, historialDeTarea, indiceDeCierres,
  registroDe, resumenDelCierre, tareasDelCierre, textoDiasFija, ultimoRegistroPrevio,
} from '../../lib/cierre-dia.js';
import TareasFijasDialog from './TareasFijasDialog.jsx';
import { Switch } from '@astryxdesign/core/Switch';
import * as mut from '../../lib/mutators.js';
import { Avatar, EmptyState, IconButton, ViewGrid, ViewRegion } from '../../components/ui.jsx';
import { IconAgregar, IconAlerta, IconBitacora, IconCalendario, IconHecha, IconRecordatorio } from '../../lib/icons.js';
import './cierre-dia.css';

const TIPO_LABEL = { fija: 'Diaria', macro: 'Macro', micro: 'Micro', compromiso: 'Compromiso' };

const textoPlazo = (tarea, hoy) => {
  if (tarea.tipo === 'fija') return textoDiasFija(tarea.dias);
  if (tarea.tipo === 'compromiso') {
    if (!tarea.fin) return 'Sin fecha';
    if (tarea.vencida) return `Venció el ${fmtCorto(tarea.fin)}`;
    return tarea.fin === hoy ? 'Vence hoy' : `Vence el ${fmtCorto(tarea.fin)}`;
  }
  if (tarea.vencida) return `Venció el ${fmtCorto(tarea.fin)}`;
  if (tarea.diasTotales === 1) return 'Solo hoy';
  return `Día ${tarea.diaActual} de ${tarea.diasTotales}`;
};

const fechaLarga = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });

function NotaMotivo({ inicial, enfocar = false, onGuardar }) {
  const [texto, setTexto] = useState(inicial);
  useEffect(() => setTexto(inicial), [inicial]);
  const guardar = () => { if (texto.trim() !== inicial) onGuardar(texto); };
  return (
    <label className="cierre-motivo">
      <span>¿Qué pasa?</span>
      <textarea
        rows={2}
        // Recién marcado «No va bien», el porqué se escribe sin otro clic.
        autoFocus={enfocar}
        value={texto}
        placeholder="Escribe qué le falta o qué lo detiene"
        onChange={(event) => setTexto(event.target.value)}
        onBlur={guardar}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.blur(); }
          if (event.key === 'Escape') { setTexto(inicial); }
        }}
      />
    </label>
  );
}

function TareaCierre({ tarea, persona, proyecto, registro, historial, anterior, hoy, onRegistrar, onAbrir }) {
  const estado = registro?.estado ?? null;
  const [recienMarcada, setRecienMarcada] = useState(false);
  const elegir = (valor) => {
    setRecienMarcada(valor === 'no' && estado !== 'no');
    onRegistrar({ estado: estado === valor ? null : valor, motivo: registro?.motivo ?? '' });
  };
  return (
    <li className="cierre-tarea" data-estado={estado ?? undefined}>
      <div className="cierre-tarea-copia">
        <button type="button" className="cierre-tarea-titulo" onClick={onAbrir} title={{ compromiso: 'Abrir la nota en la bitácora', fija: 'Editar las tareas diarias' }[tarea.tipo] ?? 'Abrir en el plan de trabajo'}>
          {tarea.titulo}
        </button>
        <span className="cierre-tarea-meta">
          <span className="cierre-tipo">{TIPO_LABEL[tarea.tipo]}</span>
          {proyecto && <span>{proyecto.nombre}</span>}
          <span className={`tnum ${tarea.vencida ? 'is-vencida' : ''}`}>{textoPlazo(tarea, hoy)}</span>
        </span>
      </div>
      <div className="cierre-tarea-control" role="group" aria-label={`Cómo va ${tarea.titulo} de ${persona.nombre}`}>
        <button type="button" className="cierre-opcion" data-valor="bien" aria-pressed={estado === 'bien'} onClick={() => elegir('bien')}>
          <IconHecha aria-hidden="true" /> {ESTADO_CIERRE_LABEL.bien}
        </button>
        <button type="button" className="cierre-opcion" data-valor="no" aria-pressed={estado === 'no'} onClick={() => elegir('no')}>
          <IconAlerta aria-hidden="true" /> {ESTADO_CIERRE_LABEL.no}
        </button>
      </div>
      {estado === 'no' && (
        <NotaMotivo inicial={registro?.motivo ?? ''} enfocar={recienMarcada} onGuardar={(motivo) => onRegistrar({ estado: 'no', motivo })} />
      )}
      {historial.some((dia) => dia.registro) && (
      <div className="cierre-tarea-pie">
        <ol className="cierre-historial" aria-label="Días hábiles anteriores">
          {historial.map(({ fecha, registro: previo }) => (
            <li
              key={fecha}
              data-estado={previo?.estado ?? 'sin'}
              title={`${fmtCorto(fecha)}: ${previo ? ESTADO_CIERRE_LABEL[previo.estado] : 'Sin revisar'}${previo?.motivo ? `. ${previo.motivo}` : ''}`}
            />
          ))}
        </ol>
        {anterior && (
          <span className="cierre-anterior">
            {fmtCorto(anterior.fecha)}: {ESTADO_CIERRE_LABEL[anterior.estado]}{anterior.motivo ? `. ${anterior.motivo}` : ''}
          </span>
        )}
      </div>
      )}
    </li>
  );
}

export default function CierreDia({ data, mutate, hoy, abrirProyecto, navegar }) {
  const personas = useMemo(() => tareasDelCierre(data, hoy), [data, hoy]);
  const resumen = useMemo(() => resumenDelCierre(data, hoy, personas), [data, hoy, personas]);
  const indice = useMemo(() => indiceDeCierres(data), [data]);
  const ajustes = ajustesCierreDia(data);
  const personaDe = (id) => data.responsables.find((persona) => persona.id === id);
  const proyectoDe = (id) => data.proyectos.find((proyecto) => proyecto.id === id);
  const diaHabil = esDiaDeCierre(data, hoy);
  // Primero quien tiene más tareas (orden fijo: marcar no mueve las tarjetas);
  // quien no tiene tareas hoy se nombra en la banda, sin tarjeta vacía.
  const conTareas = personas
    .filter((persona) => persona.tareas.length)
    .map((persona) => ({
      ...persona,
      revisadas: persona.tareas.filter((tarea) => registroDe(indice, hoy, persona.responsableId, tarea.clave)).length,
    }))
    .sort((a, b) => b.tareas.length - a.tareas.length);
  const sinTareas = personas.filter((persona) => !persona.tareas.length).map((persona) => personaDe(persona.responsableId)).filter(Boolean);

  const registrar = (responsableId, tarea) => ({ estado, motivo }) => mutate(mut.registrarCierreDia({
    fecha: hoy, responsableId, clave: tarea.clave, estado, motivo, titulo: tarea.titulo, proyectoId: tarea.proyectoId,
  }));
  const [dialogoFijas, setDialogoFijas] = useState(null);
  const abrir = (tarea) => {
    if (tarea.tipo === 'fija') setDialogoFijas({ responsableId: tarea.responsableId });
    else if (tarea.tipo === 'compromiso') navegar?.(`/gestion-area/bitacora?modo=diario${tarea.proyectoId ? `&proyecto=${encodeURIComponent(tarea.proyectoId)}` : ''}&entrada=${encodeURIComponent(tarea.entradaId)}`);
    else abrirProyecto?.(tarea.proyectoId, `plan-trabajo?actividad=${encodeURIComponent(tarea.clave)}`);
  };

  if (!personas.length) {
    return (
      <ViewGrid className="cierre-vacio">
        <ViewRegion center flat label="Cierre del día sin equipo">
          <EmptyState
            variant="brand"
            title="Nadie a quien preguntar todavía"
            description="Cuando el equipo cuantitativo tenga integrantes, aquí revisarás cada día cómo va cada uno con sus tareas."
          />
        </ViewRegion>
      </ViewGrid>
    );
  }

  return (
    <ViewGrid template="rows-band-main" className="cierre-page">
      <div className="view-toolbar cierre-banda" aria-label="Resumen del cierre del día">
        <div className="cierre-banda-dia">
          <IconCalendario aria-hidden="true" />
          <span>
            <span className="micro-label">{diaHabil ? 'Cierre de hoy' : 'Hoy no es día hábil'}</span>
            <strong className="cierre-banda-fecha">{fechaLarga(hoy)}</strong>
          </span>
        </div>
        <dl className="cierre-metricas">
          <div data-tono={resumen.faltan ? 'warn' : 'ok'}><dt>Por revisar</dt><dd className="tnum">{resumen.faltan}<small>/{resumen.total}</small></dd></div>
          <div data-tono={resumen.conProblema ? 'danger' : undefined}><dt>No van bien</dt><dd className="tnum">{resumen.conProblema}</dd></div>
          <div><dt>Personas pendientes</dt><dd className="tnum">{resumen.personasPendientes}</dd></div>
          {sinTareas.length > 0 && (
            <div className="cierre-sin-tareas"><dt>Sin tareas en curso hoy</dt><dd>{sinTareas.map((persona) => persona.nombre).join(', ')}</dd></div>
          )}
        </dl>
        <button type="button" className="btn-ghost cierre-fijas-boton" onClick={() => setDialogoFijas({ responsableId: conTareas[0]?.responsableId ?? personas[0].responsableId })}>
          <IconAgregar aria-hidden="true" /> Tareas diarias
        </button>
        <div className="cierre-aviso">
          <IconRecordatorio aria-hidden="true" />
          <span className="cierre-aviso-activo">
            <Switch
              label="Avisarme a las"
              value={ajustes.aviso}
              onChange={(valor) => mutate(mut.actualizarAjustesCierreDia({ aviso: valor }))}
            />
          </span>
          <input
            type="time"
            className="cierre-aviso-hora tnum"
            aria-label="Hora del aviso del cierre del día"
            value={ajustes.hora}
            disabled={!ajustes.aviso}
            onChange={(event) => event.target.value && mutate(mut.actualizarAjustesCierreDia({ hora: event.target.value }))}
          />
        </div>
      </div>

      {conTareas.length === 0 ? (
        <ViewRegion center flat label="Nadie con tareas en curso">
          <EmptyState
            Icon={IconBitacora}
            title="Nadie tiene tareas en curso hoy"
            description="Aquí aparecerán las macros, micros y compromisos de cada persona cuando estén en curso."
          />
        </ViewRegion>
      ) : (
        <ViewGrid className="cierre-grid" style={{ '--cierre-columnas': Math.min(conTareas.length, 3) }}>
          {conTareas.map(({ responsableId, tareas, revisadas }) => {
            const persona = personaDe(responsableId);
            if (!persona) return null;
            const completa = revisadas === tareas.length;
            return (
              <ViewRegion
                key={responsableId}
                className="cierre-persona"
                title={<span className="cierre-persona-titulo"><Avatar resp={persona} />{persona.nombre}</span>}
                label={`Cierre de ${persona.nombre}`}
                meta={(
                  <span className="cierre-persona-avance tnum" data-completa={completa || undefined}>
                    {completa ? 'Todo revisado' : `${revisadas} de ${contar(tareas.length, 'revisada', 'revisadas')}`}
                  </span>
                )}
                actions={(
                  <IconButton
                    label={`Agregar una tarea diaria a ${persona.nombre}`}
                    Icon={IconAgregar}
                    onClick={() => setDialogoFijas({ responsableId })}
                  />
                )}
                flush
                bodyClassName="cierre-persona-cuerpo"
              >
                <ul className="cierre-tareas">
                  {tareas.map((tarea) => (
                    <TareaCierre
                      key={tarea.clave}
                      tarea={tarea}
                      persona={persona}
                      proyecto={proyectoDe(tarea.proyectoId)}
                      registro={registroDe(indice, hoy, responsableId, tarea.clave)}
                      historial={historialDeTarea(data, responsableId, tarea.clave, hoy, 5, indice)}
                      anterior={ultimoRegistroPrevio(data, responsableId, tarea.clave, hoy)}
                      hoy={hoy}
                      onRegistrar={registrar(responsableId, tarea)}
                      onAbrir={() => abrir(tarea)}
                    />
                  ))}
                </ul>
              </ViewRegion>
            );
          })}
        </ViewGrid>
      )}
      {dialogoFijas && (
        <TareasFijasDialog
          data={data}
          mutate={mutate}
          hoy={hoy}
          personas={personas.map((persona) => personaDe(persona.responsableId)).filter(Boolean)}
          responsableInicial={dialogoFijas.responsableId}
          onClose={() => setDialogoFijas(null)}
        />
      )}
    </ViewGrid>
  );
}
