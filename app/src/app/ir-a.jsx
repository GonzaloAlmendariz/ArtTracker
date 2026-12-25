// Ir y volver en la interfaz. `useIrA` es el único camino de los enlaces
// contextuales (llevan a un lugar concreto de otra sección): guarda de dónde
// se vino. El riel, el menú, las pestañas y el selector de proyecto NO lo usan:
// cambiar de sección por cuenta propia vacía la pila (ver lib/retorno.js).
import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { apilar, destacarDeRuta, etiquetaDeRuta, guardarPila, leerPila, lugarDeRuta, pilaAlLlegar } from '../lib/retorno.js';
import { esPublicoEquipo, NOMBRE_PARA_EL_EQUIPO } from './destinos.js';
import { anotarLugarParaAtras } from '../components/useAtrasCierra.js';
import { IconCerrar, IconVolver } from '../lib/icons.js';
import './volver-a.css';

// --- Pila compartida (una por pestaña de la app, respaldada en la sesión) ---
let pila = leerPila();
const oyentes = new Set();
function fijarPila(siguiente) {
  if (siguiente === pila) return;
  pila = siguiente;
  guardarPila(pila);
  oyentes.forEach((oyente) => oyente());
}
const suscribir = (oyente) => { oyentes.add(oyente); return () => oyentes.delete(oyente); };
const leer = () => pila;

// Desplazamiento de las columnas que se mueven en la vista de origen, para
// dejarlas donde estaban al volver.
function capturarScroll() {
  const main = document.querySelector('.app-main');
  if (!main) return [];
  return [...main.querySelectorAll('*')]
    .filter((el) => el.scrollTop > 0 && el.classList.length)
    .slice(0, 6)
    .map((el) => ({ clases: [...el.classList].filter((c) => !/^x[0-9a-z]{5,8}$/.test(c)).slice(0, 3), top: el.scrollTop }))
    .filter((item) => item.clases.length);
}

function restaurarScroll(scroll = []) {
  if (!scroll.length) return;
  let intentos = 0;
  const aplicar = () => {
    let pendientes = 0;
    for (const { clases, top } of scroll) {
      const el = document.querySelector(`.app-main .${clases.map((c) => CSS.escape(c)).join('.')}`);
      if (el && el.scrollHeight - el.clientHeight >= top - 1) el.scrollTop = top;
      else pendientes += 1;
    }
    intentos += 1;
    if (pendientes && intentos < 20) requestAnimationFrame(aplicar);
  };
  requestAnimationFrame(aplicar);
}

// Enlace contextual: `irA('/proyectos/p-1/cronograma', { destacar })`.
export function useIrA() {
  const navigate = useNavigate();
  const location = useLocation();
  const { data } = useStore();
  return useCallback((ruta, { destacar: pedido = null, nombre = null } = {}) => {
    // Sin marca explícita, la que dice la propia dirección.
    const destacar = pedido ?? destacarDeRuta(ruta, nombre);
    const origen = `${location.pathname}${location.search}`;
    if (lugarDeRuta(origen) !== lugarDeRuta(ruta)) {
      fijarPila(apilar(pila, { origen, etiqueta: etiquetaDeRuta(origen, data?.proyectos ?? [], esPublicoEquipo(data?.ajustes) ? NOMBRE_PARA_EL_EQUIPO : undefined), scroll: capturarScroll(), destino: ruta }));
    }
    navigate(ruta, { state: { salto: true, ...(destacar ? { destacar } : {}) } });
  }, [data?.proyectos, location.pathname, location.search, navigate]);
}

// En el Shell: vacía la pila si se cambió de sección por cuenta propia y
// repone el desplazamiento al volver.
export function useRetornoEnShell() {
  const location = useLocation();
  useEffect(() => {
    anotarLugarParaAtras();
    const ruta = `${location.pathname}${location.search}`;
    fijarPila(pilaAlLlegar(pila, ruta, { esSalto: Boolean(location.state?.salto), esRetorno: Boolean(location.state?.retornando) }));
    if (location.state?.restaurarScroll) restaurarScroll(location.state.restaurarScroll);
  }, [location.key]); // eslint-disable-line react-hooks/exhaustive-deps
}

// En el teléfono todas las secciones comparten la caja que se desplaza: una
// nueva se abre arriba, y con «Atrás» se vuelve al punto donde se estaba. En
// Mac y iPad lo que se desplaza es el cuerpo de la página: también vuelve.
const CAJAS = ['.app-main', '.app-main .page-frame-body'];
// El panel del lado también vuelve, si muestra lo mismo que al salir.
const PANELES = ['.app-main .cal-day-list', '.app-main .cal-inspector', '.app-main .entregables-inspector'];
const loQueMuestra = (panel) => panel.getAttribute('aria-label') ?? panel.querySelector('h2, h3')?.textContent ?? '';
export function useSeccionArriba() {
  const location = useLocation();
  const tipo = useNavigationType();
  const puntos = useRef(new Map());
  const actual = useRef(location);
  useEffect(() => {
    // En captura: la caja entra después, cuando la app termina de abrir.
    const anotar = (e) => {
      const cual = [...CAJAS, ...PANELES].find((caja) => e.target.matches?.(caja));
      if (!cual) return;
      const punto = PANELES.includes(cual) ? { top: e.target.scrollTop, de: loQueMuestra(e.target) } : { top: e.target.scrollTop };
      puntos.current.set(actual.current.key, { ...puntos.current.get(actual.current.key), [cual]: punto });
    };
    document.addEventListener('scroll', anotar, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', anotar, { capture: true });
  }, []);
  // Antes que los efectos de la vista: si ella lleva a una nota o a una
  // actividad concreta, manda ella.
  useLayoutEffect(() => {
    const previa = actual.current;
    actual.current = location;
    if (previa.key === location.key || location.state?.restaurarScroll) return undefined;
    const caja = document.querySelector('.app-main');
    if (!caja) return undefined;
    if (tipo !== 'POP') {
      // Cambiar un filtro no mueve la vista.
      if (previa.pathname !== location.pathname) caja.scrollTop = 0;
      return undefined;
    }
    const guardados = { '.app-main': { top: 0 }, ...puntos.current.get(location.key) };
    if (location.state?.destacar) delete guardados['.app-main .page-frame-body'];
    let cuadro = 0;
    let intentos = 0;
    // La sección puede tardar en abrir y en tener su alto; si mientras tanto
    // alguien la mueve, manda quien la mueve.
    const volver = () => {
      let faltan = false;
      for (const [cual, { top, de }] of Object.entries(guardados)) {
        const el = document.querySelector(cual);
        if (el && de !== undefined && loQueMuestra(el) !== de) continue;
        if (el) el.scrollTop = top;
        if (top && !(el?.scrollTop >= top - 1)) faltan = true;
      }
      intentos += 1;
      if (faltan && intentos < 40) cuadro = requestAnimationFrame(volver);
    };
    const soltar = () => cancelAnimationFrame(cuadro);
    volver();
    const gestos = ['wheel', 'pointerdown', 'keydown'];
    for (const gesto of gestos) window.addEventListener(gesto, soltar, { capture: true, passive: true, once: true });
    return () => { soltar(); for (const gesto of gestos) window.removeEventListener(gesto, soltar, { capture: true }); };
  }, [location, tipo]);
}

export default function VolverA() {
  const lista = useSyncExternalStore(suscribir, leer, leer);
  const navigate = useNavigate();
  const location = useLocation();
  const ultimo = lista.at(-1) ?? null;
  const visible = Boolean(ultimo) && lugarDeRuta(ultimo.origen) !== lugarDeRuta(`${location.pathname}${location.search}`);

  const volver = useCallback(() => {
    const entrada = pila.at(-1);
    if (!entrada) return;
    fijarPila(pila.slice(0, -1));
    navigate(entrada.origen, { state: { retornando: true, restaurarScroll: entrada.scroll } });
  }, [navigate]);
  const cerrar = useCallback(() => fijarPila([]), []);

  // ⌘[ (macOS) o Alt+← (Windows): el «atrás» de siempre.
  useEffect(() => {
    if (!visible) return undefined;
    const alTeclear = (event) => {
      const atras = (event.metaKey && event.key === '[') || (event.altKey && event.key === 'ArrowLeft');
      // Con un diálogo visible, el atajo es suyo (los menús cerrados de Astryx
      // siguen en el árbol como diálogos: solo cuentan los visibles).
      const dialogoVisible = [...document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"]')]
        .some((el) => (el.checkVisibility ? el.checkVisibility() : el.offsetParent !== null));
      if (!atras || event.defaultPrevented || dialogoVisible) return;
      event.preventDefault();
      volver();
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [visible, volver]);

  if (!visible) return null;
  return (
    <div className="volver-a" role="navigation" aria-label="Volver a donde estabas">
      <button type="button" className="volver-a-ir" onClick={volver} title="⌘[">
        <IconVolver aria-hidden="true" />
        <span>Volver a <b>{ultimo.etiqueta}</b></span>
      </button>
      <button type="button" className="volver-a-cerrar" onClick={cerrar} aria-label="Cerrar: quedarme aquí">
        <IconCerrar aria-hidden="true" />
      </button>
    </div>
  );
}
