import { Component } from 'react';
import { CURVA_REACOMODO, movimientoReducido } from '../lib/reacomodo.js';

const DURACION = 420;
const LARGAS = '.cal-agenda'; // una lista larga no se copia: solo se corre un poco

// Pasar de mes, semana o día (22 dic 2026): lo que se deja sale por un lado y
// lo que llega entra por el otro, como una tira continua, para que se note si
// se avanzó o se retrocedió. Antes la cuadrícula cambiaba de golpe. No dibuja
// nada: copia la vista justo antes de que React la cambie y mueve las dos.
// `soloCorre`: lo que está al lado de otra cosa se corre un poco, sin pasarle por encima.
export default class PasoDePeriodo extends Component {
  terminar = null;

  pieza() { return document.querySelector(this.props.raiz)?.querySelector(this.props.piezas) ?? null; }

  getSnapshotBeforeUpdate(previas) {
    const { vista, periodo } = this.props;
    if (previas.vista === vista && previas.periodo === periodo) return null;
    this.terminar?.();
    if (movimientoReducido()) return null;
    if (previas.vista !== vista) return { cambiaVista: true };
    const sentido = periodo > previas.periodo ? 1 : -1;
    const pieza = this.pieza();
    if (!pieza || this.props.soloCorre || pieza.matches(LARGAS)) return { sentido };
    const copia = pieza.cloneNode(true);
    const desplazados = [pieza, ...pieza.querySelectorAll('*')]
      .map((el, i) => (el.scrollTop ? [i, el.scrollTop] : null)).filter(Boolean);
    return { sentido, copia, desplazados, alto: pieza.offsetHeight };
  }

  componentDidUpdate(_previas, _estado, antes) {
    const pieza = antes && this.pieza();
    if (!pieza?.animate) return;
    const opciones = { duration: DURACION, easing: CURVA_REACOMODO };
    const { sentido, copia, desplazados, alto, cambiaVista } = antes;
    if (cambiaVista) {
      pieza.animate([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { ...opciones, duration: 280 });
      return;
    }
    if (this.props.titulo) pieza.closest('.page-frame')?.querySelector(this.props.titulo)?.animate(
      [{ opacity: 0, transform: `translateX(${sentido * 12}px)` }, { opacity: 1, transform: 'none' }], opciones,
    );
    if (!copia) {
      pieza.animate([{ opacity: 0, transform: `translateX(${sentido * 32}px)` }, { opacity: 1, transform: 'none' }], opciones);
      return;
    }
    const marco = pieza.parentElement;
    const { position, overflow } = marco.style;
    if (getComputedStyle(marco).position === 'static') marco.style.position = 'relative';
    marco.style.overflow = 'clip';
    copia.setAttribute('aria-hidden', 'true');
    copia.inert = true;
    for (const el of [copia, ...copia.querySelectorAll('[id]')]) el.removeAttribute('id');
    copia.dataset.saliente = '';
    Object.assign(copia.style, {
      position: 'absolute', margin: '0', pointerEvents: 'none',
      left: `${pieza.offsetLeft}px`, top: `${pieza.offsetTop}px`, width: `${pieza.offsetWidth}px`, height: `${alto}px`,
    });
    marco.append(copia);
    const todos = [copia, ...copia.querySelectorAll('*')];
    for (const [i, y] of desplazados) if (todos[i]) todos[i].scrollTop = y;
    const entra = pieza.animate([{ transform: `translateX(${sentido * 100}%)` }, { transform: 'none' }], opciones);
    copia.animate([{ transform: 'none' }, { transform: `translateX(${sentido * -100}%)` }], { ...opciones, fill: 'forwards' });
    const terminar = () => {
      if (this.terminar !== terminar) return;
      this.terminar = null;
      copia.remove();
      Object.assign(marco.style, { position, overflow });
      entra.cancel();
    };
    this.terminar = terminar;
    entra.onfinish = terminar;
  }

  componentWillUnmount() { this.terminar?.(); }

  render() { return null; }
}
