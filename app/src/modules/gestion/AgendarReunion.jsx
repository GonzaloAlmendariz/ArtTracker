// Agendar una reunión particular antes de que suceda: cuándo, con quién, qué
// entregable o compromiso trata y sus puntos de agenda. Se guarda como un
// evento del calendario; el día de la reunión se abre desde Reuniones y cada
// punto de agenda es una sección de la nota en vivo.
//
// Con `evento`, edita la reunión ya agendada (la agenda se ajusta hasta que se
// registra). `propuesta`: los datos que ya se saben de una nueva.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '../../components/DialogoFormulario.jsx';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { useToast } from '@astryxdesign/core/Toast';
import { calcularConflictosParaEvento } from '../../lib/calendar-conflicts.js';
import { feriadoDe, fmtLargo, hoyISO } from '../../lib/domain.js';
import * as mut from '../../lib/mutators.js';
import { responsablesActivos } from '../../lib/team-management.js';
import { proyectosParaReunionParticular } from '../../lib/transcripcion.js';
import {
  camposReunionAgendada, LIMITE_PUNTO, LIMITE_PUNTOS, puntosLimpios, proyectosDeAgendada, vinculoParaGuardar, vinculosDeProyecto, esVinculo,
} from '../../lib/reuniones-agendadas.js';
import ProyectosDeReunion from '../../components/ProyectosDeReunion.jsx';
import { renderOpcionTarjeta } from '../../components/OpcionTarjeta.jsx';
import AppDialogHeader from '../../components/AppDialogHeader.jsx';
import AppDateField from '../../components/AppDateField.jsx';
import CrucesDeHorario from '../../components/CrucesDeHorario.jsx';
import SelectorHora from '../../components/SelectorHora.jsx';
import { cambiosDelFormulario } from '../../lib/cambios-del-formulario.js';
import { finTrasInicio } from '../../lib/selector-hora.js';
import { Avatar } from '../../components/ui.jsx';
import { IconAgregar, IconCerrar, IconOrdenAsc, IconOrdenDesc } from '../../lib/icons.js';
import InvitacionGoogle, { invitacionInicial, sincronizarConGoogle, useGoogleCalendar } from '../../components/InvitacionGoogle.jsx';

let secuencia = 0;
const nuevoPunto = (titulo = '') => ({ id: `p${Date.now().toString(36)}${(secuencia += 1)}`, titulo });

// Una reunión ya agendada, como la usa este formulario.
const datosDeReunion = (evento) => ({
  titulo: evento.titulo, contraparte: evento.reunionParticular?.contraparte ?? '', fecha: evento.fecha, horaInicio: evento.horaInicio, horaFin: evento.horaFin,
  proyectoId: evento.proyectoId, proyectoIds: proyectosDeAgendada(evento), responsableIds: evento.responsableIds, enlace: evento.enlace,
  agenda: evento.reunionParticular?.agenda ?? [], vinculo: evento.reunionParticular?.vinculo ?? null,
});

export default function AgendarReunion({ data, mutate, evento = null, propuesta = null, onCerrar, restoreFocusRef = null }) {
  const toast = useToast();
  const personas = useMemo(() => responsablesActivos(data), [data]);
  const proyectos = useMemo(() => proyectosParaReunionParticular(data), [data]);
  const previa = evento?.reunionParticular ?? null;
  const vinculoPrevio = previa?.vinculo ?? null;
  const [titulo, setTitulo] = useState((evento ?? propuesta)?.titulo ?? '');
  const [contraparte, setContraparte] = useState((previa ?? propuesta)?.contraparte ?? '');
  const [fecha, setFecha] = useState((evento ?? propuesta)?.fecha ?? hoyISO());
  const [horaInicio, setHoraInicio] = useState((evento ?? propuesta)?.horaInicio ?? '10:00');
  const [horaFin, setHoraFin] = useState((evento ?? propuesta)?.horaFin ?? '11:00');
  // De qué proyectos se habla; el primero es el del entregable o compromiso.
  const [proyectoIds, setProyectoIds] = useState(() => (evento ? proyectosDeAgendada(evento) : propuesta?.proyectoId ? [propuesta.proyectoId] : proyectos.length === 1 ? [proyectos[0].id] : []));
  const proyectoId = proyectoIds[0] ?? null;
  const opcionesVinculo = useMemo(() => vinculosDeProyecto(data, proyectoId, proyectoId === evento?.proyectoId ? vinculoPrevio : null), [data, proyectoId, evento?.proyectoId, vinculoPrevio]);
  const [vinculoValor, setVinculoValor] = useState(() => opcionesVinculo.find((opcion) => esVinculo(opcion, vinculoPrevio))?.value ?? null);
  const [enlace, setEnlace] = useState(evento?.enlace ?? '');
  const [responsableIds, setResponsableIds] = useState((evento ?? propuesta)?.responsableIds ?? []);
  const [puntos, setPuntos] = useState(() => (previa?.agenda?.length ? previa.agenda.map((punto) => ({ ...punto })) : [nuevoPunto()]));
  const refsPuntos = useRef(new Map());
  // Invitación por Google Calendar (y Meet): ver InvitacionGoogle.jsx.
  const google = useGoogleCalendar();
  const [invitacion, setInvitacion] = useState(() => invitacionInicial(evento));
  const [enviando, setEnviando] = useState(false);
  const [errorGoogle, setErrorGoogle] = useState(null);
  // Una reunión nueva sale con la invitación marcada si Calendar está conectado.
  const conectado = Boolean(google?.conectado);
  useEffect(() => {
    if (conectado && !evento) setInvitacion((actual) => ({ ...actual, invitar: true }));
  }, [conectado, evento]);

  // El punto por enfocar se enfoca apenas existe, antes de la siguiente tecla.
  const [porEnfocar, setPorEnfocar] = useState(null);
  useLayoutEffect(() => {
    if (!porEnfocar) return;
    refsPuntos.current.get(porEnfocar)?.focus();
    setPorEnfocar(null);
  }, [porEnfocar, puntos]);
  const enfocar = setPorEnfocar;
  const cambiarPunto = (id, valor) => setPuntos((actual) => actual.map((punto) => (punto.id === id ? { ...punto, titulo: valor } : punto)));
  const agregarPunto = (despuesDe = null) => {
    if (puntos.length >= LIMITE_PUNTOS) return;
    const punto = nuevoPunto();
    setPuntos((actual) => {
      const indice = despuesDe ? actual.findIndex((item) => item.id === despuesDe) : actual.length - 1;
      return [...actual.slice(0, indice + 1), punto, ...actual.slice(indice + 1)];
    });
    enfocar(punto.id);
  };
  const quitarPunto = (id) => {
    const indice = puntos.findIndex((punto) => punto.id === id);
    const restantes = puntos.filter((punto) => punto.id !== id);
    setPuntos(restantes.length ? restantes : [nuevoPunto()]);
    const vecino = restantes[Math.max(0, indice - 1)];
    if (vecino) enfocar(vecino.id);
  };
  const moverPunto = (id, paso) => setPuntos((actual) => {
    const indice = actual.findIndex((punto) => punto.id === id);
    const destino = indice + paso;
    if (indice < 0 || destino < 0 || destino >= actual.length) return actual;
    const copia = [...actual];
    [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
    return copia;
  });

  const alternarPersona = (id) => setResponsableIds((actual) => (
    actual.includes(id) ? actual.filter((item) => item !== id) : [...actual, id]
  ));

  const agenda = puntosLimpios(puntos);
  const escrito = {
    titulo, contraparte, fecha, horaInicio, horaFin, proyectoId, proyectoIds, responsableIds, enlace, agenda,
    vinculo: vinculoParaGuardar(opcionesVinculo.find((opcion) => opcion.value === vinculoValor)),
  };
  const [alAbrir] = useState(escrito);
  const conflictos = useMemo(() => calcularConflictosParaEvento(data, { id: evento?.id, titulo, fecha, horaInicio, horaFin, responsableIds }), [data, evento?.id, titulo, fecha, horaInicio, horaFin, responsableIds]);
  const horarioValido = Boolean(horaInicio && horaFin && horaFin > horaInicio);
  const tituloValido = titulo.trim().length > 0;
  const valido = tituloValido && Boolean(fecha) && horarioValido && Boolean(proyectoId) && agenda.length > 0;
  const faltaParaAgendar = !tituloValido
    ? 'Escribe el título de la reunión'
    : !proyectoId
      ? 'Selecciona el proyecto del que se habla'
      : !horarioValido
        ? 'La hora de fin debe ser posterior al inicio'
        : agenda.length === 0
          ? 'Escribe al menos un punto de agenda'
          : `${agenda.length} ${agenda.length === 1 ? 'punto' : 'puntos'} de agenda para el ${fmtLargo(fecha)}`;

  const guardar = async ({ sinGoogle = false } = {}) => {
    if (!valido || enviando) return;
    // Lo cambiado aquí sobre la reunión como está ahora, por si otra persona la
    // corrigió con la ventana abierta.
    const actual = evento && (data.eventos.find((e) => e.id === evento.id) ?? evento);
    const campos = camposReunionAgendada(actual ? { ...datosDeReunion(actual), ...cambiosDelFormulario({ ...escrito, antes: alAbrir, ahora: actual }) } : escrito);
    // Primero Google: si no se pudo enviar la invitación, el diálogo sigue
    // abierto con el motivo y la opción de agendar sin ella.
    let deGoogle = {};
    if (!sinGoogle) {
      setEnviando(true);
      setErrorGoogle(null);
      try {
        deGoogle = await sincronizarConGoogle({ data, campos, evento: actual, invitacion, conectado: Boolean(google?.conectado) });
      } catch (e) {
        setErrorGoogle(e.message || 'Google Calendar no respondió.');
        setEnviando(false);
        return;
      }
      setEnviando(false);
    }
    Object.assign(campos, deGoogle);
    const invitada = Boolean(deGoogle.google?.eventoId) && !evento?.google?.eventoId;
    if (evento) {
      mutate(mut.updEvento(evento.id, {
        ...campos,
        ubicacion: actual.ubicacion ?? '',
        reunionParticular: { ...campos.reunionParticular, reunionId: actual.reunionParticular?.reunionId ?? null },
      }));
      toast({ body: invitada || (deGoogle.google && evento.google) ? 'Se actualizó la reunión y Google avisó a los invitados.' : 'Se actualizó la reunión agendada.', uniqueID: 'reunion-agendada' });
    } else {
      mutate(mut.addEvento(campos));
      toast({
        body: invitada
          ? `Reunión agendada para el ${fmtLargo(fecha)}. Google envió la invitación a ${deGoogle.google.invitados.length} ${deGoogle.google.invitados.length === 1 ? 'persona' : 'personas'}.`
          : `Reunión agendada para el ${fmtLargo(fecha)}. Ábrela desde Reuniones cuando empiece.`,
        uniqueID: 'reunion-agendada',
      });
    }
    onCerrar();
  };

  const entregables = opcionesVinculo.filter((opcion) => opcion.clase === 'entregable');
  const compromisos = opcionesVinculo.filter((opcion) => opcion.clase === 'compromiso');
  const seccionesVinculo = [
    entregables.length && { type: 'section', title: 'Entregables', options: entregables },
    compromisos.length && { type: 'section', title: 'Compromisos abiertos', options: compromisos },
  ].filter(Boolean);

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => !open && onCerrar()}
      purpose="form"
      width="var(--dialog-width-import)"
      maxHeight="calc(100vh - var(--space-8))"
    >
      <AppDialogHeader
        title={evento ? 'Editar reunión agendada' : 'Agendar reunión'}
        onClose={onCerrar}
        restoreFocusRef={restoreFocusRef}
      />
      <form className="astryx-dialog-cuerpo agendar-form" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
        <div className="agendar-meta">
          <div className="field">
            <label htmlFor="agendar-titulo">Título de la reunión</label>
            <input
              id="agendar-titulo" className="input" value={titulo} maxLength={160} autoFocus
              placeholder="Revisión del informe"
              onChange={(e) => setTitulo(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="agendar-contraparte">Con quién</label>
            <input
              id="agendar-contraparte" className="input" value={contraparte} maxLength={160}
              placeholder="Institución o equipo externo"
              onChange={(e) => setContraparte(e.target.value)}
            />
          </div>
        </div>

        <div className="estatus-programar-horario">
          <AppDateField label="Fecha" value={fecha} onChange={(valor) => setFecha(valor || hoyISO())} />
          <div className="field">
            <label htmlFor="agendar-inicio">Inicio</label>
            <SelectorHora id="agendar-inicio" etiqueta="Inicio" valor={horaInicio || null}
              invalido={!horarioValido} onCambio={(v) => { setHoraInicio(v ?? ''); setHoraFin(finTrasInicio({ horaInicio, horaFin }, v)); }} />
          </div>
          <div className="field">
            <label htmlFor="agendar-fin">Fin</label>
            <SelectorHora id="agendar-fin" etiqueta="Fin" valor={horaFin || null} min={horaInicio || null}
              invalido={!horarioValido} onCambio={(v) => setHoraFin(v ?? '')} />
          </div>
        </div>
        {!horarioValido && (
          <small className="estatus-programar-alerta" role="alert">La hora de fin debe ser posterior al inicio.</small>
        )}

        <CrucesDeHorario data={data} conflictos={conflictos} eventoId={evento?.id} feriado={feriadoDe(data, fecha)} />

        <div className="agendar-vinculo">
          <ProyectosDeReunion proyectos={proyectos} elegidos={proyectoIds}
            alCambiar={(ids) => { if (ids[0] !== proyectoId) setVinculoValor(null); setProyectoIds(ids); }} />
          <Selector
            label="Entregable o compromiso (opcional)"
            hasClear
            placeholder={!proyectoId
              ? 'Primero selecciona el proyecto'
              : seccionesVinculo.length ? 'Selecciona el entregable o compromiso' : 'Este proyecto no tiene pendientes'}
            isDisabled={!proyectoId || seccionesVinculo.length === 0}
            options={seccionesVinculo}
            renderOption={renderOpcionTarjeta}
            value={vinculoValor ?? undefined}
            onChange={(valor) => setVinculoValor(valor ?? null)}
          />
        </div>

        <fieldset className="agendar-agenda">
          <legend>
            Puntos de agenda <span className="tnum">({agenda.length} de {LIMITE_PUNTOS})</span>
          </legend>
          <ol>
            {puntos.map((punto, indice) => (
              <li key={punto.id}>
                <span className="agendar-punto-n tnum" aria-hidden="true">{indice + 1}</span>
                <input
                  ref={(nodo) => { if (nodo) refsPuntos.current.set(punto.id, nodo); else refsPuntos.current.delete(punto.id); }}
                  className="input"
                  value={punto.titulo}
                  maxLength={LIMITE_PUNTO}
                  aria-label={`Punto de agenda ${indice + 1}`}
                  placeholder={indice === 0 ? 'Por ejemplo: Alcance del estudio' : 'Siguiente tema'}
                  onChange={(e) => cambiarPunto(punto.id, e.target.value)}
                  onKeyDown={(e) => {
                    // Enter pasa al siguiente punto; Retroceso en un punto vacío lo quita.
                    if (e.key === 'Enter') { e.preventDefault(); if (punto.titulo.trim()) agregarPunto(punto.id); }
                    else if (e.key === 'Backspace' && !punto.titulo && puntos.length > 1) { e.preventDefault(); quitarPunto(punto.id); }
                    else if (e.altKey && e.key === 'ArrowUp') { e.preventDefault(); moverPunto(punto.id, -1); }
                    else if (e.altKey && e.key === 'ArrowDown') { e.preventDefault(); moverPunto(punto.id, 1); }
                  }}
                />
                <span className="agendar-punto-acciones">
                  <button type="button" className="particular-btn is-icono" disabled={indice === 0}
                    aria-label={`Subir el punto ${indice + 1}`} title="Subir (Alt + ↑)" onClick={() => moverPunto(punto.id, -1)}>
                    <IconOrdenAsc aria-hidden="true" />
                  </button>
                  <button type="button" className="particular-btn is-icono" disabled={indice === puntos.length - 1}
                    aria-label={`Bajar el punto ${indice + 1}`} title="Bajar (Alt + ↓)" onClick={() => moverPunto(punto.id, 1)}>
                    <IconOrdenDesc aria-hidden="true" />
                  </button>
                  <button type="button" className="particular-btn is-icono" title="Quitar" aria-label={`Quitar el punto ${indice + 1}`}
                    disabled={puntos.length === 1 && !punto.titulo} onClick={() => quitarPunto(punto.id)}>
                    <IconCerrar aria-hidden="true" />
                  </button>
                </span>
              </li>
            ))}
          </ol>
          <button type="button" className="btn-ghost agendar-agregar" disabled={puntos.length >= LIMITE_PUNTOS}
            onClick={() => agregarPunto()}>
            <IconAgregar aria-hidden="true" /> Agregar punto
          </button>
        </fieldset>

        <div className="field">
          <label htmlFor="agendar-enlace">Enlace de la videollamada <span className="agendar-opcional">(opcional)</span></label>
          <input id="agendar-enlace" className="input" type="url" value={enlace} placeholder="https://"
            onChange={(e) => setEnlace(e.target.value)} />
        </div>

        <fieldset className="estatus-participantes">
          <legend>
            Del equipo <span className="tnum">({responsableIds.length} de {personas.length})</span>
          </legend>
          <div>
            {personas.map((persona) => {
              const marcado = responsableIds.includes(persona.id);
              return (
                <label key={persona.id} className={marcado ? 'is-checked' : ''}>
                  <input type="checkbox" checked={marcado} onChange={() => alternarPersona(persona.id)} />
                  <Avatar resp={persona} />
                  <span>{persona.nombre}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <InvitacionGoogle
          data={data}
          estado={google}
          valor={invitacion}
          onCambio={setInvitacion}
          responsableIds={responsableIds}
          borrador={camposReunionAgendada({ titulo, contraparte, fecha, horaInicio, horaFin, proyectoId, responsableIds, enlace, agenda })}
          googlePrevio={evento?.google ?? null}
          idBase="agendar-invitacion"
        />
        {errorGoogle && (
          <div className="agendar-error-google" role="alert">
            <span>No se pudo enviar la invitación: {errorGoogle}</span>
            <Button label="Agendar sin invitación" variant="ghost" size="sm" onClick={() => guardar({ sinGoogle: true })} />
          </div>
        )}

        <div className="dialog-actions reunion-actions">
          <span className="reunion-resumen" id="agendar-resumen">{faltaParaAgendar}</span>
          <Button label="Cancelar" variant="ghost" onClick={onCerrar} />
          <Button
            label={enviando ? 'Enviando a Google…' : evento ? 'Guardar cambios' : 'Agendar reunión'}
            variant="primary"
            isDisabled={!valido || enviando}
            {...(!valido ? { 'aria-describedby': 'agendar-resumen', title: faltaParaAgendar } : {})}
            onClick={() => guardar()}
          />
        </div>
      </form>
    </Dialog>
  );
}
