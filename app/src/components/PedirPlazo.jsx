// Pedir más plazo (M24, 23 dic): los tres días hábiles siguientes de un
// toque, u otra fecha, y qué más se entrega ese día. La fecha no cambia
// hasta que coordinación acepta. Se usa en la tarea y en el producto.
import { useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import AppDateField from './AppDateField.jsx';
import { fmtCorto, feriadosSet } from '../lib/domain.js';
import { fechaCorta } from '../lib/selector-fecha.js';
import { diasParaPedir, tambienEseDia } from '../lib/pedidos-de-plazo.js';
import { productoEsDe, proyectosEnMarcha } from '../lib/que-te-toca.js';
import './plazo-devolucion.css';
import './pedir-plazo.css';

// `pieza`: { tipo, id, fecha }. `onEnviar({ fecha, motivo })`.
export function PedirPlazo({ data, personaId, pieza, salvo = [], hoy, ocupado = false, etiqueta = 'Nueva fecha', onEnviar, onCancelar }) {
  const [fecha, setFecha] = useState('');
  const [motivo, setMotivo] = useState('');
  const dias = useMemo(() => diasParaPedir(pieza.fecha, hoy, feriadosSet(data)), [data, pieza.fecha, hoy]);
  const ademas = useMemo(() => (fecha ? tambienEseDia(data, personaId, fecha, {
    proyectos: proyectosEnMarcha(data), esSuyo: (e) => productoEsDe(data, e, personaId), salvo: [`${pieza.tipo}:${pieza.id}`, ...salvo],
  }) : []), [data, personaId, fecha, pieza, salvo]);
  return (
    <form className="pedir-plazo" aria-label="Pedir más plazo" onSubmit={(e) => { e.preventDefault(); if (fecha && !ocupado) onEnviar({ fecha, motivo: motivo.trim() }); }}>
      <span className="micro-label">{etiqueta}</span>
      <div className="pedir-plazo-dias" role="radiogroup" aria-label={etiqueta}>
        {dias.map((dia) => (
          <button key={dia} type="button" role="radio" aria-checked={fecha === dia} className="plazo-devolucion-atajo" onClick={() => setFecha(dia)}>
            <strong className="tnum">{fechaCorta(dia, hoy)}</strong>
          </button>
        ))}
      </div>
      <AppDateField label="Otro día" value={dias.includes(fecha) ? '' : fecha} min={hoy} onChange={(v) => setFecha(v ?? '')} />
      {ademas.length > 0 && <p className="acciones-equipo-ayuda">Ese día también se entrega: {ademas.join(', ')}</p>}
      <TextInput label="Motivo (opcional)" value={motivo} onChange={setMotivo} maxLength={200} />
      <div className="acciones-equipo-botones">
        <Button label="Enviar pedido" type="submit" variant="primary" size="sm" isLoading={ocupado} isDisabled={ocupado || !fecha} />
        <Button label="Cancelar" type="button" variant="ghost" size="sm" isDisabled={ocupado} onClick={onCancelar} />
      </div>
    </form>
  );
}

// «Pedido para el 28 dic» o, si no se aceptó, la fecha que sigue valiendo.
export const textoDelPedido = (pedido, fechaActual) => (pedido.estado === 'pendiente'
  ? `Pedido para el ${fmtCorto(pedido.fecha)}, sin respuesta`
  : pedido.estado === 'cumplido' ? `Pedido atendido: quedó para el ${fmtCorto(pedido.quedo)}`
  : `Sigue para el ${fmtCorto(fechaActual ?? pedido.antes ?? pedido.fecha)}${pedido.respuesta ? `: ${pedido.respuesta}` : ''}`);
