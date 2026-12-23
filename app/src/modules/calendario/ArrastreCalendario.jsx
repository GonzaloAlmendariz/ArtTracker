// Arrastrar en el calendario con el puntero: un evento a otro día u otra hora,
// el borde de abajo de una reunión para alargarla y un hueco de la cuadrícula
// para programar ahí. Lo que se arrastra sigue al puntero, el destino se marca
// y Escape lo deja como estaba. Vive aparte para no redibujar el calendario
// entero con cada movimiento. Al dedo se usa «Mover» en el detalle.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { addDays, fmtCorto } from '../../lib/domain.js';
import { PASO_MINUTOS, aPaso, diasEntre, franjaEstirada, franjaMovida, horaDeMinutos, sePuedeMoverDeHora } from '../../lib/calendario-mover.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { CambioDeDias } from '../../components/Piezas.jsx';

const UMBRAL = 4;
const minutosDe = (hora) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));

const zonaEn = (x, y) => {
  for (const el of document.elementsFromPoint(x, y)) {
    const zona = el.closest?.('[data-fecha]');
    if (zona) return zona;
  }
  return null;
};
const tieneHoras = (zona) => Boolean(zona?.dataset.ejeMinutos);
export function minutoEnColumna(columna, y) {
  const caja = columna.getBoundingClientRect();
  return Number(columna.dataset.ejeInicio) + ((y - caja.top) / caja.height) * Number(columna.dataset.ejeMinutos);
}
const cajaEnColumna = (columna, franja) => {
  const caja = columna.getBoundingClientRect();
  const porMinuto = caja.height / Number(columna.dataset.ejeMinutos);
  const inicio = minutosDe(franja.horaInicio);
  const fin = franja.horaFin ? minutosDe(franja.horaFin) : inicio + 60;
  return {
    left: caja.left + 2, width: caja.width - 4,
    top: caja.top + (inicio - Number(columna.dataset.ejeInicio)) * porMinuto,
    height: Math.max(18, (fin - inicio) * porMinuto - 2),
  };
};

export default function ArrastreCalendario({ raiz, eventoDe, onSoltar, onCrear }) {
  const [visto, setVisto] = useState(null);
  const manejar = useRef(null);
  manejar.current = { eventoDe, onSoltar, onCrear };

  useEffect(() => {
    const lienzo = document.querySelector(raiz);
    if (!lienzo) return undefined;
    let gesto = null;

    const marcar = (desde, hasta) => {
      for (const el of lienzo.querySelectorAll('[data-destino]')) delete el.dataset.destino;
      if (!desde) return;
      for (const el of lienzo.querySelectorAll('[data-fecha]:not([data-eje-minutos])')) {
        if (el.dataset.fecha >= desde && el.dataset.fecha <= hasta) el.dataset.destino = '';
      }
    };
    const atenuar = (id) => {
      for (const el of lienzo.querySelectorAll('[data-arrastrando]')) delete el.dataset.arrastrando;
      if (id) for (const el of lienzo.querySelectorAll('[data-mover]')) if (el.dataset.mover === id) el.dataset.arrastrando = '';
    };

    const leer = (x, y) => {
      const { modo, evento, columna, minuto, fecha } = gesto;
      if (modo === 'crear') {
        const ahora = minutoEnColumna(columna, y);
        const inicio = Math.max(0, aPaso(Math.min(minuto, ahora)));
        const fin = Math.min(1440 - PASO_MINUTOS, Math.max(inicio + PASO_MINUTOS, aPaso(Math.max(minuto, ahora))));
        const franja = { horaInicio: horaDeMinutos(inicio), horaFin: horaDeMinutos(fin) };
        return { dias: 0, franja, fecha, caja: cajaEnColumna(columna, franja) };
      }
      if (modo === 'estirar') {
        const franja = franjaEstirada(evento, minutoEnColumna(columna, y));
        return { dias: 0, franja, fecha, caja: cajaEnColumna(columna, franja) };
      }
      const zona = zonaEn(x, y);
      if (!zona || !lienzo.contains(zona)) return null;
      const dias = diasEntre(fecha, zona.dataset.fecha);
      if (columna && tieneHoras(zona)) {
        // Una macro con hora cambia de día y conserva su hora.
        if (!sePuedeMoverDeHora(evento)) return { dias, franja: null, fecha: zona.dataset.fecha, caja: cajaEnColumna(zona, evento) };
        const franja = franjaMovida(evento, minutosDe(evento.horaInicio) + minutoEnColumna(zona, y) - minuto);
        return { dias, franja, fecha: zona.dataset.fecha, caja: cajaEnColumna(zona, franja) };
      }
      return { dias, franja: null, fecha: zona.dataset.fecha, caja: null };
    };

    const terminar = () => {
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alSoltar);
      window.removeEventListener('pointercancel', terminar);
      window.removeEventListener('keydown', alTeclear, true);
      window.removeEventListener('selectstart', evitar);
      document.documentElement.classList.remove('cal-arrastrando');
      gesto = null;
      marcar();
      atenuar();
      setVisto(null);
    };
    const evitar = (e) => e.preventDefault();
    const alMover = (e) => {
      if (!gesto) return;
      if (!gesto.activo) {
        if (Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) < UMBRAL) return;
        gesto.activo = true;
        document.documentElement.classList.add('cal-arrastrando');
        atenuar(gesto.evento?.id);
      }
      const destino = leer(e.clientX, e.clientY);
      gesto.destino = destino;
      if (destino && !destino.caja && gesto.evento) marcar(addDays(gesto.evento.fechaInicio, destino.dias), addDays(gesto.evento.fechaFin, destino.dias));
      else marcar();
      setVisto({ x: e.clientX, y: e.clientY, evento: gesto.evento, destino });
    };
    const alSoltar = () => {
      const { activo, destino, evento, modo, fecha } = gesto;
      if (activo) {
        // El clic que sigue al soltar no abre el detalle ni elige el día.
        const callar = (e) => { e.stopPropagation(); e.preventDefault(); };
        window.addEventListener('click', callar, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', callar, { capture: true }), 0);
      }
      terminar();
      if (!activo || !destino) return;
      if (modo === 'crear') manejar.current.onCrear(fecha, destino.franja);
      else if (destino.dias || destino.franja) manejar.current.onSoltar(evento, { dias: destino.dias, franja: destino.franja });
    };
    const alTeclear = (e) => {
      if (e.key !== 'Escape' || !gesto?.activo) return;
      e.preventDefault();
      e.stopPropagation();
      terminar();
    };
    const alPresionar = (e) => {
      if (gesto || e.button !== 0 || e.pointerType === 'touch') return;
      const pieza = e.target.closest?.('[data-mover]');
      const zona = zonaEn(e.clientX, e.clientY);
      if (!zona) return;
      const columna = tieneHoras(zona) ? zona : null;
      const minuto = columna ? minutoEnColumna(columna, e.clientY) : null;
      const base = { x: e.clientX, y: e.clientY, fecha: zona.dataset.fecha, columna, minuto };
      if (pieza) {
        const evento = manejar.current.eventoDe(pieza.dataset.mover);
        if (!evento) return;
        gesto = { ...base, evento, modo: columna && e.target.closest('[data-asa]') ? 'estirar' : 'mover' };
      } else if (columna && e.target === columna) gesto = { ...base, evento: null, modo: 'crear' };
      else return;
      window.addEventListener('pointermove', alMover);
      window.addEventListener('pointerup', alSoltar);
      window.addEventListener('pointercancel', terminar);
      window.addEventListener('keydown', alTeclear, true);
      window.addEventListener('selectstart', evitar);
    };
    lienzo.addEventListener('pointerdown', alPresionar);
    return () => { lienzo.removeEventListener('pointerdown', alPresionar); terminar(); };
  }, [raiz]);

  if (!visto) return null;
  const { evento, destino, x, y } = visto;
  const estilo = evento ? { '--p-color': colorPintado(evento.color) } : undefined;
  const cuando = destino && (destino.franja
    ? `${destino.franja.horaInicio}${destino.franja.horaFin ? ` a ${destino.franja.horaFin}` : ''}`
    : evento.fechaInicio === evento.fechaFin
      ? fmtCorto(destino.fecha)
      : `${fmtCorto(addDays(evento.fechaInicio, destino.dias))} al ${fmtCorto(addDays(evento.fechaFin, destino.dias))}`);
  return createPortal(destino?.caja ? (
    <div className="cal-fantasma es-bloque" aria-hidden="true"
      style={{ ...estilo, left: destino.caja.left, top: destino.caja.top, width: destino.caja.width, height: destino.caja.height }}>
      <b className="tnum">{cuando}</b>
      <span>{evento?.titulo ?? 'Nuevo evento'}</span>
    </div>
  ) : (
    <div className="cal-fantasma" aria-hidden="true"
      style={{ ...estilo, transform: `translate(${Math.min(x + 12, window.innerWidth - 290)}px, ${Math.min(y + 10, window.innerHeight - 70)}px)` }}>
      <span>{evento?.titulo}</span>
      {destino && <b className="tnum">{cuando}<CambioDeDias dias={destino.dias} /></b>}
    </div>
  ), document.body);
}
