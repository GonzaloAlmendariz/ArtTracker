// Una nota que se entiende mientras se escribe: lo que el editor necesita saber
// de la pantalla (`puente`), lo que va en gris, lo que se pregunta y el menú de
// cada cápsula. Lo usan Notas › Escribir y la ventana que pide explicar un
// cambio del cronograma (proyectos/ExplicarCambio.jsx).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { colorPintado } from '../../../lib/colorProyecto.js';
import { conFecha, conQuien, valeOfrecer } from '../../../lib/notas-plan/completar.js';
import { aTexto } from '../../../lib/notas-plan/documento.js';
import { alCorrerCapsula, duracion, fechaComo, otraActividad } from '../../../lib/notas-plan/edicion.js';
import { anclaDe, conSuPersona, conSuTipo, fraseEn, proyectoEn } from '../../../lib/notas-plan/nota.js';
import { dichoEn, seAprende } from '../../../lib/notas-plan/nombres-aprendidos.js';
import { conSuDia, conSuNombre } from '../../../lib/notas-plan/por-confirmar.js';
import { claveDeEstampa } from './EstampasDeCapsulas.jsx';
import { cajaDe, conAnclas, contestarCon, CorregirAlTerminar, CLAVE_LECTURA, LecturaDeNota, lecturaDe, reemplazar, releer } from './lectura-en-editor.js';

const SALIDA_DEL_MENU = 360;
// Lo gris sale en una pausa corta; a mitad de una palabra rápida distrae.
const PAUSA_ANTES_DE_OFRECER = 260;
const conMenuAbierto = (linea) => /(?:^|\s)[@#$/][^@#$/\n]{0,28}$/.test(linea);
const ultimaFrase = (linea) => {
  let desde = 0;
  for (const m of linea.matchAll(/[.;]\s+/g)) desde = m.index + m[0].length;
  return linea.slice(desde);
};
const conRaton = () => Boolean(window.matchMedia?.('(pointer: fine)').matches);

// La respuesta elegida se encoge hacia la palabra que la causó y las demás se van
// antes: se ve a qué frase entró.
function entraEnSuFrase(view, x, nota, boton) {
  const caja = view.dom.closest('.np-hoja, .exp-cambio')?.querySelector('.np-preguntas');
  const elegida = boton ?? caja?.querySelector('button[data-marcada]');
  const capsula = nota.capsulas.find((c) => (x.v ? c.k === 'ver' && c.i === x.v.i : c.k === 'act' && c.i >= x.ini && c.i < x.fin));
  if (!elegida || !caja?.contains(elegida) || !capsula || !elegida.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const copiaDe = (el, clase) => {
    const r = el.getBoundingClientRect();
    const copia = document.createElement('div');
    copia.className = clase;
    copia.setAttribute('aria-hidden', 'true');
    copia.inert = true;
    copia.append(el.cloneNode(true));
    Object.assign(copia.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    caja.parentElement.append(copia);
    return copia;
  };
  const vuela = (copia, cuadros, duration) => { copia.animate(cuadros, { duration, easing: 'cubic-bezier(.22, .8, .26, 1)', fill: 'forwards' }); window.setTimeout(() => copia.remove(), duration); };
  elegida.style.visibility = 'hidden';
  vuela(copiaDe(caja, 'np-se-va'), [{ opacity: 1 }, { opacity: 0 }], 110);
  elegida.style.visibility = '';
  const r = elegida.getBoundingClientRect();
  const a = cajaDe(view, capsula);
  const x0 = (a.left + a.right - r.left - r.right) / 2;
  const y0 = (a.top + a.bottom - r.top - r.bottom) / 2;
  vuela(copiaDe(elegida, 'np-pregunta np-entra'), [{ opacity: 1, transform: 'none' }, { opacity: 0.9, offset: 0.55 }, { opacity: 0, transform: `translate(${x0}px, ${y0}px) scale(.35)` }], 340);
}

// El nombre de la línea que se tocó viaja hasta su frase en la hoja.
export function vuelaALaHoja(view, { i, l }, nombre) {
  if (!nombre?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const r = nombre.getBoundingClientRect();
  const a = cajaDe(view, { i, l });
  const copia = document.createElement('div');
  copia.className = 'np-vuela';
  copia.setAttribute('aria-hidden', 'true');
  copia.textContent = nombre.textContent;
  Object.assign(copia.style, { left: `${r.left}px`, top: `${r.top}px`, maxWidth: `${r.width}px` });
  view.dom.closest('.np-hoja').append(copia);
  copia.animate([
    { opacity: 1, transform: 'none' },
    { opacity: 1, offset: 0.7 },
    { opacity: 0, transform: `translate(${a.left - r.left}px, ${a.top - r.top}px)` },
  ], { duration: 460, easing: 'cubic-bezier(.22, .8, .26, 1)', fill: 'forwards' });
  window.setTimeout(() => copia.remove(), 460);
}

// `sigue(frase, proyectoId, tras)`: lo que va en gris después de lo escrito;
// `tras`: Tab acaba de poner la palabra anterior.
// `minimo`: con menos letras por poner no se ofrece.
export function useNotaViva({ taller, base, temas = [], aparte = false, aclarar = false, anclasIniciales = [], sigue, valeLaPena = valeOfrecer, guardar, alCorrer = () => {} }) {
  const [editor, setEditor] = useState(null);
  const [leido, setLeido] = useState(null);
  const [menu, setMenu] = useState(null);
  // La opción marcada de lo que se pregunta.
  const [marcada, setMarcada] = useState({ clave: null, n: 0 });
  const [puente] = useState(() => ({ taller, base, aclarar, sugerida: '', anclasIniciales }));

  Object.assign(puente, {
    taller,
    base,
    temas,
    aparte,
    aclarar,
    iconoDePersona: (pid, nombre) => {
      const id = taller.de(pid)?.base.personas.find((p) => p.n === nombre)?.id;
      return id ? claveDeEstampa('persona', id) : 'fuera';
    },
    correrCapsula: (capsula, dicho, k) => alCorrerCapsula(capsula, dicho, k, taller),
    sigue: (hasta, tras) => sigue(ultimaFrase(hasta.slice(hasta.lastIndexOf('\n') + 1).replace(/^- /, '')), puente.donde ?? base, tras),
    callar: () => { puente.callado = puente.firma; puente.alLeer(puente.view); },
    guardar,
    alCorrer,
    abrirMenu: (capsula, view) => abrirMenuDe(capsula, view),
    alLeer: (view) => {
      if (!view || view.isDestroyed) return;
      puente.view = view;
      const estado = CLAVE_LECTURA.getState(view.state);
      const { nota, documento } = estado;
      const { selection } = view.state;
      const cursor = aTexto(documento, selection.from);
      const donde = proyectoEn(nota, cursor, puente.base);
      puente.donde = donde;
      puente.firma = `${cursor}|${nota.texto}`;
      const linea = nota.texto.slice(nota.texto.lastIndexOf('\n', cursor - 1) + 1, cursor).replace(/^- /, '');
      const ofrece = view.hasFocus() && !view.composing && selection.empty && puente.callado !== puente.firma
        && (linea.trim() || puente.desdeElInicio) && !nota.texto.slice(cursor).trim() && !conMenuAbierto(linea)
        && !nota.contextos.some((c) => cursor > c.i && cursor <= c.i + c.l);
      // Tab acaba de poner una palabra: la siguiente se ofrece sin teclear nada.
      const tras = puente.trasTab != null && puente.trasTab === nota.texto.slice(0, cursor);
      const sugerida = ofrece ? sigue(ultimaFrase(linea), donde, tras) : '';
      // Si se teclea lo mismo que estaba en gris, sigue a la vista.
      const continua = sugerida && puente.mostrada && puente.mostrada.endsWith(sugerida) && nota.texto.startsWith(puente.mostradaEn);
      const nueva = !continua && valeLaPena(sugerida);
      window.clearTimeout(puente.esperaGris);
      puente.mostrarYa = null;
      const mostrar = (gris) => {
        puente.sugerida = gris;
        if (gris && !continua) { puente.mostrada = gris; puente.mostradaEn = nota.texto; }
        setLeido({ estado, cursor, donde, firma: puente.firma, sugerida: gris, pos: selection.from });
      };
      if (!sugerida) puente.mostrada = '';
      mostrar(continua || (nueva && tras) ? sugerida : '');
      if (nueva && !tras) {
        puente.mostrarYa = () => {
          window.clearTimeout(puente.esperaGris);
          puente.mostrarYa = null;
          if (!view.isDestroyed) mostrar(sugerida);
          return true;
        };
        puente.esperaGris = window.setTimeout(puente.mostrarYa, PAUSA_ANTES_DE_OFRECER);
      }
    },
  });
  const extensiones = useMemo(() => [
    LecturaDeNota.configure({ puente: () => puente }),
    CorregirAlTerminar.configure({ puente: () => puente }),
  ], [puente]);
  useEffect(() => { if (editor && !editor.isDestroyed) releer(editor.view); }, [editor, taller, base]);

  const enfocar = () => { if (conRaton()) editor?.view.focus(); };

  // Contestar: la opción elegida mueve el plan; sin opción, la frase se queda
  // como texto. Si no decía de qué actividad habla, su nombre se escribe.
  const contestar = (x, op, boton = null) => {
    const { view } = editor;
    const { nota: actual, anclas } = lecturaDe(editor);
    const viva = actual.lecturas.find((y) => y.op.o === 'duda' && y.ini === x.ini && y.op.c.o === x.op.c.o) ?? x;
    if (op) entraEnSuFrase(view, viva, actual, boton);
    const t = op && taller.de(viva.pid).base.t.find((y) => y.id === op.t);
    const dicho = seAprende(viva, op) ? dichoEn(actual.texto, viva, actual.capsulas) : '';
    const ancla = { ...anclaDe(viva, op), ...(dicho ? { dicho } : {}) };
    const cambio = op?.o === 'leccion' ? conSuTipo(viva, op) : op?.o === 'quien' ? conSuPersona(viva, op) : op?.o === 'otro' ? null : t ? conSuNombre(actual.texto, viva, t) : op && conSuDia(actual.texto, viva, op);
    if (cambio) {
      const corre = cambio.t.length - cambio.l;
      const cursor = aTexto(CLAVE_LECTURA.getState(view.state).documento, view.state.selection.from);
      reemplazar(view, cambio, {
        cursor: cursor === cambio.i + cambio.l ? 'final' : null,
        anclas: [...anclas.map((a) => (a.i >= cambio.i + cambio.l ? { ...a, i: a.i + corre, ...(a.f == null ? {} : { f: a.f + corre }) } : a)), { ...ancla, i: cambio.i + cambio.t.length - 1 }],
      });
    } else contestarCon(view, [...anclas, ancla]);
    setMarcada({ clave: null, n: 0 });
    enfocar();
  };

  // ── Menú de una cápsula ─────────────────────────────────────────────────
  // Espera a que el globo termine de salir; si mientras tanto se abrió otro,
  // ese se queda.
  const alCerrarMenu = useCallback((id) => {
    window.setTimeout(() => setMenu((m) => (m?.id === id ? null : m)), SALIDA_DEL_MENU);
  }, []);
  const abrirMenu = (datos) => setMenu({ ...datos, id: Date.now(), color: colorPintado(taller.proyectos.find((p) => p.id === datos.pid)?.proyecto.color ?? 'var(--primary)') });
  const abrirMenuDe = (capsula, view) => {
    const actual = CLAVE_LECTURA.getState(view.state).nota;
    const suya = actual.lecturas.find((x) => x.op.o !== 'sobre' && capsula.i >= x.ini && capsula.i < x.fin) ?? null;
    const deQuien = taller.de(capsula.pid);
    const datos = { capsula, pid: capsula.pid, frase: capsula.k === 'per' ? null : suya, caja: cajaDe(view, capsula) };
    if (capsula.k === 'per') abrirMenu({ ...datos, clase: 'persona', personas: deQuien.lector.quienes(deQuien.base) });
    else if (capsula.k === 'act') abrirMenu({ ...datos, clase: 'actividad', actividades: deQuien.base.t.filter((t) => !t.madre || t.id === capsula.v) });
    else if (capsula.k === 'dur') abrirMenu({ ...datos, clase: 'dias' });
    else if (capsula.k === 'ver') abrirMenu({ ...datos, clase: 'tipo' });
    else if (capsula.k === 'fec') {
      // Una fecha suelta al lado de una actividad puede ser su cierre.
      const [desde, hasta] = fraseEn(actual.texto, capsula.i);
      const cerca = suya ? [] : [...new Set(actual.capsulas.filter((c) => c.k === 'act' && c.i >= desde && c.i < hasta).map((c) => c.v))];
      abrirMenu({ ...datos, clase: 'fecha', actividades: cerca.map((id) => deQuien.base.t.find((t) => t.id === id)).filter(Boolean) });
    }
  };
  const verOtras = (x, boton) => {
    const deQuien = taller.de(x.pid);
    const caja = boton.getBoundingClientRect();
    if (x.sinEntender) { abrirMenu({ pid: x.pid, caja, clase: 'fecha', capsula: null, deLaPregunta: x }); return; }
    if (x.op.c.o === 'pend') { abrirMenu({ pid: x.pid, caja, clase: 'fecha', capsula: null, deLaPregunta: x }); return; }
    abrirMenu({ pid: x.pid, caja, clase: 'actividad', capsula: null, deLaPregunta: x, actividades: deQuien.base.t.filter((t) => !t.hecho && !t.conHora && !x.opciones.some((o) => o.t === t.id)).sort((a, b) => a.b - b.b) });
  };
  const elegirEnMenu = (que, valor) => {
    const { capsula, completa, frase, deLaPregunta } = menu;
    const { view } = editor;
    if (menu.alElegirDia) { menu.alElegirDia(valor); return; }
    if (deLaPregunta) { contestar(deLaPregunta, { ...(deLaPregunta.sinEntender ? { o: 'fin', t: deLaPregunta.op.t } : deLaPregunta.op.c), ...(que === 'fecha' ? { v: valor } : { t: valor.id }) }); return; }
    const { nota: actual, anclas } = lecturaDe(editor);
    if (menu.deLugar) {
      const { ini, fin } = menu.deLugar;
      conAnclas(view, [...anclas.filter((a) => !(a.k === 'en' && a.i >= ini && a.i < fin)), { k: 'en', i: ini, m: valor.id }]);
      enfocar();
      return;
    }
    const poner = (cambio) => reemplazar(view, cambio);
    if (completa) {
      const [i, l, t] = que === 'persona' ? conQuien(actual.texto, completa, valor) : conFecha(actual.texto, completa, valor);
      poner({ i, l, t });
    } else if (que === 'persona') poner({ i: capsula.i, l: capsula.l, t: valor });
    else if (que === 'actividad') poner(otraActividad(actual.texto, capsula, valor.n));
    else if (que === 'fecha') poner({ i: capsula.i, l: capsula.l, t: fechaComo(actual.texto.slice(capsula.i, capsula.i + capsula.l), valor) });
    else if (que === 'dias') poner({ i: capsula.i, l: capsula.l, t: duracion(valor, { ...capsula.v, sem: false }) });
    else if (que === 'fin') conAnclas(view, [...anclas, { k: 'fin', i: capsula.i, t: valor }]);
    else if (que === 'tipo') conAnclas(view, [...anclas.filter((a) => !(a.k === 'tipo' && a.i === capsula.i)), { k: 'tipo', i: capsula.i, a: valor }]);
    else if (que === 'firme') conAnclas(view, [...anclas, { k: 'firme', i: capsula.i }]);
    else if (que === 'solo') conAnclas(view, [...anclas, frase.op.o === 'duda' ? anclaDe(frase, null) : { k: 'solo', i: capsula.i, o: frase.op.o }]);
    enfocar();
  };

  return { puente, editor, setEditor, extensiones, leido, enfocar, marcada, setMarcada, contestar, menu, abrirMenu, alCerrarMenu, verOtras, elegirEnMenu };
}

// Dónde va lo gris: junto al cursor, y la hoja crece si baja a otro renglón.
export function useLoGris({ editor, leido, hoja }) {
  const fantasma = useRef(null);
  const [lugar, setLugar] = useState(null);
  const sugerida = leido?.sugerida ?? '';
  useLayoutEffect(() => {
    if (!sugerida || !editor || editor.isDestroyed || !hoja.current) { setLugar(null); return undefined; }
    const medir = () => {
      if (editor.isDestroyed || !hoja.current) return null;
      const caja = hoja.current.getBoundingClientRect();
      const c = editor.view.coordsAtPos(leido.pos);
      // La letra va al medio de su renglón: lo gris empieza donde el renglón.
      const renglon = parseFloat(getComputedStyle(editor.view.dom).lineHeight) || c.bottom - c.top;
      return { top: (c.top + c.bottom - renglon) / 2 - caja.top, sangria: Math.min(c.right - caja.left, caja.width - 4) };
    };
    setLugar(medir());
    // Lo que se acaba de entender todavía se está abriendo: lo gris va con el cursor.
    const hasta = performance.now() + 320;
    let cuadro = requestAnimationFrame(function seguirCursor() {
      const ahora = medir();
      if (!ahora) return;
      setLugar((l) => (l && Math.abs(l.top - ahora.top) < 0.5 && Math.abs(l.sangria - ahora.sangria) < 0.5 ? l : ahora));
      if (performance.now() < hasta) cuadro = requestAnimationFrame(seguirCursor);
    });
    return () => cancelAnimationFrame(cuadro);
  }, [sugerida, leido, editor, hoja]);
  useLayoutEffect(() => {
    const el = hoja.current;
    if (!el) return;
    const f = fantasma.current;
    // Más alto que lo escrito solo si lo gris baja a otro renglón.
    el.style.minHeight = '';
    if (lugar && f && f.offsetTop + f.offsetHeight > el.offsetHeight) el.style.minHeight = `${f.offsetTop + f.offsetHeight}px`;
  }, [lugar, hoja]);
  return { lugar, fantasma, sugerida };
}
