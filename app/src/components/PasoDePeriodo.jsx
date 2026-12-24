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
    if (previas.vista !== vista) {
      const deja = this.pieza();
      const region = deja && this.props.regionDe;
      const orden = region ? this.props.orden.indexOf(vista) - this.props.orden.indexOf(previas.vista) : 0;
      if (!region || !this.props.orden.includes(vista) || !this.props.orden.includes(previas.vista)) return { cambiaVista: true };
      return { cambiaVista: true, copia: deja.cloneNode(true), abre: orden > 0, marco: orden > 0 ? region(deja, vista) : null, vistaDejada: previas.vista, caja: deja.getBoundingClientRect() };
    }
    const sentido = periodo > previas.periodo ? 1 : -1;
    const pieza = this.pieza();
    if (!pieza || this.props.soloCorre || pieza.matches(LARGAS)) return { sentido };
    const copia = pieza.cloneNode(true);
    const desplazados = [pieza, ...pieza.querySelectorAll('*')]
      .map((el, i) => (el.scrollTop ? [i, el.scrollTop] : null)).filter(Boolean);
    // Si llegó arrastrada con el dedo, sigue desde donde quedó.
    const corrida = parseFloat(pieza.style.getPropertyValue('--corrida')) || 0;
    pieza.style.removeProperty('--corrida');
    return { sentido, copia, desplazados, alto: pieza.offsetHeight, corrida };
  }

  componentDidUpdate(_previas, _estado, antes) {
    const pieza = antes && this.pieza();
    if (!pieza?.animate) return;
    const opciones = { duration: DURACION, easing: CURVA_REACOMODO };
    const { sentido, copia, desplazados, alto, cambiaVista, corrida = 0 } = antes;
    if (cambiaVista && copia && this.abrirDesde(pieza, antes)) return;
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
    const entra = pieza.animate([{ transform: `translateX(calc(${sentido * 100}% + ${corrida}px))` }, { transform: 'none' }], opciones);
    copia.style.removeProperty('--corrida');
    copia.animate([{ transform: `translateX(${corrida}px)` }, { transform: `translateX(${sentido * -100}%)` }], { ...opciones, fill: 'forwards' });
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

  // Del mes a la semana o al día: lo que se abre crece desde su lugar, y al
  // volver se cierra en el mismo (24 dic 2026). Un recorte sobre la copia, sin
  // startViewTransition, que cerró la página en Safari.
  abrirDesde(pieza, { copia, abre, marco: desde, caja, vistaDejada }) {
    const contenedor = pieza.parentElement;
    const region = abre ? desde : this.props.regionDe(pieza, vistaDejada);
    if (!region) return false;
    const base = abre ? caja : pieza.getBoundingClientRect();
    const recorte = `inset(${Math.max(0, region.top - base.top)}px ${Math.max(0, base.right - region.right)}px ${Math.max(0, base.bottom - region.bottom)}px ${Math.max(0, region.left - base.left)}px round 8px)`;
    const { position, overflow } = contenedor.style;
    if (getComputedStyle(contenedor).position === 'static') contenedor.style.position = 'relative';
    contenedor.style.overflow = 'clip';
    copia.setAttribute('aria-hidden', 'true');
    copia.inert = true;
    for (const el of [copia, ...copia.querySelectorAll('[id]')]) el.removeAttribute('id');
    copia.dataset.saliente = '';
    Object.assign(copia.style, {
      position: 'absolute', margin: '0', pointerEvents: 'none', zIndex: abre ? 0 : 5,
      left: `${pieza.offsetLeft}px`, top: `${pieza.offsetTop}px`, width: `${caja.width}px`, height: `${caja.height}px`,
    });
    const suyo = { position: pieza.style.position, zIndex: pieza.style.zIndex };
    if (abre) Object.assign(pieza.style, { position: 'relative', zIndex: 1 });
    contenedor.append(copia);
    const opciones = { duration: 320, easing: CURVA_REACOMODO, fill: 'both' };
    const animaciones = abre
      ? [pieza.animate([{ clipPath: recorte, opacity: 0.2 }, { opacity: 1, offset: 0.35 }, { clipPath: 'inset(0 0 0 0 round 0px)', opacity: 1 }], opciones),
        copia.animate([{ opacity: 1 }, { opacity: 0 }], opciones)]
      : [copia.animate([{ clipPath: 'inset(0 0 0 0 round 0px)', opacity: 1 }, { opacity: 1, offset: 0.65 }, { clipPath: recorte, opacity: 0 }], opciones)];
    const terminar = () => {
      if (this.terminar !== terminar) return;
      this.terminar = null;
      copia.remove();
      Object.assign(contenedor.style, { position, overflow });
      Object.assign(pieza.style, suyo);
      animaciones.forEach((a) => a.cancel());
    };
    this.terminar = terminar;
    animaciones[0].onfinish = terminar;
    return true;
  }

  componentWillUnmount() { this.terminar?.(); }

  render() { return null; }
}
