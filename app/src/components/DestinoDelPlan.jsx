// Dónde va lo que nace de una nota: una micro dentro de una macro del proyecto
// o una macro nueva en una fase. El mismo selector en «Revisar lo acordado» y
// en «Pasar al plan» del Cierre del día (dueño, 1 oct: «pueden volverse una
// macro o una micro dentro de una macro»).
import { useState } from 'react';
import { Popover } from '@astryxdesign/core/Popover';
import { addDays, fmtCorto } from '../lib/domain.js';
import { acotar, acotarRango } from '../lib/selector-fecha.js';
import { fechaParaNuevaMicro } from '../lib/sugerencias-plan.js';
import { IconDesplegar } from '../lib/icons.js';
import './destino-del-plan.css';

export function MenuDestino({ data, propuesta, onCambiar }) {
  const [abierto, setAbierto] = useState(false);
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
      label={`Dónde va ${propuesta.nombre}`}
      closeButtonLabel="Cerrar"
      className="acordado-destino-popover"
      content={abierto ? (
        <div className="acordado-destino-menu">
          <p className="acordado-destino-cab">¿Dónde va «{propuesta.nombre}»?</p>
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
        <button {...trigger} type="button" className="acordado-disparador" aria-label={`Dónde va: ${titulo}`}>
          <i className="acordado-marca" data-tipo={esMicro ? 'micro' : 'nueva'} aria-hidden="true" />
          <span className="acordado-disparador-texto"><b>{titulo}</b><span>{esMicro ? 'Un día' : 'Con su propio rango'}</span></span>
          <IconDesplegar className="acordado-chev" aria-hidden="true" />
        </button>
      )}
    </Popover>
  );
}

export function ajusteDeDestino(data, propuesta, valor, hoy) {
  const [clase, id] = valor.split(':');
  if (clase === 'macro') {
    const destino = (data.macros ?? []).find((item) => item.id === id);
    const limite = destino?.inicio ? { inicio: destino.inicio, fin: destino.fin } : null;
    const dia = propuesta.sinFecha
      ? fechaParaNuevaMicro(destino, (data.micros ?? []).filter((item) => item.macroId === id), hoy) ?? acotar(propuesta.fin, limite)
      : acotar(propuesta.fin, limite);
    return { tipo: 'micro', macroId: id, etapaId: destino?.etapaId ?? null, dias: 1, inicio: dia, fin: dia };
  }
  const etapa = ((data.proyectos ?? []).find((item) => item.id === propuesta.proyectoId)?.etapas ?? []).find((item) => item.id === id);
  // Una micro que pasa a macro arranca con una semana de trabajo.
  const [a, b] = propuesta.inicio === propuesta.fin ? [propuesta.inicio, addDays(propuesta.inicio, 4)] : [propuesta.inicio, propuesta.fin];
  const [inicio, fin] = etapa?.inicio ? acotarRango(a, b, etapa) : [a, b];
  return { tipo: 'macro', macroId: null, etapaId: id || null, dias: null, inicio, fin };
}
