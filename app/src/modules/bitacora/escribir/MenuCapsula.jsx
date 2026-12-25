// Lo que se puede elegir al tocar una cápsula de la nota: otra persona, otra
// actividad, otra fecha, u otra lectura de la frase. Es un globo nativo: se
// cierra al tocar fuera o con Escape, y en el teléfono sube como hoja.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Avatar } from '../../../components/ui.jsx';
import {
  IconAnterior, IconAyuda, IconEntidad, IconSecCalendario, IconSecDecisiones, IconSecEsperas, IconSeleccionar, IconSiguiente, IconSoloTexto,
} from '../../../lib/icons.js';
import { con, may } from '../../../lib/notas-plan/palabras.js';
import { corta, dia, dow, enDias, MES, MESES } from '../../../lib/notas-plan/dias.js';
import { ICONO_DE_TIPO } from './rotulos.jsx';

const TIPOS = [['pend', IconSeleccionar, 'Pendiente'], ['espera', IconSecEsperas, 'En espera'], ['dec', IconSecDecisiones, 'Decisión']];
const LO_LEIDO = {
  hecho: 'Terminado', hechop: 'Terminado', cierra: 'Terminado', llego: 'Recibido', riesgo: 'Problema', igual: 'Sin cambios', sinriesgo: 'Resuelto', resp: 'Responsable', ausencia: 'No trabaja', reunion: 'Reunión',
  enespera: 'En espera', mover: 'Cambia la fecha', fin: 'Cambia la fecha', cambia: 'Cambia la fecha', ini: 'Cambia el inicio', sigue: 'Ya anotado',
};
const lunesDe = (n) => n - ((dow(n) + 6) % 7);
const SEMANAS = 5;

function Calendario({ valor, hoy, esHabil, alElegir }) {
  const primero = lunesDe(hoy);
  const [desde, setDesde] = useState(() => Math.max(primero, lunesDe(valor > hoy + 24 ? valor - 14 : hoy)));
  const mes = MESES[dia(desde + 11).getUTCMonth()];
  return (
    <div className="np-calendario">
      <div className="np-calendario-mes">
        <button type="button" className="icon-btn" aria-label="Semanas anteriores" disabled={desde <= primero} onClick={() => setDesde(Math.max(primero, desde - SEMANAS * 7 + 7))}><IconAnterior aria-hidden="true" /></button>
        <b aria-live="polite">{may(mes)}</b>
        <button type="button" className="icon-btn" aria-label="Semanas siguientes" disabled={desde > hoy + 300} onClick={() => setDesde(desde + SEMANAS * 7 - 7)}><IconSiguiente aria-hidden="true" /></button>
      </div>
      <div className="np-calendario-dias">
        {['lun', 'mar', 'mié', 'jue', 'vie'].map((d) => <span key={d} aria-hidden="true">{d}</span>)}
        {Array.from({ length: SEMANAS * 5 }, (_, k) => desde + Math.floor(k / 5) * 7 + (k % 5)).map((n) => (
          <button key={n} type="button" className="tnum" aria-pressed={n === valor} disabled={n < hoy || !esHabil(n)}
            aria-label={`${dia(n).getUTCDate()} de ${MESES[dia(n).getUTCMonth()]}`} onClick={() => alElegir(n)}>
            {dia(n).getUTCDate()}<small>{MES[dia(n).getUTCMonth()]}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

const Opcion = ({ activa = false, alElegir, children }) => (
  <button type="button" role="menuitemradio" aria-checked={activa} className="np-opcion" onClick={alElegir}>{children}</button>
);

// `menu`: { clase, capsula, caja, personas, actividades, sinFecha, frase }.
// `alElegir(que, valor)`; que: persona, actividad, fecha, fin, dias, tipo,
// firme o solo.
export default function MenuCapsula({ menu, alElegir, alCerrar, hoy, esHabil, porNombre }) {
  const raiz = useRef(null);
  const [lugar, setLugar] = useState(null);
  const { clase, capsula, caja } = menu;

  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el.matches(':popover-open')) el.showPopover();
    const { offsetWidth: w, offsetHeight: h } = el;
    const abajo = caja.bottom + 6 + h <= window.innerHeight - 8;
    setLugar({ left: Math.max(10, Math.min(caja.left, window.innerWidth - w - 10)), top: abajo ? caja.bottom + 6 : Math.max(8, caja.top - h - 6), arriba: !abajo });
  }, [caja]);
  useEffect(() => {
    const el = raiz.current;
    const alCambiar = (e) => { if (e.newState === 'closed') alCerrar(menu.id); };
    el.addEventListener('toggle', alCambiar);
    // Si se sigue escribiendo, el menú se quita de encima.
    const alEscribir = () => el.hidePopover?.();
    document.addEventListener('beforeinput', alEscribir);
    return () => { el.removeEventListener('toggle', alCambiar); document.removeEventListener('beforeinput', alEscribir); };
  }, [alCerrar, menu.id]);
  const elegir = (que, valor) => { raiz.current?.hidePopover?.(); alElegir(que, valor); };

  const Leido = capsula && ICONO_DE_TIPO[capsula.v];
  return createPortal(
    <div ref={raiz} popover="auto" role="menu" aria-label="Cambiar" className={`np-menu app-popover-surface ${lugar?.arriba ? 'es-arriba' : ''}`}
      style={{ left: lugar?.left ?? 0, top: lugar?.top ?? 0, visibility: lugar ? undefined : 'hidden', '--p-color': menu.color }}
      // Elegir no le quita el foco a la nota.
      onMouseDown={(e) => e.preventDefault()}>
      {clase === 'persona' && menu.personas.map((n) => {
        const resp = porNombre(n);
        return (
          <Opcion key={n} activa={capsula?.v === n} alElegir={() => elegir('persona', n)}>
            {resp ? <Avatar resp={resp} /> : <span className="np-opcion-icono"><IconEntidad aria-hidden="true" /></span>}<span>{n}</span>
          </Opcion>
        );
      })}
      {clase === 'actividad' && menu.actividades.map((t) => (
        <Opcion key={t.id} activa={(menu.elegida ?? capsula?.v) === t.id} alElegir={() => elegir('actividad', t)}><i className="np-punto" aria-hidden="true" /><span>{t.n}</span>{menu.deLaPregunta && <span className="np-opcion-dia tnum">{corta(t.b)}</span>}</Opcion>
      ))}
      {clase === 'fecha' && (
        <>
          {menu.actividades?.map((t) => (
            <Opcion key={t.id} alElegir={() => elegir('fin', t.id)}><IconSecCalendario aria-hidden="true" /><span>Termina {con(t.n)}</span></Opcion>
          ))}
          {menu.actividades?.length > 0 && <hr />}
          <Calendario valor={capsula?.v ?? null} hoy={hoy} esHabil={esHabil} alElegir={(n) => elegir('fecha', n)} />
        </>
      )}
      {clase === 'dias' && [1, 2, 3, 4, 5, 10].map((n) => (
        <Opcion key={n} activa={capsula.v.n === n && !capsula.v.sem} alElegir={() => elegir('dias', n)}><span className="tnum">{enDias(n)}</span></Opcion>
      ))}
      {clase === 'tipo' && (TIPOS.some(([k]) => k === capsula.v)
        ? TIPOS.map(([k, Icono, nombre]) => (
          <Opcion key={k} activa={capsula.v === k} alElegir={() => elegir('tipo', k)}><Icono aria-hidden="true" /><span>{nombre}</span></Opcion>
        ))
        : capsula.v === 'quiza'
          ? (
            <>
              <Opcion activa alElegir={() => elegir(null)}><IconAyuda aria-hidden="true" /><span>Por confirmar</span></Opcion>
              <Opcion alElegir={() => elegir('firme')}><IconSecCalendario aria-hidden="true" /><span>Cambiar la fecha</span></Opcion>
            </>
          )
          : <Opcion activa alElegir={() => elegir(null)}>{Leido && <Leido aria-hidden="true" />}<span>{LO_LEIDO[capsula.v]}</span></Opcion>)}
      {menu.frase && (
        <>
          <hr />
          <Opcion alElegir={() => elegir('solo')}><IconSoloTexto aria-hidden="true" /><span>Solo texto</span></Opcion>
        </>
      )}
    </div>,
    document.querySelector('[data-astryx-theme]') ?? document.body,
  );
}
