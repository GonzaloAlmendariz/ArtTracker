// La ventana que sale al mover algo en el cronograma: pide escribirlo en Notas
// (dueño, 23 dic). Se escribe con el mismo editor de Notas, con la frase y los
// porqués más probables a mano, y solo se guarda cuando lo escrito dice lo que
// se movió. Mientras está abierta nada se ha guardado: "No mover" lo devuelve.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useToast } from '@astryxdesign/core/Toast';
import AvisoBorrador from '../../components/AvisoBorrador.jsx';
import EditorRico from '../../components/EditorRico.jsx';
import { aplicarConDeshacer } from '../../components/avisoDeshacer.jsx';
import { Avatar } from '../../components/ui.jsx';
import { crucesAlMover } from '../../lib/cruces.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { COLECCIONES_OPERACION } from '../../lib/deshacer.js';
import { IconEstadoPendiente, IconFijar, IconHecha, IconRiesgo, IconSecCalendario } from '../../lib/icons.js';
import { efectoDe, frasesDe, grisDelCambio, razonesDe } from '../../lib/notas-plan/ayudas-del-cambio.js';
import { comoDice, conLoMovido, docDe, leerCambio } from '../../lib/notas-plan/cambio-del-cronograma.js';
import { corta, deIso } from '../../lib/notas-plan/dias.js';
import { duracion, fechaComo } from '../../lib/notas-plan/edicion.js';
import { opcionesDeLoQueSigue } from '../../lib/notas-plan/lo-que-sigue.js';
import { recordarCambio } from '../../lib/ultimo-cambio.js';
import { registrarExtras } from '../../lib/registro-reporte.js';
import { aplicarLote } from '../../lib/operaciones/index.js';
import { actividadesDeProyecto } from '../../lib/reuniones.js';
import { rangoMicro } from '../../lib/domain.js';
import { ignorarSegundoClic } from '../../lib/toque.js';
import { responsablesActivos } from '../../lib/team-management.js';
import EstampasDeCapsulas from '../bitacora/escribir/EstampasDeCapsulas.jsx';
import MenuCapsula from '../bitacora/escribir/MenuCapsula.jsx';
import PorConfirmar from '../bitacora/escribir/PorConfirmar.jsx';
import { aceptarLoQueSigue, asentar, lecturaDe, reemplazar, releer } from '../bitacora/escribir/lectura-en-editor.js';
import { useLoGris, useNotaViva } from '../bitacora/escribir/useNotaViva.js';
import '../bitacora/escribir/escribir.css';
import './explicar-cambio.css';

const CTX = { canal: 'interfaz' };
const LIMITE = 3000;
// Cómo quedó, para el aviso de guardado: con el día en que termina, como la ventana.
const enQueDias = ({ inicio, fin }) => (inicio === fin ? `Pasa al ${corta(deIso(fin))}` : `Va del ${corta(deIso(inicio))} al ${corta(deIso(fin))}`);
const comoQuedo = ({ antes, ahora }) => (ahora.fecha && ahora.fecha !== antes.fecha ? enQueDias(rangoMicro({ dias: antes.dias, ...ahora }))
  : ahora.inicio && ahora.fin && (ahora.inicio !== antes.inicio || ahora.fin !== antes.fin) ? `Va del ${corta(deIso(ahora.inicio))} al ${corta(deIso(ahora.fin))}`
    : ahora.dias && ahora.dias !== antes.dias ? `Dura ${duracion(ahora.dias)}` : 'Cambia de responsable');
const SALIDA = 500; // tope: se quita cuando la animación termina
const PAUSA_DE_FLECHAS = 900;
const ESPERA_DE_HOJA = 320; // ya subió y dejó de crecer
const CRECE = 170; // lo que gana de alto la ventana con los porqués
const ROTULO = { inicio: 'Inicio', fin: 'Fin', fecha: 'Fecha', dias: 'Duración', quienes: 'Responsable' };
const conRaton = () => Boolean(window.matchMedia?.('(pointer: fine)').matches);
const enTelefono = () => Boolean(window.matchMedia?.('(max-width: 767px)').matches);
const quieto = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// Cada dato que cambió, con su marca: lista cuando la nota ya lo dice.
// `alMover`: nulo si no se puede dejar como dice la nota.
function Parte({ parte, porId, alCorregir, alMover }) {
  const { campo, de, a, listo, dice } = parte;
  const gente = campo === 'quienes';
  const decir = (v) => (gente ? v.map((id) => porId(id)?.nombre ?? '').filter(Boolean).join(', ') || 'Sin responsable' : campo === 'dias' ? duracion(v) : corta(deIso(v)));
  const Icono = listo ? IconHecha : dice ? IconRiesgo : IconEstadoPendiente;
  return (
    <li data-estado={listo ? 'listo' : dice ? 'otro' : 'falta'}>
      <Icono key={listo ? 'si' : dice ? 'otro' : 'no'} role="img" aria-label={listo ? 'Escrito' : dice ? 'La nota dice otra cosa' : 'Por escribir'} />
      <span className="exp-rotulo">{ROTULO[campo]}</span>
      <span className="exp-dato tnum">
        {de !== a && <s>{decir(de)}</s>}
        {gente && a.map((id) => porId(id)).filter(Boolean).map((r) => <Avatar key={r.id} resp={r} />)}
        <b>{decir(a)}</b>
      </span>
      {!listo && !dice && <span className="exp-falta" aria-hidden="true">Falta</span>}
      {dice && (
        <span className="exp-otro">
          <span>La nota dice <b className="tnum">{decir(dice)}</b></span>
          <span className="exp-otro-botones">
            <button type="button" onClick={alCorregir}>Corregir la nota</button>
            {alMover && <button type="button" onClick={alMover}>{gente ? `Cambiar a ${decir(dice)}` : campo === 'dias' ? `Dejar en ${decir(dice)}` : `Mover al ${decir(dice)}`}</button>}
          </span>
        </span>
      )}
    </li>
  );
}

// `movidas`: lo que se movió (lib/notas-plan/cambio-del-cronograma.js).
// `reunion`: { id, fecha } si hay una en marcha: la nota queda en ella.
// `anclaDe(clave)`: la caja de la barra que se movió. `alTapar(clave, y)`: la
// hoja del teléfono cubre desde esa altura. `alVer(datos)`: el plan que se dibuja
// mientras se escribe. `alProponer`: mover otra vez lo mismo, a lo que dice la
// nota. `alCerrar()`: se guardó o se dejó como estaba. `porTecla`: se está
// moviendo con las flechas.
// `borrador`: lo que se escribió antes de cambiar de pantalla (useCambioPropuesto).
// `seVa`: la barra volvió a su sitio y ya no hay nada que explicar.
export default function ExplicarCambio(entradas) {
  const [saliendo, setSaliendo] = useState(false);
  // Al irse se queda con lo que mostraba: los datos ya cambiaron.
  const quieta = useRef(entradas);
  if (!saliendo) quieta.current = entradas;
  const { data, mutate, taller, movidas, hoy, reunion = null, seVa = false, llama = 0, anclaDe, porTecla = null, alTapar, alProponer, alVer, alCerrar, borrador } = quieta.current;
  const toast = useToast();
  const [texto, setTexto] = useState(borrador.recuperado?.texto ?? '');
  const [error, setError] = useState(null);
  const [avisa, setAvisa] = useState(0);
  const [verTodas, setVerTodas] = useState(false);
  const raiz = useRef(null);
  const hoja = useRef(null);
  const pid = movidas[0].proyectoId;
  const proyecto = data.proyectos.find((p) => p.id === pid);
  const obra = taller.de(pid);
  const personas = useMemo(() => responsablesActivos(data), [data]);
  const porId = (id) => (data.responsables ?? []).find((r) => r.id === id) ?? null;
  const porNombre = (n) => porId(obra.base.personas.find((p) => p.n === n)?.id);

  // La frase y los porqués de cada cosa que se movió.
  const ayudas = useMemo(() => movidas.map((m) => {
    const frases = frasesDe(m, { data, taller, hoy });
    return { clave: m.clave, frases, razones: razonesDe(m, frases[0], { data, taller, hoy }) };
  }), [movidas, data, taller, hoy]);

  const leerDoc = (doc, anclas) => leerCambio({ data, taller, doc, movidas, hoy, reunion, anclas });
  // Lo primero que falta escribir: de ahí salen las ayudas.
  const ayudaPara = (r) => ayudas[Math.max(0, r.filas.findIndex((f) => !f.listo))] ?? ayudas[0];
  const memoria = useRef(null);
  const leerAhora = (nota, anclas, doc) => {
    if (memoria.current?.texto !== nota.texto || memoria.current?.anclas !== anclas || memoria.current?.movidas !== movidas || memoria.current?.data !== data) {
      memoria.current = { texto: nota.texto, anclas, movidas, data, r: leerDoc(doc, anclas) };
    }
    return memoria.current.r;
  };

  const { puente, editor, setEditor, extensiones, leido, enfocar, marcada, setMarcada, contestar, menu, alCerrarMenu, verOtras, elegirEnMenu } = useNotaViva({
    taller, base: pid, anclasIniciales: borrador.recuperado?.anclas ?? [],
    sigue: (linea, id, tras) => {
      const { view } = puente;
      if (!view) return '';
      const estado = lecturaDe(editor) ?? null;
      const r = estado ? leerAhora(estado.nota, estado.anclas, view.state.doc.toJSON()) : leerDoc(docDe(linea), []);
      const { frases, razones } = ayudaPara(r);
      return grisDelCambio(linea, { frases, razones, escrito: r.escrito, porque: r.porque }) || (r.escrito ? '' : obra.completar.sigue(taller.de(id ?? pid).plan, linea, tras));
    },
    guardar: () => guardar(),
  });
  puente.desdeElInicio = true;
  // Si se vuelve a mover, lo que estaba en gris hablaba de lo de antes.
  const movidasPrevias = useRef(movidas);
  useEffect(() => {
    if (movidasPrevias.current === movidas) return;
    movidasPrevias.current = movidas;
    if (!editor || editor.isDestroyed) return;
    releer(editor.view);
    puente.mostrarYa?.();
  }, [movidas, editor, puente]);
  const anclasEscritas = leido ? leido.estado.anclas : borrador.recuperado?.anclas;
  useEffect(() => { if (!saliendo) borrador.alEscribir({ texto, anclas: anclasEscritas ?? [] }); }, [texto, anclasEscritas]); // eslint-disable-line react-hooks/exhaustive-deps
  const gris = useLoGris({ editor, leido, hoja });
  const { fantasma } = gris;
  const loGris = useRef(gris);
  if (!saliendo) loGris.current = gris; // al irse se queda como estaba
  const { lugar, sugerida } = loGris.current;

  // Mientras se teclea se mira lo que ya no va a cambiar, como en Notas.
  const estado = leido?.estado ?? null;
  const lectura = useMemo(() => (estado ? leerAhora(estado.nota, estado.anclas, editor ? editor.getJSON() : docDe(texto)) : leerDoc(docDe(''), [])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [estado, editor, movidas, data, taller]);
  const { filas, escrito, porque, dudas } = lectura;
  const { frases, razones } = ayudaPara(lectura);

  // El cronograma se dibuja con lo que se movió y lo que se mueve con ello.
  const previo = useMemo(() => efectoDe(movidas, { data, taller, hoy, reunion }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ayudas]);
  const dibujo = useMemo(() => conLoMovido(escrito ? lectura.datos : previo.datos, movidas), [escrito, lectura, previo, movidas]);
  useLayoutEffect(() => { alVer(dibujo); }, [dibujo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Si lo que viene detrás se corre o no con el cambio.
  const tecleando = Boolean(estado && !estado.asentada);
  const deLoQueSigue = useMemo(() => {
    if (!escrito || tecleando) return [];
    const suya = lectura.lecturas.findLast((x) => movidas.some((m) => m.clave === x.op.t));
    return suya ? opcionesDeLoQueSigue({ taller, base: obra.base, lecturas: lectura.lecturas, texto: lectura.nota.texto, cerca: suya }) : [];
  }, [escrito, tecleando, lectura, movidas, taller, obra]);

  // ── Lo que se pregunta ──────────────────────────────────────────────────
  const pregunta = !tecleando && texto.trim() ? dudas[0] ?? null : null;
  const elegidaAhora = pregunta && marcada.clave === pregunta.clave ? Math.min(marcada.n, pregunta.opciones.length - 1) : 0;
  const conTab = !sugerida && !tecleando;
  puente.confirmar = pregunta && conTab ? () => { contestar(pregunta, pregunta.opciones[elegidaAhora]); return true; } : null;
  // Sin nada escrito, Escape cierra; lo gris no se quita primero.
  if (!texto.trim()) puente.callar = () => salir();
  puente.descartar = () => { if (pregunta) contestar(pregunta, null); else salir(); return true; };

  // ── Escribir con un toque ───────────────────────────────────────────────
  // Va al final de lo escrito, en la misma oración.
  const unir = (frase, { nueva = false } = {}) => {
    const { nota } = lecturaDe(editor);
    const limpio = nota.texto.replace(/[\s.;,]+$/, '');
    const abierto = limpio.match(/\s(?:porque|para|por)$/)?.[0];
    const une = !limpio ? '' : nueva ? '. ' : ' ';
    const base = abierto && !nueva ? limpio.length - abierto.length : limpio.length;
    reemplazar(editor.view, { i: base, l: nota.texto.length - base, t: `${une}${frase}` }, { cursor: 'final' });
    enfocar();
  };
  const corregir = (fila, parte) => {
    const { nota } = lecturaDe(editor);
    const fecha = typeof parte.dice === 'string' && nota.capsulas.findLast((c) => c.k === 'fec' && c.v === deIso(parte.dice));
    if (fecha) { reemplazar(editor.view, { i: fecha.i, l: fecha.l, t: fechaComo(nota.texto.slice(fecha.i, fecha.i + fecha.l), deIso(parte.a)) }); enfocar(); return; }
    const dias = nota.capsulas.findLast((c) => c.k === 'dur');
    const n = parte.campo === 'dias' ? parte.a : typeof parte.a === 'string' ? taller.dif(deIso(parte.de), deIso(parte.a)) : 0;
    const dicho = parte.campo === 'dias' ? parte.dice : typeof parte.dice === 'string' ? taller.dif(deIso(parte.de), deIso(parte.dice)) : 0;
    if (dias && n * dicho > 0) { reemplazar(editor.view, { i: dias.i, l: dias.l, t: duracion(Math.abs(n)) }); enfocar(); return; }
    // Dicho de otra manera: se pone la frase que sí lo dice.
    const suya = ayudas.find((x) => x.clave === fila.clave)?.frases[0];
    if (suya) { reemplazar(editor.view, { i: 0, l: nota.texto.length, t: suya.texto }, { cursor: 'final' }); enfocar(); }
  };

  // ── Guardar o dejar como estaba ─────────────────────────────────────────
  const cerrado = useRef(0);
  const cerrar = () => { window.clearTimeout(cerrado.current); alCerrar(); };
  useEffect(() => () => window.clearTimeout(cerrado.current), []);
  const irse = () => { borrador.olvidar(); setSaliendo(true); window.clearTimeout(cerrado.current); cerrado.current = window.setTimeout(alCerrar, quieto() ? 0 : SALIDA); };
  const salir = () => { alVer(data); irse(); };
  // ⌘Z antes de guardar devuelve la barra a su sitio, como "No mover". Con algo
  // escrito vuelve al texto, para no perderlo.
  const volverConTecla = useRef(null);
  volverConTecla.current = () => { if (texto.trim()) enfocar(); else salir(); };
  useEffect(() => {
    if (saliendo) return undefined;
    let olvidar = null;
    const anotar = () => { olvidar = recordarCambio({ callado: true, deshacer: () => { volverConTecla.current(); anotar(); } }); };
    anotar();
    return () => olvidar();
  }, [saliendo]);
  const alDeshacerEnBlanco = (e) => {
    if (saliendo || texto.trim() || e.repeat || e.shiftKey || e.altKey || !(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return;
    e.preventDefault();
    e.stopPropagation();
    salir();
  };
  useEffect(() => { if (seVa) irse(); }, [seVa]); // eslint-disable-line react-hooks/exhaustive-deps
  // Tocar otra cosa del cronograma recuerda lo que falta.
  const llamaPrevia = useRef(llama);
  useEffect(() => {
    if (llamaPrevia.current === llama) return;
    llamaPrevia.current = llama;
    setAvisa((n) => n + 1);
    enfocar();
  }, [llama]); // eslint-disable-line react-hooks/exhaustive-deps
  const falta = !escrito || !porque || dudas.length > 0;
  const guardar = () => {
    if (!editor || saliendo) return;
    const { anclas } = lecturaDe(editor);
    const r = leerDoc(editor.getJSON(), anclas);
    if (!r.escrito || !r.porque || r.dudas.length) { asentar(editor.view); setAvisa((n) => n + 1); enfocar(); return; }
    if (!aplicarLote(data, r.pedidos, CTX).ok) { setError('No se pudo guardar: los datos cambiaron. Vuelve a intentarlo.'); return; }
    const notas = r.pedidos.filter((p) => p.op === 'nota.registrar').map((p) => p.args);
    aplicarConDeshacer({
      toast, mutate, colecciones: COLECCIONES_OPERACION, uniqueID: 'gantt-arrastre',
      cambio: (d) => {
        const lote = aplicarLote(d, r.pedidos, CTX);
        return lote.ok ? registrarExtras(notas, { fecha: notas[0].fecha, autorId: taller.yoId })(lote.datos) : d;
      },
      nombre: movidas.length === 1 ? movidas[0].nombre : `${movidas.length} actividades`,
      mensaje: {
        titulo: movidas.length === 1 ? movidas[0].nombre : `${movidas.length} actividades cambiadas`,
        detalle: `${movidas.length === 1 ? `${comoQuedo(movidas[0])}. ` : ''}Motivo en ${reunion ? 'la reunión' : 'Notas'}`,
      },
    });
    irse();
    // La ventana ya no está: el segundo clic de un doble clic caería en lo de atrás.
    ignorarSegundoClic();
  };

  // ── Dónde sale ──────────────────────────────────────────────────────────
  // Junto a la barra; en el teléfono, abajo y encima del teclado.
  const [lugarPanel, setLugarPanel] = useState(null);
  const claves = movidas.map((m) => `${m.clave}${JSON.stringify(m.ahora)}`).join('|');
  const quedate = useRef(false); // se movió desde aquí: la ventana no cambia de lugar
  useLayoutEffect(() => {
    if (quedate.current) { quedate.current = false; return undefined; }
    const colocar = () => {
      const el = raiz.current;
      if (!el) return;
      const vista = window.visualViewport;
      if (enTelefono()) {
        const bottom = Math.max(0, window.innerHeight - (vista?.height ?? window.innerHeight) - (vista?.offsetTop ?? 0));
        setLugarPanel({ bottom });
        return;
      }
      const caja = anclaDe?.(movidas.at(-1).clave);
      const { offsetWidth: w, offsetHeight: h } = el;
      const alto = vista?.height ?? window.innerHeight;
      if (!caja) { setLugarPanel({ left: (window.innerWidth - w) / 2, top: Math.max(12, (alto - h) / 2) }); return; }
      // Al escribir salen los porqués: se elige el lado donde también caben.
      const debajo = alto - 22 - caja.bottom;
      const encima = caja.top - 22;
      const abajo = debajo >= h + CRECE || (encima < h + CRECE && debajo >= encima);
      // Encima no cubre el día de la barra, que se lee arriba: se corre a un lado.
      const cubreDias = !abajo && caja.top - 10 - h - CRECE < caja.dias;
      const [derecha, izquierda] = [caja.right + 10, caja.left - 10 - w];
      const lado = !cubreDias ? null : derecha + w <= window.innerWidth - 12 ? derecha : izquierda >= caja.columna ? izquierda : null;
      setLugarPanel({
        left: lado ?? Math.max(12, Math.min(Math.max(caja.left, caja.right - w / 2), window.innerWidth - w - 12)),
        ...(abajo
          ? { top: Math.max(12, Math.min(caja.bottom + 10, alto - h - 12)) }
          : { arriba: true, bottom: window.innerHeight - Math.min(alto - 12, Math.max(caja.top - 10, h + 12)) }),
      });
    };
    let cuadro = requestAnimationFrame(() => { cuadro = requestAnimationFrame(colocar); });
    window.addEventListener('resize', colocar);
    window.visualViewport?.addEventListener('resize', colocar);
    return () => { cancelAnimationFrame(cuadro); window.removeEventListener('resize', colocar); window.visualViewport?.removeEventListener('resize', colocar); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claves]);
  // En el teléfono la hoja crece con los porqués: lo que se movió sigue a la vista.
  const tapada = useRef(null);
  tapada.current = () => { const el = raiz.current; if (el && enTelefono()) alTapar?.(movidas.at(-1).clave, el.getBoundingClientRect().top); };
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    let espera = 0;
    const mira = new ResizeObserver(() => { window.clearTimeout(espera); espera = window.setTimeout(() => tapada.current(), ESPERA_DE_HOJA); });
    mira.observe(raiz.current);
    return () => { window.clearTimeout(espera); mira.disconnect(); };
  }, []);
  // Con el teclado a mano se escribe de una vez; en el iPad y el teléfono no,
  // porque el teclado taparía el cronograma.
  const puesta = Boolean(lugarPanel);
  useEffect(() => {
    if (!puesta || !editor || !conRaton()) return undefined;
    // Con las flechas se puede seguir moviendo: se espera a que termine.
    const espera = window.setTimeout(() => { if (!raiz.current?.contains(document.activeElement)) editor.view.focus(); }, porTecla?.current ? PAUSA_DE_FLECHAS : 0);
    return () => window.clearTimeout(espera);
  }, [puesta, editor, claves, porTecla]);
  // Al crecer no se sale de la pantalla: encima de la barra crece hacia arriba.
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el || lugarPanel?.left == null) return;
    const alto = window.visualViewport?.height ?? window.innerHeight;
    const { top, bottom } = lugarPanel;
    const sobra = top != null ? top + el.offsetHeight + 12 - alto : el.offsetHeight + 12 - (window.innerHeight - bottom);
    if (sobra <= 0) return;
    if (top == null) { const b = Math.max(window.innerHeight - alto + 12, bottom - sobra); if (b !== bottom) setLugarPanel((l) => ({ ...l, bottom: b })); }
    else if (top > 12) setLugarPanel((l) => ({ ...l, top: Math.max(12, top - sobra) }));
  });
  useEffect(() => {
    const alEscape = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector(':popover-open, dialog[open]')) salir(); };
    window.addEventListener('keydown', alEscape);
    return () => window.removeEventListener('keydown', alEscape);
  });

  const otraCosa = filas.some((f) => f.partes.some((p) => p.dice));
  const rapidas = otraCosa ? [] : !texto.trim() || (!escrito && !lugar && !tecleando) ? (lugar ? [] : frases.slice(0, 2).map((f) => ({ texto: f.texto, rotulo: f.texto, nueva: true })))
    : escrito && !porque ? razones : [];
  // Se ve desde que se suelta la barra; con la nota escrita, manda la nota.
  const tambien = escrito ? lectura.tambien : previo.tambien;
  // Si quien la tiene ya está con otra esos días: se dice y no se impide.
  const cruces = movidas.flatMap((m) => {
    const micro = m.kind === 'micro' && data.micros.find((x) => x.id === m.id);
    if (!micro) return [];
    const { quienes, ...ahora } = m.ahora;
    const { cruces: suyos, libre } = crucesAlMover({ ...dibujo, micros: dibujo.micros.map((x) => (x.id === m.id ? micro : x)) }, micro, { ...ahora, responsableIds: quienes });
    return suyos.map((c, i) => ({ ...c, m, libre: i === 0 ? libre : null, varios: (ahora.dias ?? 1) > 1 }));
  });
  const cuantas = enTelefono() ? 3 : 5;
  const aLaVista = verTodas || tambien.length <= cuantas + 1 ? tambien : tambien.slice(0, cuantas);
  const mueve = movidas.some((m) => ['inicio', 'fin', 'fecha'].some((campo) => m.antes[campo] !== m.ahora[campo]));

  return createPortal(
    <section ref={raiz} className={`exp-cambio app-popover-surface ${lugarPanel?.arriba ? 'es-arriba' : ''}`.trim()} role="dialog" aria-label="Explicar el cambio" onKeyDownCapture={alDeshacerEnBlanco}
      data-se-va={saliendo || undefined} onAnimationEnd={(e) => { if (saliendo && e.target === e.currentTarget) cerrar(); }} data-lista={lugarPanel ? '' : undefined}
      style={{ left: lugarPanel?.left, top: lugarPanel?.top, bottom: lugarPanel?.top == null ? lugarPanel?.bottom ?? 0 : undefined, '--p-color': colorPintado(proyecto?.color ?? 'var(--primary)') }}>
      <EstampasDeCapsulas destino={raiz} personas={data.responsables ?? []} proyectos={[proyecto]} />
      <div className="exp-cuerpo">
        {borrador.recuperado?.texto && <AvisoBorrador borrador={borrador.recuperado} />}
        {filas.map((f) => (
          <div key={f.clave} className="exp-movida">
            <h2>{f.nombre}</h2>
            <ul className="exp-partes" key={avisa} data-avisa={avisa > 0 || undefined}>
              {f.partes.map((p) => {
                const seria = p.dice ? comoDice(f, p, taller) : null;
                return <Parte key={p.campo} parte={p} porId={porId} alCorregir={() => corregir(f, p)} alMover={seria && (() => { quedate.current = true; alProponer({ kind: f.kind, id: f.id, ahora: seria }); })} />;
              })}
            </ul>
          </div>
        ))}
        {cruces.map(({ m, responsableId, nombres, libre, varios }) => (
          <p key={`${m.clave}${responsableId}`} className="exp-cruce">
            {porId(responsableId) && <Avatar resp={porId(responsableId)} />}
            <span><b>{porId(responsableId)?.nombre}</b> tiene ese día {nombres.slice(0, 2).map((n) => `"${n}"`).join(' y ')}{nombres.length > 2 ? ` y ${nombres.length - 2} más` : ''}</span>
            {libre && <button type="button" onClick={() => { quedate.current = true; alProponer({ kind: m.kind, id: m.id, ahora: { fecha: libre } }); }}>{varios ? 'Empezar el' : 'Mover al'} {corta(deIso(libre))}</button>}
          </p>
        ))}
        <ul className="exp-partes exp-motivo" key={`motivo${avisa}`} data-avisa={avisa > 0 || undefined}>
          <li data-estado={porque ? 'listo' : 'falta'}>
            {porque ? <IconHecha key="si" role="img" aria-label="Escrito" /> : <IconEstadoPendiente key="no" role="img" aria-label="Por escribir" />}
            <span className="exp-rotulo">Motivo</span>
            {!porque && <span className="exp-falta" aria-hidden="true">Falta</span>}
          </li>
        </ul>
        <div className="exp-hoja">
          <div ref={hoja} className="np-lienzo" onMouseDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); editor?.commands.focus('end'); } }}>
            <EditorRico
              value={texto}
              onChange={(valor) => { setTexto(valor); setError(null); }}
              limite={LIMITE}
              sinBarra
              alListo={setEditor}
              etiqueta="Cambio y motivo"
              placeholder={lugar ? '' : 'Cambio y motivo'}
              personas={personas}
              entregables={proyecto?.entregables ?? []}
              actividades={actividadesDeProyecto(data, pid)}
              extensiones={extensiones}
            />
            {lugar && (
              <div ref={fantasma} className="np-lo-que-sigue" aria-hidden="true" style={{ top: lugar.top, textIndent: lugar.sangria }}
                onPointerDown={(e) => { e.preventDefault(); editor.view.focus(); aceptarLoQueSigue(editor.view, puente); }}>
                <span key={sugerida}>{sugerida}</span><kbd>Tab</kbd>
              </div>
            )}
          </div>
          {pregunta && (
            <PorConfirmar preguntas={[pregunta]} faltan={dudas.length} elegida={elegidaAhora} conTab={conTab} conFrase={dudas.length > 1}
              base={(id) => taller.de(id).base} mas={taller.mas} porNombre={porNombre} alMarcar={(x, n) => setMarcada({ clave: x.clave, n })} alElegir={contestar} alVerOtras={verOtras} />
          )}
          {rapidas.length > 0 && (
            <div className="np-rapidas">
              {rapidas.map((r) => <button key={r.texto} type="button" onClick={() => unir(r.texto, r)}>{r.rotulo}</button>)}
            </div>
          )}
        </div>
        {(tambien.length > 0 || deLoQueSigue.length > 0) && (
          <div className="exp-sigue">
            {tambien.length > 0 && (
              <>
                <h3>También se mueven</h3>
                <ul>
                  {aLaVista.map((x) => {
                    const quien = porId(x.responsableId);
                    return (
                      <li key={x.clave}>
                        <span>{x.nombre}</span>
                        <span className="tnum"><s>{corta(deIso(x.antes.fin))}</s><b>{corta(deIso(x.ahora.fin))}</b></span>
                        {quien ? <Avatar resp={quien} title={quien.nombre} /> : <i aria-hidden="true" />}
                      </li>
                    );
                  })}
                </ul>
                {tambien.length > cuantas + 1 && (
                  <button type="button" className="btn-quiet exp-todas" aria-expanded={verTodas} onClick={() => setVerTodas(!verTodas)}>
                    {verTodas ? 'Ver menos' : `Ver todas (${tambien.length})`}
                  </button>
                )}
              </>
            )}
            {deLoQueSigue.length > 0 && (
              <div className="np-falta">
                {deLoQueSigue.map((o) => (
                  <button key={o.clave} type="button" title={o.nombres.join(', ')} onClick={() => { reemplazar(editor.view, o.poner, { cursor: 'final' }); enfocar(); }}>
                    {o.clave === 'igual' ? <IconSecCalendario aria-hidden="true" /> : <IconFijar aria-hidden="true" />}{o.texto}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {(error || lectura.fuera.length > 0) && (
          <div className="np-aviso" role="alert"><IconRiesgo aria-hidden="true" /><ul>{error ? <li>{error}</li> : lectura.fuera.map((f, i) => <li key={i}><b>{f.nombre}</b>: {f.motivo}</li>)}</ul></div>
        )}
      </div>
      <footer className="exp-pie">
        <button type="button" className="btn-ghost" onClick={salir}>{mueve ? 'No mover' : 'No cambiar'}</button>
        <button type="button" className="btn-cta" aria-disabled={falta || undefined} aria-keyshortcuts="Meta+Enter Control+Enter" onClick={guardar}>Guardar decisión</button>
      </footer>
      {menu && <MenuCapsula key={menu.id} menu={menu} alElegir={elegirEnMenu} alCerrar={alCerrarMenu} hoy={hoy} esHabil={taller.esHabil} porNombre={porNombre} />}
    </section>,
    document.body,
  );
}
