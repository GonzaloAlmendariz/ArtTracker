// Lo que lleva un mensaje de «/recordar» (21 dic) debajo del texto:
//   · a quien se le recuerda: lo suyo y para cuándo, con un solo botón,
//     «Confirmo»; después, «Confirmaste 10:42»
//   · a los demás (quien lo mandó incluido): quién confirmó y quién aún no
import { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { IconActual, IconRecordatorio } from '../../lib/icons.js';
import { hoyISO } from '../../lib/domain.js';
import { horaDeMensaje } from '../../lib/chat.js';
import { itemsDe, paraCuando } from '../../lib/chat-recordar.js';
import { claveDeAvatar } from '../../lib/avatar-pixeles.js';
import Avatar from './Avatar.jsx';

export function EtiquetaRecordatorio() {
  return (
    <span className="chat-recordatorio-etiqueta">
      <IconRecordatorio size={12} aria-hidden="true" />
      Recordatorio
    </span>
  );
}

const nombreDe = (id, estado) => (estado?.yo?.personaId === id
  ? estado.yo.nombre ?? 'Tú'
  : (estado?.personas ?? []).find((p) => p.id === id)?.nombre ?? 'Alguien del equipo');
const primerNombre = (nombre) => String(nombre ?? '').split(/\s+/)[0];

// Completa: el mensaje ya no repite las entregas en el texto.
const lista = new Intl.ListFormat('es', { type: 'conjunction' });
// «Vence mañana», «Venció el 22 dic».
const vence = (fecha, hoy) => paraCuando(fecha, hoy).replace(/^para/, fecha < hoy ? 'Venció' : 'Vence');
const todas = (nombres) => lista.format(nombres);

export default function RecordatorioMensaje({ recordatorio, estado, onConfirmar }) {
  const [enviando, setEnviando] = useState(false);
  const yo = estado?.yo?.personaId ?? null;
  const confirmaron = recordatorio?.confirmaron ?? {};
  const para = recordatorio?.para ?? [];
  const hoy = hoyISO();

  if (yo && para.includes(yo)) {
    const mios = itemsDe(recordatorio, yo);
    const nombres = todas(mios.map((i) => i.nombre).filter(Boolean));
    const fecha = mios.map((i) => i.fecha).filter(Boolean).sort()[0];
    return (
      <div className="chat-recordatorio-mio" data-confirmado={confirmaron[yo] ? '' : undefined}>
        <span className="chat-recordatorio-que">
          <strong>Te toca</strong>
          {nombres && <span>{nombres}</span>}
          {fecha && <span className="tnum">{vence(fecha, hoy)}</span>}
        </span>
        {confirmaron[yo]
          ? <span className="chat-recordatorio-ok"><IconActual size={13} aria-hidden="true" />Confirmaste <time className="tnum" dateTime={confirmaron[yo]}>{horaDeMensaje(confirmaron[yo])}</time></span>
          : (
            <Button
              label="Confirmo"
              size="sm"
              variant="primary"
              isLoading={enviando}
              onClick={async () => { setEnviando(true); await onConfirmar?.(); setEnviando(false); }}
            />
          )}
      </div>
    );
  }

  const listos = para.filter((id) => confirmaron[id]);
  return (
    <div className="chat-recordatorio-estado">
      <ul>
        {para.map((id) => {
          const suyos = itemsDe(recordatorio, id);
          const nombres = todas(suyos.map((i) => i.nombre).filter(Boolean));
          const fecha = suyos.map((i) => i.fecha).filter(Boolean).sort()[0];
          return (
            <li key={id} data-confirmado={confirmaron[id] ? '' : undefined}>
              <Avatar nombre={nombreDe(id, estado)} clave={claveDeAvatar({ autorId: id })} tamano="chica" />
              <span className="chat-recordatorio-quien">
                <strong>{primerNombre(nombreDe(id, estado))}</strong>
                {nombres && <span>{nombres}</span>}
                {fecha && <span className="tnum">{vence(fecha, hoy)}</span>}
              </span>
              {confirmaron[id]
                ? <span className="chat-recordatorio-ok"><IconActual size={13} aria-hidden="true" /><time className="tnum" dateTime={confirmaron[id]}>{horaDeMensaje(confirmaron[id])}</time><span className="sr-only">Confirmó</span></span>
                : <span className="chat-recordatorio-falta">Sin confirmar</span>}
            </li>
          );
        })}
      </ul>
      {para.length > 2 && <span className="chat-recordatorio-cuenta tnum">{listos.length === para.length ? 'Confirmaron todos' : `Confirmaron ${listos.length} de ${para.length}`}</span>}
    </div>
  );
}
