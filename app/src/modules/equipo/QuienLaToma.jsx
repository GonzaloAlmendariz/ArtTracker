// "¿Quién toma esta actividad?": para alguien con carga de más, hasta dos
// personas a las que les cabe. La primera viene marcada; Tab o el botón la
// confirman. Mientras se elige, el gráfico de al lado muestra cómo quedaría.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { useIrA } from '../../app/ir-a.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import IconoProyecto from '../../components/IconoProyecto.jsx';
import { AntesAhora } from '../../components/Piezas.jsx';
import { Avatar, IconButton } from '../../components/ui.jsx';
import { capacidadDisponibleDias } from '../../lib/capacity-planning.js';
import { desdeCuandoCuenta, fmtCorto, hoyISO } from '../../lib/domain.js';
import { IconAlerta, IconCerrar, IconSiguiente } from '../../lib/icons.js';
import { pasarA, quienLaToma } from '../../lib/quien-la-toma.js';
import { rutaActividad } from '../../lib/que-te-toca.js';
import { fmtDias } from './piezas-equipo.jsx';
import './quien-la-toma.css';

const dias = (n, uno = 'día libre', varios = 'días libres') => `${fmtDias(n)} ${n === 1 ? uno : varios}`;

// La cifra que sobra, como botón: abre la pregunta.
export function SobraBoton({ children, abierto, onClick }) {
  return (
    <button type="button" className="sobra-boton" aria-expanded={abierto} title="Ver quién puede tomar una actividad" onClick={onClick}>
      {children}<IconSiguiente aria-hidden="true" />
    </button>
  );
}

// `alPrever({ actividad, persona } | null)`: lo que el gráfico dibuja.
export default function QuienLaToma({ data, persona, semana, mutate, alPrever, onCerrar, sale = false }) {
  const toast = useToast();
  const irA = useIrA();
  const caja = useRef(null);
  const [vuelta, setVuelta] = useState(0);
  const [elegida, setElegida] = useState(0);
  const opciones = useMemo(() => quienLaToma(data, persona.id, { semana }), [data, persona.id, semana]);
  const actividad = opciones[vuelta % Math.max(1, opciones.length)] ?? null;
  const candidato = actividad?.candidatos[elegida] ?? actividad?.candidatos[0] ?? null;

  const clave = actividad && candidato ? `${actividad.id}:${candidato.persona.id}` : null;
  useEffect(() => {
    alPrever?.(clave && !sale ? { actividad, persona: candidato.persona } : null);
    return () => alPrever?.(null);
  }, [clave, sale]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    caja.current?.scrollIntoView({ block: 'nearest', behavior: quieto ? 'auto' : 'smooth' });
    (caja.current?.querySelector('[role="radio"][aria-checked="true"]') ?? caja.current?.querySelector('.toma-pie button, header button'))?.focus({ preventScroll: true });
  }, [vuelta]);

  const confirmar = () => {
    if (!candidato || sale) return;
    const capacidad = fmtDias(capacidadDisponibleDias(data, persona.id, semana, { desde: desdeCuandoCuenta(hoyISO()) }));
    aplicarConDeshacer({
      toast, mutate,
      cambio: pasarA(actividad, persona.id, candidato.persona.id, `Carga: ${persona.nombre} tenía ${fmtDias(actividad.tiene)} días de trabajo y ${capacidad} disponibles la semana del ${fmtCorto(semana)}`),
      mensaje: `"${actividad.nombre}" pasó a ${candidato.persona.nombre}`,
      uniqueID: 'quien-la-toma',
    });
    onCerrar();
  };
  const teclas = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCerrar(); return; }
    if (e.target.getAttribute?.('role') !== 'radio') return;
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); confirmar(); return; }
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    const otra = (elegida + 1) % actividad.candidatos.length;
    setElegida(otra);
    caja.current.querySelectorAll('[role="radio"]')[otra]?.focus();
  };

  return (
    <section ref={caja} className="panel fic-bloque toma" data-sale={sale ? '' : undefined} inert={sale || undefined} aria-label="Quién puede tomar una actividad" onKeyDown={teclas}>
      <header>
        <h2>{actividad ? <>¿Quién toma "{actividad.nombre}"?</> : 'Sin actividades para pasar'}</h2>
        <IconButton label="Cerrar" Icon={IconCerrar} onClick={onCerrar} />
      </header>
      {!actividad && <p className="fic-nada">Las actividades de esa semana ya empezaron.</p>}
      {actividad && (
        <div className="toma-cuerpo" key={actividad.id}>
          <p className="toma-de"><IconoProyecto proyecto={actividad.proyecto} size="micro" /><span>{actividad.proyecto.nombre}, {actividad.inicio === actividad.fin ? fmtCorto(actividad.inicio) : `${fmtCorto(actividad.inicio)} al ${fmtCorto(actividad.fin)}`}</span></p>
          {candidato ? (
            <>
              <div className="toma-opciones" role="radiogroup" aria-label="Personas con espacio">
                {actividad.candidatos.map((c, i) => {
                  const marcada = c === candidato;
                  return (
                    <button key={c.persona.id} type="button" role="radio" aria-checked={marcada} tabIndex={marcada ? 0 : -1} onClick={() => setElegida(i)}>
                      <Avatar resp={c.persona} title="" />
                      <span className="toma-quien">
                        <strong>{c.persona.nombre}</strong>
                        <small>{dias(c.libres)}{c.enProyecto && ', ya está en el proyecto'}</small>
                        {!c.enProyecto && <small className="toma-aviso"><IconAlerta aria-hidden="true" />No está en el proyecto</small>}
                        {c.sinTerminar > 0 && <small className="toma-aviso"><IconAlerta aria-hidden="true" />{c.sinTerminar} sin terminar</small>}
                      </span>
                      {marcada && <kbd aria-hidden="true">Tab</kbd>}
                    </button>
                  );
                })}
              </div>
              <dl className="toma-cifras tnum">
                <div><dt>{persona.nombre}</dt><dd><AntesAhora antes={fmtDias(actividad.tiene)} ahora={dias(actividad.queda, 'día', 'días')} /></dd></div>
                <div key={candidato.persona.id}><dt>{candidato.persona.nombre}</dt><dd><AntesAhora antes={fmtDias(candidato.antes)} ahora={dias(candidato.ahora, 'día', 'días')} /></dd></div>
              </dl>
            </>
          ) : <p className="fic-nada">Nadie tiene espacio en esas fechas</p>}
          <div className="toma-pie">
            {candidato
              ? <Button label={`Pasar a ${candidato.persona.nombre}`} variant="primary" onClick={confirmar} />
              : <Button label="Mover la fecha" variant="secondary" onClick={() => irA(rutaActividad(actividad.proyecto.id, actividad.kind, actividad.id))} />}
            {opciones.length > 1 && <Button label="Otra actividad" variant="ghost" onClick={() => { setElegida(0); setVuelta((n) => n + 1); }} />}
          </div>
        </div>
      )}
    </section>
  );
}
