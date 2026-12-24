import { estaDentroDe } from '../app/destinos.js';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import IconoProyecto from './IconoProyecto.jsx';
import { IconAgregar, IconBuscar } from '../lib/icons.js';
import { cambiarDeProyecto, proyectosDelPanel } from '../lib/barra-telefono.js';
import { navigationPath } from '../app/navigation.js';
import {
  anchoExpandido, crearTransicion, curvaDesdeToken, haciaValor, msDesdeToken,
  terminada, trazoC, trazoPestana, trazoRielC, ubicarC, valorEn,
} from '../lib/riel-c.js';
import { colorPintado } from '../lib/colorProyecto.js';

const CLAVES = ['ancho', 'arriba', 'alto', 'pestana'];

// Tokens que la forma necesita como números. Se leen del CSS para que la
// geometría y el movimiento sigan teniendo una sola fuente.
function leerMedidas(host) {
  const estilo = getComputedStyle(host);
  const px = (nombre) => Number.parseFloat(estilo.getPropertyValue(nombre)) || 0;
  const ms = (nombre) => msDesdeToken(estilo.getPropertyValue(nombre));
  return {
    angosta: px('--riel-c-ancho'),
    concava: px('--riel-c-concava'),
    convexa: px('--riel-c-convexa'),
    margen: px('--riel-c-margen'),
    radio: px('--radius-control'),
    filete: px('--riel-c-filete'),
    // El semáforo vive en la franja de título, fuera del riel: la forma
    // empieza en el borde superior del riel.
    inicio: 0,
    panel: ms('--dur-panel'),
    base: ms('--dur-base'),
    desfase: ms('--dur-rail-offset'),
    llegada: curvaDesdeToken(estilo.getPropertyValue('--ease-arrive')),
    salida: curvaDesdeToken(estilo.getPropertyValue('--ease-out')),
    reducido: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    expandida: px('--riel-c-ancho'),
  };
}

// Proyectos de la C: los fijados y los activos más recientes, con tope; la
// misma lista que el panel lateral del teléfono (lib/barra-telefono.js).
const proyectosDeLaC = proyectosDelPanel;

function seccionPath(modulo, seccion, proyectoActivoId) {
  return navigationPath(modulo.id, seccion.id, { projectId: proyectoActivoId });
}

// Riel en C (D23): las secciones del módulo activo, soldadas al riel. Angosta
// empuja el contenido con sus iconos; al pasar el puntero o con el foco del
// teclado se ensancha sobre el contenido y muestra los nombres (hasta dos
// líneas). La forma se dibuja por cuadro; los ítems se animan con CSS.
export default function RielC({
  hostRef, modulo, abierto, anclaDe, proyectoActivoId, objeto = null, urgentes = null, onSalir, onElegido, fija = false, conNombres = false,
}) {
  const location = useLocation();
  const rellenoRef = useRef(null);
  const bordeRef = useRef(null);
  const brilloRef = useRef(null);
  const brilloCRef = useRef(null);
  const navRef = useRef(null);
  const listaRef = useRef(null);
  const indicadorRef = useRef(null);
  const bloqueRef = useRef(null);
  const lugares = useRef({ proyecto: null, filas: new Map() });
  const lienzoRef = useRef(null);
  const medidas = useRef(null);
  const mov = useRef({
    ancho: crearTransicion(0), arriba: crearTransicion(0), alto: crearTransicion(0), pestana: crearTransicion(0),
  });
  const pestanaRef = useRef(null);
  const cRef = useRef(null);
  const boton = useRef({ izquierda: 0, derecha: 0, alto: 0, visible: false });
  const raf = useRef(0);
  const previo = useRef({ abierto: null, modulo: null });
  const ultimoIndicador = useRef({ elemento: null, ruta: null });
  const ultimoModulo = useRef(modulo);
  if (modulo) ultimoModulo.current = modulo;
  const m = modulo ?? ultimoModulo.current;

  const [puntero, setPuntero] = useState(false);
  // Con el mouse la C se abre al entrar y se cierra al salir, siempre igual
  // (Gonzalo, 18 dic: «a veces se abre, a veces no»). La salida espera un
  // instante para que cruzar el borde o la forma moviéndose no la cierre;
  // elegir una sección con el mouse ya no la cierra bajo el puntero. Al dedo,
  // elegir sí la cierra.
  const tipoPuntero = useRef('mouse');
  const cierre = useRef(0);
  useEffect(() => () => clearTimeout(cierre.current), []);
  const entrar = (event) => {
    tipoPuntero.current = event.pointerType || 'mouse';
    // El dedo no «pasa por encima»: ensanchar la C al tocar un icono la abría y
    // cerraba en un parpadeo. Al dedo, los nombres salen al tocar el grupo.
    if (event.pointerType === 'touch') return;
    clearTimeout(cierre.current);
    if (!puntero) setPuntero(true);
  };
  const salir = (event) => {
    tipoPuntero.current = event.pointerType || 'mouse';
    clearTimeout(cierre.current);
    cierre.current = setTimeout(() => setPuntero(false), event.pointerType === 'mouse' ? 160 : 0);
  };
  const alElegir = () => {
    if (tipoPuntero.current !== 'mouse') { clearTimeout(cierre.current); setPuntero(false); }
    setFoco(false);
    onElegido?.();
  };
  const [foco, setFoco] = useState(false);
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  // El riel (host) recibe su ref después de los efectos de layout de sus
  // hijos: en el primer montaje la C todavía no puede medirlo. Este aviso,
  // posterior al montaje, vuelve a correr el dibujo con el riel ya listo.
  const [rielListo, setRielListo] = useState(false);
  useEffect(() => { setRielListo(true); }, []);
  // Solo la C se ensancha al pasar el puntero: muestra los nombres completos
  // de las secciones del módulo elegido.
  // Fija (ventanas anchas, núcleo simple): los nombres quedan siempre a la
  // vista y el contenido se corre para dejarles lugar.
  const expandida = abierto && (fija || conNombres || puntero || foco || selectorAbierto);
  const expandidaRef = useRef(expandida);
  expandidaRef.current = expandida;
  // En la app de escritorio, las zonas que arrastran la ventana (franja de
  // título y cabecera de página) no avisan a la página cuando el puntero entra
  // en ellas: al salir de la C por ahí, nunca llegaba el «pointerleave» y la C
  // quedaba ensanchada. Mientras está ensanchada, esas zonas dejan de arrastrar.
  useEffect(() => {
    document.documentElement.classList.toggle('riel-c-ensanchada', expandida);
    return () => document.documentElement.classList.remove('riel-c-ensanchada');
  }, [expandida]);

  // Variante B: el grupo Proyectos lista los proyectos y despliega el abierto.
  const conProyectos = Boolean(m?.conProyectos) && Boolean(objeto);
  const esProyectos = conProyectos && Boolean(objeto?.proyecto);
  const colorProyecto = esProyectos ? objeto.proyecto?.color ?? null : null;
  const listaProyectos = conProyectos ? proyectosDeLaC(objeto) : { fijados: [], activos: [], frentes: [], masProyectos: 0 };
  // Con un proyecto abierto: su bloque arriba y los demás bajo «Cambiar a».
  const { otros } = esProyectos ? cambiarDeProyecto(objeto) : { otros: [] };
  const claveContenido = `${modulo ? 'activo' : 'sin-modulo'}|${proyectoActivoId ?? ''}|${objeto?.proyecto?.id ?? ''}|${urgentes?.total ?? 0}|${(esProyectos ? otros : [...listaProyectos.fijados, ...listaProyectos.activos, ...listaProyectos.frentes]).map((p) => p.id).join(',')}+${listaProyectos.masProyectos}|${(m?.secciones ?? []).map((s) => s.id ?? s.label).join(',')}`;
  // Las secciones van en la clave: al encender un módulo en Ajustes (Presupuesto,
  // Riesgos, Cierre) la lista crecía y la C conservaba el alto anterior, con
  // las últimas filas cortadas (18 dic).

  const dibujar = useCallback((ahora) => {
    const host = hostRef.current;
    const med = medidas.current;
    if (!host || !med) return;
    const ancho = Math.max(0, valorEn(mov.current.ancho, ahora));
    const arriba = valorEn(mov.current.arriba, ahora);
    const alto = Math.max(0, valorEn(mov.current.alto, ahora));
    const riel = host.offsetWidth;
    const trazo = trazoRielC({
      riel, ancho, arriba, alto, total: host.clientHeight,
      concava: med.concava, convexa: med.convexa, inicioBorde: med.inicio,
    });
    rellenoRef.current?.setAttribute('d', `M0 0H${riel}V${host.clientHeight}H0Z`);
    brilloRef.current?.setAttribute('d', `M0 0H${riel}V${host.clientHeight}H0Z`);
    bordeRef.current?.setAttribute('d', trazo.borde);
    // Módulo activo y C como una sola pieza teñida (pestaña de carpeta).
    const dC = trazoC({
      riel, ancho, arriba, alto, concava: med.concava, convexa: med.convexa,
    });
    cRef.current?.setAttribute('d', dC);
    brilloCRef.current?.setAttribute('d', dC);
    const b = boton.current;
    pestanaRef.current?.setAttribute('d', b.visible ? trazoPestana({
      izquierda: b.izquierda, derecha: b.derecha, riel,
      arriba: valorEn(mov.current.pestana, ahora), alto: b.alto,
      radio: med.radio, filete: med.filete,
      avance: med.angosta ? ancho / med.angosta : 0,
    }) : '');
    const nav = navRef.current;
    if (nav) {
      nav.style.top = `${arriba}px`;
      nav.style.height = `${alto}px`;
      nav.style.width = `${ancho}px`;
    }
  }, [hostRef]);

  const animar = useCallback(() => {
    cancelAnimationFrame(raf.current);
    const paso = () => {
      const ahora = performance.now();
      dibujar(ahora);
      if (CLAVES.some((clave) => !terminada(mov.current[clave], ahora))) raf.current = requestAnimationFrame(paso);
    };
    paso();
  }, [dibujar]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const mover = (clave, hasta, { duracion, retraso = 0, curva }) => {
    const med = medidas.current;
    mov.current[clave] = haciaValor(mov.current[clave], hasta, {
      ahora: performance.now(),
      duracion: med.reducido ? 1 : duracion,
      retraso: med.reducido ? 0 : retraso,
      curva,
    });
  };
  const fijar = (clave, valor) => { mov.current[clave] = crearTransicion(valor); };

  // Mide los nombres para ensanchar la C lo justo (con tope de dos líneas).
  const medirTextos = () => {
    const lista = listaRef.current;
    const med = medidas.current;
    const item = lista?.querySelector('.riel-c-item');
    if (!lista || !med || !item) return;
    const estiloItem = getComputedStyle(item);
    const textos = [...lista.querySelectorAll('.riel-c-texto')];
    const estiloTexto = textos[0] ? getComputedStyle(textos[0]) : estiloItem;
    // Los nombres de proyecto tienen un poco más de lugar que las secciones;
    // el ancho de la C sale del tope de las secciones.
    const topes = textos.map((texto) => Number.parseFloat(getComputedStyle(texto).maxWidth) || med.angosta);
    const tope = topes.length ? Math.min(...topes) : med.angosta;
    const lienzo = (lienzoRef.current ||= document.createElement('canvas').getContext('2d'));
    lienzo.font = `${estiloTexto.fontWeight} ${estiloTexto.fontSize} ${estiloTexto.fontFamily}`;
    textos.forEach((texto, i) => {
      // Con margen para el peso del activo, que es más ancho que el de reposo.
      const ancho = Math.ceil(lienzo.measureText(texto.textContent ?? '').width * 1.08) + 1;
      texto.style.setProperty('--riel-c-texto-ancho', `${Math.min(ancho, topes[i])}px`);
    });
    const icono = item.querySelector('.riel-c-icono');
    med.expandida = anchoExpandido({
      margen: Number.parseFloat(estiloItem.paddingLeft) || 0,
      icono: icono ? icono.getBoundingClientRect().width : 0,
      separacion: Number.parseFloat(estiloItem.columnGap) || 0,
      // Ancho fijo (oleada 1): la C mide lo mismo en todos los grupos, así
      // el contenido no salta al cambiar de lugar.
      textos: [tope],
      tope,
    });
    // Con la C fija, la columna del riel mide lo que la C con nombres.
    hostRef.current?.parentElement?.style.setProperty('--riel-c-fija', `${med.expandida}px`);
  };

  // Destino de la forma: centrada en su módulo, alto natural de la lista y
  // ancho angosto o expandido.
  const objetivo = () => {
    const host = hostRef.current;
    const med = medidas.current;
    const lista = listaRef.current;
    const ancla = anclaDe(m?.id);
    const caja = host.getBoundingClientRect();
    const rect = ancla?.getBoundingClientRect();
    const centro = rect ? rect.top - caja.top + rect.height / 2 : host.clientHeight / 2;
    boton.current = rect
      ? { izquierda: rect.left - caja.left, derecha: rect.right - caja.left, alto: rect.height, visible: Boolean(modulo) }
      : { ...boton.current, visible: false };
    const alturaBoton = rect?.height ?? med.angosta;
    const minimo = med.inicio + med.margen + med.concava;
    const maximo = host.clientHeight - med.margen - med.concava;
    let natural = alturaBoton;
    if (lista) {
      lista.style.maxHeight = `${Math.max(0, maximo - minimo)}px`;
      natural = lista.scrollHeight;
    }
    // Fija o recogida, la C mide lo que su lista y queda junto a su grupo
    // (Gonzalo, 17 dic: «las subpestañas están en un contenedor que se cierra
    // con su alto»). Antes, fija, bajaba hasta el pie de la ventana y al
    // recogerse se encogía también a lo alto, no solo a lo ancho.
    const { arriba, alto } = ubicarC({ centro, alto: natural, minimo, maximo });
    return {
      arriba, alto, ancho: expandidaRef.current ? med.expandida : med.angosta,
      centro, boton: alturaBoton, botonArriba: centro - alturaBoton / 2,
    };
  };

  // El observador de tamaño vive todo el montaje: debe medir con el módulo
  // y el ancho de ahora, no con los del primer render.
  const objetivoRef = useRef(objetivo);
  objetivoRef.current = objetivo;

  // Abrir, cerrar, cambiar de módulo o de contenido.
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    medidas.current = leerMedidas(host);
    medirTextos();
    const med = medidas.current;
    const meta = objetivo();
    const antes = previo.current;
    const primera = antes.abierto === null;
    if (primera) fijar('pestana', meta.botonArriba);
    else mover('pestana', meta.botonArriba, { duracion: med.panel, curva: med.llegada });
    if (abierto && (primera || !antes.abierto)) {
      fijar('ancho', 0);
      fijar('arriba', meta.centro - meta.boton / 2);
      fijar('alto', meta.boton);
      mover('ancho', meta.ancho, { duracion: med.panel, curva: med.llegada });
      mover('arriba', meta.arriba, { duracion: med.panel, retraso: med.desfase, curva: med.llegada });
      mover('alto', meta.alto, { duracion: med.panel, retraso: med.desfase, curva: med.llegada });
    } else if (!abierto && primera) {
      fijar('ancho', 0);
      fijar('arriba', meta.centro - meta.boton / 2);
      fijar('alto', meta.boton);
    } else if (!abierto) {
      mover('ancho', 0, { duracion: med.base, curva: med.salida });
      mover('arriba', meta.centro - meta.boton / 2, { duracion: med.base, curva: med.salida });
      mover('alto', meta.boton, { duracion: med.base, curva: med.salida });
    } else {
      mover('ancho', meta.ancho, { duracion: med.panel, curva: med.llegada });
      mover('arriba', meta.arriba, { duracion: med.panel, curva: med.llegada });
      mover('alto', meta.alto, { duracion: med.panel, curva: med.llegada });
    }
    previo.current = { abierto, modulo: m?.id };
    animar();
  }, [abierto, m?.id, claveContenido, rielListo, fija]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ensancharse para leer los nombres; volver a la franja de iconos al salir.
  useLayoutEffect(() => {
    if (!medidas.current || !abierto) return;
    const med = medidas.current;
    const meta = objetivo();
    mover('ancho', meta.ancho, expandida
      ? { duracion: med.panel, curva: med.llegada }
      : { duracion: med.base, curva: med.salida });
    animar();
  }, [expandida]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ventana más alta o más baja: la forma se reubica sin animar.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof ResizeObserver === 'undefined') return undefined;
    const observador = new ResizeObserver(() => {
      if (!medidas.current) return;
      medidas.current = { ...leerMedidas(host), expandida: medidas.current.expandida };
      const meta = objetivoRef.current();
      const cerrada = !previo.current.abierto;
      fijar('ancho', cerrada ? 0 : meta.ancho);
      fijar('arriba', cerrada ? meta.centro - meta.boton / 2 : meta.arriba);
      fijar('alto', cerrada ? meta.boton : meta.alto);
      fijar('pestana', meta.botonArriba);
      animar();
    });
    observador.observe(host);
    return () => observador.disconnect();
  }, [hostRef, animar]); // eslint-disable-line react-hooks/exhaustive-deps

  // El bloque blanco abraza al proyecto abierto y sus secciones. Se mide aquí
  // (y no con un <ul> anidado) para que todas las filas sigan siendo hermanas:
  // así, al cambiar de proyecto, cada una viaja desde donde estaba.
  useLayoutEffect(() => {
    const lista = listaRef.current;
    if (!lista) return;
    const filas = [...lista.querySelectorAll('[data-en-bloque]')];
    const bloque = bloqueRef.current;
    if (bloque && filas.length) {
      const ultima = filas[filas.length - 1];
      bloque.style.top = `${filas[0].offsetTop}px`;
      bloque.style.height = `${ultima.offsetTop + ultima.offsetHeight - filas[0].offsetTop}px`;
    }
    const antes = lugares.current;
    const proyecto = objeto?.proyecto?.id ?? null;
    const ahora = new Map([...lista.querySelectorAll('[data-fila]')].map((fila) => [fila.dataset.fila, { fila, y: fila.offsetTop }]));
    const med = medidas.current;
    if (antes.proyecto && proyecto && antes.proyecto !== proyecto && antes.lista === lista && med && !med.reducido) {
      // Las filas ya entraron: moverlas de lugar no repite su aparición.
      lista.classList.add('is-asentada');
      lista.scrollTop = 0;
      const ease = getComputedStyle(lista).getPropertyValue('--ease-out').trim() || 'ease-out';
      ahora.forEach(({ fila, y }, id) => {
        const previa = antes.filas.get(id);
        if (previa === undefined || previa === y) return;
        // El elegido sube por encima de las secciones con su propio fondo, y el
        // que se deja aparece ya en su sitio: cruzando los dos, los nombres se
        // montaban unos sobre otros a mitad de camino.
        if (id === `p-${proyecto}`) {
          fila.animate?.([
            { transform: `translateY(${previa - y}px)`, zIndex: 2, background: 'var(--riel-c-pildora)', clipPath: 'inset(0 var(--space-1) round var(--radius-control))' },
            { transform: 'none', zIndex: 2, background: 'var(--riel-c-pildora)', clipPath: 'inset(0 var(--space-1) round var(--radius-control))' },
          ], { duration: med.panel, easing: ease });
          return;
        }
        if (id === `p-${antes.proyecto}`) {
          fila.animate?.([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: med.panel, easing: ease });
          return;
        }
        fila.animate?.([{ transform: `translateY(${previa - y}px)` }, { transform: 'none' }], { duration: med.panel, easing: ease });
      });
    }
    lugares.current = { lista, proyecto, filas: new Map([...ahora].map(([id, { y }]) => [id, y])) };
  });

  // La píldora viaja a la sección activa; el icono nuevo da un pequeño salto.
  useLayoutEffect(() => {
    const indicador = indicadorRef.current;
    const activo = listaRef.current?.querySelector('.riel-c-item.active');
    if (!indicador) return;
    if (!activo) {
      indicador.style.opacity = '0';
      return;
    }
    const nuevo = ultimoIndicador.current.elemento !== indicador;
    if (nuevo) indicador.classList.add('sin-transicion');
    const fila = activo.closest('li');
    indicador.style.opacity = '1';
    indicador.classList.toggle('en-bloque', fila.hasAttribute('data-en-bloque'));
    indicador.style.height = `${activo.offsetHeight}px`;
    indicador.style.transform = `translateY(${fila.offsetTop + activo.offsetTop}px)`;
    if (nuevo) {
      void indicador.offsetWidth;
      indicador.classList.remove('sin-transicion');
    } else if (ultimoIndicador.current.ruta !== location.pathname) {
      activo.classList.remove('is-pop');
      void activo.offsetWidth;
      activo.classList.add('is-pop');
    }
    ultimoIndicador.current = { elemento: indicador, ruta: location.pathname };
  });

  const alTeclear = (event) => {
    if (selectorAbierto || !navRef.current?.contains(event.target)) return;
    const items = [...navRef.current.querySelectorAll('.riel-c-item:not(.is-disabled)')];
    const indice = items.indexOf(document.activeElement);
    if (indice < 0) return;
    const ir = (i) => { event.preventDefault(); items[i]?.focus(); };
    if (event.key === 'ArrowDown') ir(Math.min(items.length - 1, indice + 1));
    else if (event.key === 'ArrowUp') ir(Math.max(0, indice - 1));
    else if (event.key === 'Home') ir(0);
    else if (event.key === 'End') ir(items.length - 1);
    else if (event.key === 'ArrowLeft' || event.key === 'Escape') {
      event.preventDefault();
      setFoco(false);
      onSalir?.();
    }
  };

  const reabierta = previo.current.abierto && previo.current.modulo !== m?.id;
  let indice = 0;

  // Una sección de la C (enlace con icono y nombre; con número si pide algo).
  const filaSeccion = (s, { sub = false } = {}) => {
    const aviso = (s.conAviso ?? (m.id === 'panorama' && s.id === 'estado-alertas')) && urgentes?.total > 0 ? urgentes : null;
    const base = s.to !== undefined ? s.to : seccionPath(m, s, proyectoActivoId);
    const to = aviso && base && aviso.alcance === 'mi-equipo' ? `${base}?alcance=mi-equipo` : base;
    const conteo = s.conteo ?? (sub ? objeto?.conteos?.[s.id] ?? null : null);
    // Plan y Gantt son el mismo lugar: Plan queda marcado en los dos modos.
    // Lo mismo con los lugares que viven dentro de otro (dueño, 12 dic):
    // Decisiones dentro de Bitácora; Esperas y Alertas dentro de Hoy.
    const tambien = estaDentroDe(s.sectionId, location.pathname);
    const Icono = s.Icon;
    const contenido = (
      <>
        <span className="riel-c-icono">
          {Icono && <Icono aria-hidden="true" />}
          {aviso && <b className="riel-c-aviso tnum" aria-hidden="true">{aviso.total}</b>}
        </span>
        <span className="riel-c-texto">{s.titulo}</span>
        {conteo && <b className="riel-c-conteo tnum" data-tono={conteo.tono} aria-hidden="true">{conteo.total}</b>}
      </>
    );
    return (
      <li key={s.id} className={sub ? 'riel-c-sub' : undefined} data-fila={conProyectos ? s.id : undefined} data-en-bloque={sub ? '' : undefined} style={{ '--i': indice++ }}>
        {to ? (
          <NavLink
            to={to}
            end
            className={({ isActive }) => `riel-c-item ${isActive || tambien ? 'active' : ''}`}
            onClick={alElegir}
            aria-label={aviso
              ? `${s.titulo}, ${aviso.total} para atender hoy${aviso.alcance === 'mi-equipo' ? ' de tu equipo' : ''}`
              : conteo ? `${s.titulo}, ${conteo.texto}` : undefined}
          >
            {contenido}
          </NavLink>
        ) : (
          // Sin proyecto elegido la sección se ve desactivada; no
          // desaparece en silencio (contrato §5.5).
          <span className="riel-c-item is-disabled" aria-disabled="true" title="Elige un proyecto">
            {contenido}
          </span>
        )}
      </li>
    );
  };

  // Un proyecto en la C: un clic lo abre en la misma sección que se está
  // viendo; el abierto lleva sus secciones debajo, con sus números. El segundo
  // clic de un doble clic no cuenta: la lista ya se movió y caería en otro.
  const filaProyecto = (p) => {
    const abiertoAqui = p.id === objeto.proyecto?.id;
    return [
      <li key={`p-${p.id}`} data-fila={`p-${p.id}`} data-en-bloque={abiertoAqui ? '' : undefined} style={{ '--i': indice++, '--p-color': colorPintado(p.color ?? undefined) }}>
        <button
          type="button"
          className={`riel-c-item riel-c-proyecto ${abiertoAqui ? 'is-abierto' : ''}`}
          aria-current={abiertoAqui ? 'true' : undefined}
          onClick={(event) => { if (event.detail < 2) objeto.onSeleccionar(p.id); }}
        >
          <span className="riel-c-icono"><IconoProyecto proyecto={p} size="estandar" /></span>
          <span className="riel-c-texto">{p.nombre}</span>
        </button>
      </li>,
      ...(abiertoAqui ? m.secciones.filter((s) => s.deProyecto && !s.soloPestana).map((s) => filaSeccion(s, { sub: true })) : []),
    ];
  };

  // Los activos que no caben: cuántos son y el camino a la lista completa.
  const filaMas = () => listaProyectos.masProyectos > 0 && objeto.onTodos && (
    <li key="mas-proyectos" data-fila="mas-proyectos" style={{ '--i': indice++ }}>
      <button type="button" className="riel-c-item riel-c-mas" onClick={objeto.onTodos}>
        <span className="riel-c-icono tnum">+{listaProyectos.masProyectos}</span>
        <span className="riel-c-texto">{listaProyectos.masProyectos === 1 ? 'proyecto más' : 'proyectos más'}</span>
      </button>
    </li>
  );

  return (
    <>
      <svg className={`riel-superficie ${expandida ? 'is-expandida' : ''} ${fija ? 'is-fija' : ''}`} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="riel-fondo" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="riel-superficie-fondo-a" />
            <stop offset="1" className="riel-superficie-fondo-b" />
          </linearGradient>
          {/* Vidrio sobrio del riel en iPad y PC (dueño, 13 dic): un brillo en
              diagonal sobre el relleno, la pieza activa más clara arriba y un
              canto claro que se apaga hacia abajo. Tokens --vidrio-riel-*. */}
          <linearGradient id="riel-brillo" x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0" className="riel-brillo-a" />
            <stop offset="0.4" className="riel-brillo-b" />
            <stop offset="1" className="riel-brillo-c" />
          </linearGradient>
          <linearGradient id="riel-activo" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="riel-activo-a" />
            <stop offset="1" className="riel-activo-b" />
          </linearGradient>
          {/* En coordenadas de la superficie, no de la caja del trazo: con
              las secciones cerradas el canto es una recta vertical, su caja
              no tiene ancho y un degradado por caja no se pinta (el riel se
              quedaba sin canto hasta volver a abrir las secciones). */}
          <linearGradient id="riel-canto" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100%">
            <stop offset="0" className="riel-canto-a" />
            <stop offset="0.35" className="riel-canto-b" />
            <stop offset="1" className="riel-canto-b" />
          </linearGradient>
        </defs>
        <path ref={rellenoRef} className="riel-superficie-relleno" />
        <path ref={brilloRef} className="riel-superficie-brillo" />
        <path ref={cRef} className="riel-superficie-activa riel-superficie-c" />
        <path ref={pestanaRef} className="riel-superficie-activa" />
        <path ref={brilloCRef} className="riel-superficie-brillo" />
        <path ref={bordeRef} className="riel-superficie-borde" />
      </svg>

      {m && (
        <nav
          ref={navRef}
          className={`riel-c ${esProyectos ? 'riel-c--objeto' : ''} ${abierto ? '' : 'is-cerrada'} ${expandida ? 'is-expandida' : ''} ${fija ? 'is-fija' : ''}`}
          aria-label={`Secciones de ${m.titulo}`}
          data-modulo={m.id}
          inert={!abierto}
          style={colorProyecto ? { '--p-color': colorPintado(colorProyecto) } : undefined}
          onPointerEnter={entrar}
          onPointerMove={entrar}
          onPointerLeave={salir}
          onFocus={(event) => { if (event.target.matches?.(':focus-visible')) setFoco(true); }}
          onBlur={(event) => { if (!navRef.current?.contains(event.relatedTarget)) setFoco(false); }}
          onKeyDown={alTeclear}
        >
          <ul
            key={`${m.id}-${abierto ? 'abierta' : 'cerrada'}`}
            ref={listaRef}
            className="riel-c-lista"
            style={reabierta ? { '--riel-c-inicio': 'var(--dur-stagger)' } : undefined}
          >
            {esProyectos && <li ref={bloqueRef} className="riel-c-bloque" aria-hidden="true" />}
            <li ref={indicadorRef} className="riel-c-indicador" aria-hidden="true" />
            {conProyectos ? (
              <>
                {esProyectos ? [
                  ...filaProyecto(objeto.proyecto),
                  otros.length > 0 && <li key="cambiar" data-fila="cambiar" className="riel-c-rotulo riel-c-cambiar" aria-hidden="true"><span>Cambiar a</span></li>,
                  ...otros.flatMap((p) => filaProyecto(p)),
                  filaMas(),
                ] : (
                  <>
                    {listaProyectos.fijados.length > 0 && <li className="riel-c-rotulo" aria-hidden="true">Fijados</li>}
                    {listaProyectos.fijados.map((p) => filaProyecto(p))}
                    {listaProyectos.activos.length > 0 && <li className="riel-c-rotulo" aria-hidden="true">Activos</li>}
                    {listaProyectos.activos.map((p) => filaProyecto(p))}
                    {filaMas()}
                    {listaProyectos.frentes.length > 0 && <li className="riel-c-rotulo" aria-hidden="true">Trabajo interno</li>}
                    {listaProyectos.frentes.map((p) => filaProyecto(p))}
                  </>
                )}
                {/* Sin proyectos en la lista, la raya quedaba sola arriba. */}
                {(esProyectos || listaProyectos.fijados.length + listaProyectos.activos.length + listaProyectos.frentes.length > 0) && (
                  <li className="riel-c-separador" data-fila="separador" aria-hidden="true" />
                )}
                {m.secciones.filter((s) => !s.deProyecto).map((s) => filaSeccion(s))}
                {objeto.onNuevo && (
                <li data-fila="nuevo" style={{ '--i': indice++ }}>
                  <button type="button" className="riel-c-item riel-c-accion" onClick={objeto.onNuevo}>
                    <span className="riel-c-icono"><IconAgregar aria-hidden="true" /></span>
                    <span className="riel-c-texto">Nuevo proyecto</span>
                  </button>
                </li>
                )}
              </>
            ) : m.secciones.map((s) => filaSeccion(s))}
          </ul>
        </nav>
      )}
    </>
  );
}
