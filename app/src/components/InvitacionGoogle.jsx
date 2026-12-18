// Invitación por Google Calendar (y Meet) para una reunión: el bloque que va
// en «Agendar reunión» y en el formulario de eventos del calendario.
//
// Con Google Calendar conectado (web, Ajustes › Accesos): casilla «Enviar
// invitación por Google Calendar», casilla «Crear enlace de Meet» y «Otros
// invitados». Al guardar, `sincronizarConGoogle` crea o actualiza el evento en
// Google y Google envía las invitaciones.
// Sin conexión (o en escritorio): «Abrir en Google Calendar» abre el evento ya
// lleno con los invitados; la persona lo guarda allá.
import { useEffect, useState } from 'react';
import {
  cancelarEnGoogleCalendar, enlaceNuevoEnGoogleCalendar, enviarAGoogleCalendar, estadoGoogleCalendar,
  invitadosDeReunion, leerCorreos, marcaGoogle,
} from '../lib/google-calendar.js';
import { IconEnlaceExterno, IconVideollamada } from '../lib/icons.js';
import { abrirEnlace } from './ui.jsx';
import './invitacion-google.css';

const esMeet = (enlace) => /^https:\/\/meet\.google\.com\//i.test(String(enlace ?? '').trim());

// Estado de la conexión, una vez por diálogo.
export function useGoogleCalendar() {
  const [estado, setEstado] = useState(null);
  useEffect(() => {
    let vivo = true;
    estadoGoogleCalendar().then((r) => { if (vivo) setEstado(r); });
    return () => { vivo = false; };
  }, []);
  return estado;
}

// Valor inicial del bloque a partir del evento guardado.
export function invitacionInicial(evento) {
  const google = evento?.google ?? null;
  return {
    invitar: Boolean(google?.eventoId),
    crearMeet: google ? Boolean(google.conMeet) : !String(evento?.enlace ?? '').trim(),
    otros: (evento?.invitadosExternos ?? []).join(', '),
  };
}

// Al guardar: crea, actualiza o cancela en Google según la casilla.
// Devuelve lo que hay que sumar al evento ({ google, invitadosExternos, enlace? }).
export async function sincronizarConGoogle({ data, campos, evento = null, invitacion, conectado }) {
  const previo = evento?.google?.eventoId ? evento.google : null;
  const otros = leerCorreos(invitacion?.otros).validos;
  const extra = { invitadosExternos: otros };
  if (!conectado) return extra;
  if (!invitacion?.invitar) {
    if (previo) {
      await cancelarEnGoogleCalendar(previo.eventoId);
      return { ...extra, google: null };
    }
    return extra;
  }
  const { correos } = invitadosDeReunion(data, { responsableIds: campos.responsableIds, otros });
  const enlacePropio = String(campos.enlace ?? '').trim();
  const crearMeet = Boolean(invitacion.crearMeet) && (!enlacePropio || (previo?.conMeet && esMeet(enlacePropio)));
  const r = await enviarAGoogleCalendar({ ...campos, id: evento?.id ?? null }, { invitados: correos, crearMeet, googleId: previo?.eventoId ?? null });
  return {
    ...extra,
    google: marcaGoogle(r),
    ...(r.enlaceMeet ? { enlace: r.enlaceMeet } : (previo?.conMeet && !crearMeet && esMeet(enlacePropio) ? { enlace: '' } : {})),
  };
}

export default function InvitacionGoogle({
  data, estado, valor, onCambio, responsableIds = [], borrador, googlePrevio = null, idBase = 'invitacion',
}) {
  const set = (clave, v) => onCambio({ ...valor, [clave]: v });
  const { validos, invalidos } = leerCorreos(valor.otros);
  const { correos, sinCorreo } = invitadosDeReunion(data, { responsableIds, otros: validos });
  const enlacePropio = String(borrador?.enlace ?? '').trim();
  const meetPropio = Boolean(googlePrevio?.conMeet && esMeet(enlacePropio));
  const meetBloqueado = Boolean(enlacePropio) && !meetPropio;
  const conectado = Boolean(estado?.conectado);

  const destinatarios = correos.length
    ? `Google enviará la invitación a ${correos.join(', ')}.`
    : 'Elige a alguien del equipo con correo o escribe un correo para enviar la invitación.';
  const avisoSinCorreo = sinCorreo.length
    ? `${sinCorreo.map((p) => p.nombre).join(', ')} no ${sinCorreo.length === 1 ? 'tiene' : 'tienen'} correo en Equipo; no ${sinCorreo.length === 1 ? 'recibirá' : 'recibirán'} invitación.`
    : null;

  const listoParaAbrir = Boolean(borrador?.fecha && String(borrador?.titulo ?? '').trim());
  const abrirEnGoogle = () => {
    const url = enlaceNuevoEnGoogleCalendar(borrador, { invitados: correos });
    if (url) abrirEnlace(url);
  };

  return (
    <fieldset className="invitacion-google">
      <legend>Invitación</legend>
      {conectado ? (
        <>
          <label className="invitacion-casilla">
            <input type="checkbox" checked={valor.invitar} onChange={(e) => set('invitar', e.target.checked)} />
            <span>
              <strong>{googlePrevio?.eventoId ? 'Invitación enviada por Google Calendar' : 'Enviar invitación por Google Calendar'}</strong>
              <small>
                {googlePrevio?.eventoId && !valor.invitar
                  ? 'Al guardar, se cancela el evento en Google y se avisa a los invitados.'
                  : `Desde ${estado.cuenta ?? 'tu cuenta'}. Si cambias la fecha o la hora, Google les avisa.`}
              </small>
            </span>
          </label>
          {valor.invitar && (
            <>
              <label className={`invitacion-casilla${meetBloqueado ? ' is-bloqueada' : ''}`}>
                <input type="checkbox" checked={valor.crearMeet && !meetBloqueado} disabled={meetBloqueado}
                  onChange={(e) => set('crearMeet', e.target.checked)} />
                <span>
                  <strong><IconVideollamada aria-hidden="true" /> {meetPropio ? 'Con enlace de Meet' : 'Crear enlace de Meet'}</strong>
                  <small>{meetBloqueado ? 'Ya escribiste un enlace de videollamada; va en la invitación.' : meetPropio ? enlacePropio : 'Google crea la videollamada y la pone en la invitación y aquí.'}</small>
                </span>
              </label>
              <div className="field">
                <label htmlFor={`${idBase}-otros`}>Otros invitados <span className="agendar-opcional">(correos, opcional)</span></label>
                <input id={`${idBase}-otros`} className="input" type="text" inputMode="email" autoComplete="off"
                  value={valor.otros} placeholder="persona@institucion.org, otra@institucion.org"
                  aria-invalid={invalidos.length > 0 || undefined}
                  aria-describedby={`${idBase}-destinatarios`}
                  onChange={(e) => set('otros', e.target.value)} />
              </div>
              <p id={`${idBase}-destinatarios`} className="invitacion-destinatarios" role="status">
                {invalidos.length > 0 && <span className="invitacion-alerta">No parece un correo: {invalidos.join(', ')}. </span>}
                {destinatarios}
                {avisoSinCorreo && <span className="invitacion-nota"> {avisoSinCorreo}</span>}
              </p>
            </>
          )}
        </>
      ) : (
        <div className="invitacion-sin-conexion">
          <p>
            {correos.length ? `Ábrela en Google Calendar con ${correos.length === 1 ? 'su invitado' : `sus ${correos.length} invitados`} ya puestos; al guardarla allá, Google envía la invitación.` : 'Ábrela en Google Calendar para enviar la invitación desde tu cuenta.'}
            {estado?.puedeConectar && ' Para que la app la envíe sola, conecta Google Calendar en Ajustes › Accesos.'}
            {avisoSinCorreo && <span className="invitacion-nota"> {avisoSinCorreo}</span>}
          </p>
          <button type="button" className="btn-ghost" disabled={!listoParaAbrir}
            title={listoParaAbrir ? undefined : 'Escribe el título y la fecha para abrirla en Google Calendar'} onClick={abrirEnGoogle}>
            Abrir en Google Calendar <IconEnlaceExterno aria-hidden="true" />
          </button>
        </div>
      )}
    </fieldset>
  );
}
