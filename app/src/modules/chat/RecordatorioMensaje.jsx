// Lo que lleva un mensaje de «/recordar» (21 dic) debajo del texto:
//   · a quien se le recuerda: lo suyo y para cuándo, con un solo botón,
//     «Confirmo»; después, «Confirmaste 10:42»
//   · a los demás (quien lo mandó incluido): quién confirmó y quién aún no
//   · a quien lo mandó, un día hábil antes: «Volver a avisar» a quien falta
// Lo que ya se envió al cliente dice "Enviada" y deja de pedir confirmación.
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { IconActual, IconRecordatorio } from '../../lib/icons.js';
import { faltanConfirmar, hastaElSiguienteHabil, textoDeFaltan, yaReavisado } from '../../lib/chat-para-mi.js';
import { feriadosSet, fmtCorto, hoyISO } from '../../lib/domain.js';
import { horaDeMensaje } from '../../lib/chat.js';
import { entregasDelPlan, itemsDe, paraCuando, recordatorioAlDia, todoEnviado } from '../../lib/chat-recordar.js';
import { useStore } from '../../lib/store.jsx';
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

// Lo de una persona: qué falta, para cuándo y, si la fecha se escribió a mano,
// la del plan al lado.
function LoSuyo({ items, hoy }) {
  const faltan = items.filter((i) => !i.enviada);
  const enviadas = items.filter((i) => i.enviada && !i.terminada && i.nombre);
  const terminadas = items.filter((i) => i.terminada && i.nombre);
  const proxima = faltan.filter((i) => i.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  const nombres = (faltan.length ? faltan : items).map((i) => i.nombre).filter(Boolean);
  return (
    <>
      {nombres.length > 0 && <span>{todas(nombres)}</span>}
      {proxima && <span className="tnum">{vence(proxima.fecha, hoy)}{proxima.enPlan ? `. En el plan, ${fmtCorto(proxima.enPlan)}` : ''}</span>}
      {faltan.length > 0 && enviadas.length > 0 && <span>Ya se envió: {todas(enviadas.map((i) => i.nombre))}</span>}
      {faltan.length > 0 && terminadas.length > 0 && <span>Ya se terminó: {todas(terminadas.map((i) => i.nombre))}</span>}
    </>
  );
}

// Una entrega se envía; un paso del plan se termina.
const Enviada = ({ items }) => {
  const terminadas = items.filter((i) => i.terminada).length;
  const palabra = !terminadas ? 'Enviada' : terminadas === items.length ? 'Terminada' : 'Lista';
  return <span className="chat-recordatorio-enviada"><IconActual size={13} aria-hidden="true" />{palabra}{items.length > 1 ? 's' : ''}</span>;
};

export default function RecordatorioMensaje({ mensaje, estado, onConfirmar, onReavisar = null }) {
  const { recordatorio: guardado, texto } = mensaje;
  const [enviando, setEnviando] = useState(false);
  const [avisando, setAvisando] = useState(false);
  const { data } = useStore();
  const recordatorio = useMemo(() => recordatorioAlDia({ recordatorio: guardado, texto }, entregasDelPlan(data)), [guardado, texto, data]);
  const yo = estado?.yo?.personaId ?? null;
  const confirmaron = recordatorio?.confirmaron ?? {};
  const para = recordatorio?.para ?? [];
  const hoy = hoyISO();
  // Quien ya envió lo suyo no tiene nada que confirmar.
  const porConfirmar = para.filter((id) => !todoEnviado(recordatorio, id));
  const listos = porConfirmar.filter((id) => confirmaron[id]);
  const reavisado = onReavisar && yaReavisado(recordatorio, hoy);
  const faltan = onReavisar && !reavisado ? faltanConfirmar({ ...mensaje, recordatorio }, { dia: hoy, hasta: hastaElSiguienteHabil(hoy, feriadosSet(data)) }) : [];
  const volverAAvisar = (
    <>
      {faltan.length > 0 && (
        <Button label="Volver a avisar" size="sm" variant="secondary" className="chat-recordatorio-reavisar" icon={<IconRecordatorio size={14} aria-hidden="true" />} isLoading={avisando}
          onClick={async () => { setAvisando(true); await onReavisar(); setAvisando(false); }} />
      )}
      {reavisado && listos.length < porConfirmar.length && <span className="chat-recordatorio-cuenta">Se volvió a avisar <time className="tnum" dateTime={recordatorio.reavisadoEn}>{horaDeMensaje(recordatorio.reavisadoEn)}</time></span>}
    </>
  );

  if (yo && para.includes(yo)) {
    const mios = itemsDe(recordatorio, yo);
    const enviado = todoEnviado(recordatorio, yo);
    return (
      <>
        <div className="chat-recordatorio-mio" data-confirmado={confirmaron[yo] || enviado ? '' : undefined}>
          <span className="chat-recordatorio-que">
            {!enviado && <strong>Te toca</strong>}
            <LoSuyo items={mios} hoy={hoy} />
          </span>
          {enviado ? <Enviada items={mios} /> : confirmaron[yo]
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
        {(faltan.length > 0 || (reavisado && listos.length < porConfirmar.length)) && (
          <div className="chat-recordatorio-otros">
            {faltan.length > 0 && <span className="chat-recordatorio-cuenta">{textoDeFaltan(faltan.map((id) => primerNombre(nombreDe(id, estado))))}</span>}
            {volverAAvisar}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="chat-recordatorio-estado">
      <ul>
        {para.map((id) => {
          const suyos = itemsDe(recordatorio, id);
          const enviado = todoEnviado(recordatorio, id);
          return (
            <li key={id} data-confirmado={confirmaron[id] || enviado ? '' : undefined}>
              <Avatar nombre={nombreDe(id, estado)} clave={claveDeAvatar({ autorId: id })} tamano="chica" />
              <span className="chat-recordatorio-quien">
                <strong>{primerNombre(nombreDe(id, estado))}</strong>
                <LoSuyo items={suyos} hoy={hoy} />
              </span>
              {enviado ? <Enviada items={suyos} /> : confirmaron[id]
                ? <span className="chat-recordatorio-ok"><IconActual size={13} aria-hidden="true" /><time className="tnum" dateTime={confirmaron[id]}>{horaDeMensaje(confirmaron[id])}</time><span className="sr-only">Confirmó</span></span>
                : <span className="chat-recordatorio-falta">Sin confirmar</span>}
            </li>
          );
        })}
      </ul>
      {porConfirmar.length > 2 && listos.length > 0 && <span className="chat-recordatorio-cuenta tnum">{listos.length === porConfirmar.length ? 'Confirmaron todos' : `Confirmaron ${listos.length} de ${porConfirmar.length}`}</span>}
      {volverAAvisar}
    </div>
  );
}
