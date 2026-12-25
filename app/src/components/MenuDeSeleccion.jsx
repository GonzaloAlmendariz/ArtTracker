import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconActual } from '../lib/icons.js';
import {
  buscarPorTipeo, filasDeOpciones, primeraElegible, siguienteElegible, ubicarMenu, usaMenuPropio,
} from '../lib/menu-seleccion.js';
import { colorPintado } from '../lib/colorProyecto.js';
import { DURACION_SALIDA_GLOBO } from '../lib/use-montado-al-salir.js';
import './menu-seleccion.css';
import './opcion-tarjeta.css';

// Menú de la app para todos los <select>. El select sigue siendo el dueño del
// valor, del onChange y del estilo del control; al abrirlo (clic, Espacio,
// Intro o flechas) en vez del menú del sistema aparece este, con la estética
// de ArtTracker. Elegir escribe el valor en el select y emite input + change
// como lo haría el nativo. `data-menu-nativo` en un select conserva el menú
// del sistema.

function califica(el) {
  if (!(el instanceof HTMLSelectElement)) return false;
  return usaMenuPropio({
    multiple: el.multiple, size: el.size, disabled: el.disabled || el.matches(':disabled'),
    nativo: el.hasAttribute('data-menu-nativo'),
  });
}

function nodosDeSelect(select) {
  // Tarjeta opcional: el <option> puede traer su detalle y una marca de color
  // (color del proyecto o nivel de una escala) en data-*.
  const opcion = (o) => ({
    valor: o.value, etiqueta: o.dataset.titulo || o.label || o.textContent, indice: o.index, disabled: o.disabled,
    detalle: o.dataset.detalle || null, color: o.dataset.color || null, nivel: o.dataset.nivel || null,
  });
  return [...select.children].flatMap((el) => {
    if (el.tagName === 'OPTGROUP') {
      return [{
        tipo: 'grupo', etiqueta: el.label, disabled: el.disabled,
        opciones: [...el.children].filter((o) => o.tagName === 'OPTION' && !o.hidden).map(opcion),
      }];
    }
    if (el.tagName === 'OPTION' && !el.hidden) return [opcion(el)];
    return [];
  });
}

const TECLAS_ABRIR = new Set([' ', 'Enter', 'ArrowDown', 'ArrowUp']);

export default function MenuDeSeleccion() {
  const baseId = useId();
  const [menu, setMenu] = useState(null);
  // El menú que se está yendo: sigue dibujado mientras dura su salida animada
  // (astryx-bridge.css, [popover]:not(:popover-open)) y luego se suelta.
  const [saliente, setSaliente] = useState(null);
  const menuRef = useRef(null);
  menuRef.current = menu;
  const panelRef = useRef(null);
  const tipeo = useRef({ texto: '', hasta: 0 });

  const cerrar = useCallback((devolverFoco = false) => {
    const actual = menuRef.current;
    if (!actual) return;
    actual.select.removeAttribute('aria-expanded');
    actual.select.removeAttribute('aria-controls');
    actual.select.removeAttribute('aria-activedescendant');
    setSaliente(actual);
    setMenu(null);
    // Con teclado el foco vuelve al select (y se ve su anillo); con el mouse
    // no, como en el menú nativo.
    if (devolverFoco && actual.porTeclado && actual.select.isConnected) actual.select.focus({ preventScroll: true });
  }, []);

  const abrir = useCallback((select, porTeclado = false) => {
    const filas = filasDeOpciones(nodosDeSelect(select));
    const elegida = filas.findIndex((f) => f.tipo === 'opcion' && f.indice === select.selectedIndex);
    const activo = elegida >= 0 && !filas[elegida].disabled ? elegida : primeraElegible(filas);
    setSaliente(null);
    setMenu({ select, filas, activo, elegida, porTeclado });
  }, []);

  const elegir = useCallback((fila) => {
    const actual = menuRef.current;
    if (!actual || !fila || fila.tipo !== 'opcion' || fila.disabled) return;
    const { select } = actual;
    cerrar(true);
    if (select.selectedIndex === fila.indice) return;
    select.selectedIndex = fila.indice;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, [cerrar]);

  const mover = (activo) => setMenu((actual) => (actual ? { ...actual, activo } : actual));

  // Interceptar la apertura del menú del sistema, en toda la app.
  useEffect(() => {
    const alPulsar = (event) => {
      const actual = menuRef.current;
      if (actual && panelRef.current?.contains(event.target)) return;
      const select = event.target.closest?.('select');
      if (actual && select === actual.select) {
        event.preventDefault();
        cerrar(false);
        return;
      }
      if (actual) cerrar(false);
      if (event.button !== 0 || !select || !califica(select)) return;
      event.preventDefault();
      abrir(select);
    };

    const alTeclear = (event) => {
      const actual = menuRef.current;
      if (!actual) {
        const select = document.activeElement;
        if (!califica(select) || !TECLAS_ABRIR.has(event.key) || event.metaKey || event.ctrlKey) return;
        event.preventDefault();
        abrir(select, true);
        return;
      }
      const { filas, activo } = actual;
      const detener = () => { event.preventDefault(); event.stopPropagation(); };
      switch (event.key) {
        case 'ArrowDown': detener(); mover(siguienteElegible(filas, activo, 1)); return;
        case 'ArrowUp': detener(); mover(siguienteElegible(filas, activo, -1)); return;
        case 'Home': case 'PageUp': detener(); mover(primeraElegible(filas)); return;
        case 'End': case 'PageDown': detener(); mover(primeraElegible(filas, true)); return;
        case 'Enter': case ' ':
          if (event.key === ' ' && tipeo.current.texto && Date.now() < tipeo.current.hasta) break;
          detener(); elegir(filas[activo]); return;
        case 'Escape': detener(); cerrar(true); return;
        case 'Tab': cerrar(false); return;
        default: break;
      }
      if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
        detener();
        const ahora = Date.now();
        const texto = (ahora < tipeo.current.hasta ? tipeo.current.texto : '') + event.key;
        tipeo.current = { texto, hasta: ahora + 700 };
        mover(buscarPorTipeo(filas, texto, texto.length > 1 ? activo - 1 : activo, activo));
      }
    };

    // Desplazar, redimensionar o dejar la ventana cierra el menú: seguiría
    // colgado de un control que ya se movió.
    const alDesplazar = (event) => {
      if (menuRef.current && !panelRef.current?.contains(event.target)) cerrar(false);
    };
    const alSoltar = () => cerrar(false);

    document.addEventListener('mousedown', alPulsar, true);
    document.addEventListener('keydown', alTeclear, true);
    document.addEventListener('scroll', alDesplazar, true);
    window.addEventListener('resize', alSoltar);
    window.addEventListener('blur', alSoltar);
    return () => {
      document.removeEventListener('mousedown', alPulsar, true);
      document.removeEventListener('keydown', alTeclear, true);
      document.removeEventListener('scroll', alDesplazar, true);
      window.removeEventListener('resize', alSoltar);
      window.removeEventListener('blur', alSoltar);
    };
  }, [abrir, cerrar, elegir]);

  // Mostrar en la capa superior, ubicar junto al control y enlazar el ARIA.
  const idLista = `${baseId}-lista`;
  const idOpcion = (i) => `${baseId}-op-${i}`;
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!menu || !panel) return;
    if (!panel.matches(':popover-open')) panel.showPopover?.();
    const estilo = getComputedStyle(panel);
    const px = (nombre) => Number.parseFloat(estilo.getPropertyValue(nombre)) || 0;
    const r = menu.select.getBoundingClientRect();
    panel.style.maxHeight = '';
    const pos = ubicarMenu({
      control: { izquierda: r.left, arriba: r.top, abajo: r.bottom, ancho: r.width },
      alto: panel.scrollHeight,
      ancho: panel.offsetWidth,
      ventana: { ancho: window.innerWidth, alto: window.innerHeight },
      margen: px('--menu-seleccion-margen'),
      separacion: px('--menu-seleccion-separacion'),
    });
    panel.style.left = `${pos.izquierda}px`;
    panel.style.top = `${pos.arriba}px`;
    panel.style.minWidth = `${pos.ancho}px`;
    panel.style.maxHeight = `${pos.altoMaximo}px`;
    panel.dataset.direccion = pos.haciaArriba ? 'arriba' : 'abajo';
    menu.select.setAttribute('aria-expanded', 'true');
    menu.select.setAttribute('aria-controls', idLista);
  }, [menu?.select, menu?.filas]); // eslint-disable-line react-hooks/exhaustive-deps

  // Al cerrarse, el panel sale de la capa superior con su animación y se
  // desmonta cuando ya terminó.
  useLayoutEffect(() => {
    if (menu || !saliente) return undefined;
    const panel = panelRef.current;
    if (panel?.matches(':popover-open')) panel.hidePopover?.();
    const reloj = window.setTimeout(() => setSaliente(null), DURACION_SALIDA_GLOBO);
    return () => window.clearTimeout(reloj);
  }, [menu, saliente]);

  useLayoutEffect(() => {
    if (!menu) return;
    menu.select.setAttribute('aria-activedescendant', idOpcion(menu.activo));
    document.getElementById(idOpcion(menu.activo))?.scrollIntoView({ block: 'nearest' });
  }, [menu?.activo, menu?.select]); // eslint-disable-line react-hooks/exhaustive-deps

  const dibujado = menu ?? saliente;
  if (!dibujado) return null;
  // Dentro de un diálogo modal, el menú vive en el diálogo: fuera de él todo
  // queda inerte y no se podría elegir.
  const contenedor = dibujado.select.closest('dialog[open]') ?? document.body;

  return createPortal(
    <div
      ref={panelRef}
      popover="manual"
      id={idLista}
      role="listbox"
      aria-label={dibujado.select.getAttribute('aria-label') ?? dibujado.select.labels?.[0]?.textContent?.trim() ?? 'Opciones'}
      className="menu-seleccion"
      onMouseDown={(event) => event.preventDefault()}
    >
      {dibujado.filas.map((fila, i) => (fila.tipo === 'grupo' ? (
        <div key={`g-${i}`} role="presentation" className="menu-seleccion-grupo">{fila.etiqueta}</div>
      ) : (
        <div
          key={`o-${fila.indice}`}
          id={idOpcion(i)}
          role="option"
          aria-selected={i === dibujado.elegida}
          aria-disabled={fila.disabled || undefined}
          data-activo={i === dibujado.activo || undefined}
          className="menu-seleccion-opcion"
          onPointerMove={() => { if (!fila.disabled && i !== dibujado.activo) mover(i); }}
          onClick={() => elegir(fila)}
        >
          <span className="menu-seleccion-marca" aria-hidden="true">
            {i === dibujado.elegida && <IconActual />}
          </span>
          {(fila.color || fila.nivel) && (
            <span className="menu-seleccion-color" aria-hidden="true">
              {fila.nivel
                ? <span className="opcion-marca-nivel" data-nivel={fila.nivel}>{fila.nivel}</span>
                : <span className="menu-seleccion-punto" style={{ '--opcion-color': colorPintado(fila.color) }} />}
            </span>
          )}
          {fila.detalle ? (
            <span className="menu-seleccion-texto es-tarjeta">
              <span>{fila.etiqueta || ' '}</span>
              <small>{fila.detalle}</small>
            </span>
          ) : <span className="menu-seleccion-texto">{fila.etiqueta || ' '}</span>}
        </div>
      )))}
    </div>,
    contenedor,
  );
}
