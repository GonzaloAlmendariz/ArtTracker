// Dónde va lo que nace de una nota: una micro dentro de una macro del proyecto
// o una macro nueva en una fase. El mismo selector en «Revisar lo acordado» y
// en «Pasar al plan» del Reporte del día (dueño, 1 oct: «pueden volverse una
// macro o una micro dentro de una macro»).
import { useState } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import { useMontadoAlSalir } from '../lib/use-montado-al-salir.js';
import { fmtCorto } from '../lib/domain.js';
import { IconDesplegar } from '../lib/icons.js';
import './destino-del-plan.css';

export { ajusteDeDestino } from '../lib/destino-del-plan.js';

export function MenuDestino({ data, propuesta, onCambiar }) {
  const [abierto, setAbierto] = useState(false);
  const montado = useMontadoAlSalir(abierto);
  const proyecto = (data.proyectos ?? []).find((item) => item.id === propuesta.proyectoId);
  const macros = (data.macros ?? []).filter((item) => item.proyectoId === propuesta.proyectoId);
  const etapas = proyecto?.etapas ?? [];
  const esMicro = propuesta.tipo === 'micro';
  const macro = macros.find((item) => item.id === propuesta.macroId);
  const etapa = etapas.find((item) => item.id === propuesta.etapaId);
  const titulo = esMicro ? `Micro en ${macro?.nombre ?? 'una macro'}` : `Macro nueva en ${etapa?.nombre ?? 'una fase'}`;
  const elegir = (valor) => { onCambiar(valor); setAbierto(false); };
  return (
    <Popover
      isOpen={abierto}
      onOpenChange={setAbierto}
      placement="below"
      alignment="start"
      label={`Ubicación de ${propuesta.nombre} en el plan`}
      closeButtonLabel="Cerrar"
      className="acordado-destino-popover"
      content={montado ? (
        <div className="acordado-destino-menu">
          <p className="acordado-destino-cab">¿Dónde va "{propuesta.nombre}"?</p>
          {macros.length > 0 && (
            <>
              <p className="acordado-destino-grupo">Selecciona la macro donde irá la micro</p>
              {macros.map((item) => (
                <button key={item.id} type="button" className="acordado-opcion" aria-pressed={esMicro && item.id === propuesta.macroId} onClick={() => elegir(`macro:${item.id}`)}>
                  <i className="acordado-marca" data-tipo="macro" aria-hidden="true" />
                  <b>{item.nombre}</b>
                  {item.inicio && <span className="tnum">{fmtCorto(item.inicio)} al {fmtCorto(item.fin)}</span>}
                </button>
              ))}
            </>
          )}
          {etapas.length > 0 && (
            <>
              <p className="acordado-destino-grupo">{macros.length > 0 ? 'O selecciona la fase donde irá como macro' : 'Selecciona la fase donde irá como macro'}</p>
              {etapas.map((item) => (
                <button key={item.id} type="button" className="acordado-opcion" aria-pressed={!esMicro && item.id === propuesta.etapaId} onClick={() => elegir(`fase:${item.id}`)}>
                  <i className="acordado-marca" data-tipo="fase" aria-hidden="true" />
                  <b>{item.nombre}</b>
                  {item.inicio && <span className="tnum">{fmtCorto(item.inicio)} al {fmtCorto(item.fin)}</span>}
                </button>
              ))}
            </>
          )}
        </div>
      ) : <span />}
    >
      {(trigger) => (
        <button {...trigger} type="button" className="acordado-disparador" aria-label={`Ubicación en el plan: ${titulo}`}>
          <i className="acordado-marca" data-tipo={esMicro ? 'micro' : 'nueva'} aria-hidden="true" />
          <span className="acordado-disparador-texto"><b>{titulo}</b><span>{esMicro ? 'Un día' : 'Con su propio rango'}</span></span>
          <IconDesplegar className="acordado-chev" aria-hidden="true" />
        </button>
      )}
    </Popover>
  );
}
