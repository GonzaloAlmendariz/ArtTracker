// Notas › Escribir: la nota y el plan, uno al lado del otro (dueño, 22 dic:
// notas que mueven el plan). Se escribe como siempre; cada frase que cambia una
// fecha, un responsable o un pendiente se ve al momento en el cronograma, y
// Guardar deja la nota y aplica esos cambios con la frase como motivo.
//
// La reunión de estatus es esta misma vista recorrida proyecto por proyecto
// (`reunion`, ver gestion/ReunionConPlan.jsx): el plan se compara con cómo
// estaba en la reunión anterior y cada nota queda en la sesión.
//
// El reporte del día también (`reporte`, ver gestion/ReporteDelDia.jsx): una
// sola hoja con un título por proyecto y, al lado, lo de ese día.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@astryxdesign/core/Toast';
import { closeHistory } from '@tiptap/pm/history';
import { Selection, TextSelection } from '@tiptap/pm/state';
import BarraDeTeclado from '../../../components/BarraDeTeclado.jsx';
import AvisoBorrador from '../../../components/AvisoBorrador.jsx';
import { seDice } from '../../../components/LineasDeProyecto.jsx';
import EditorRico from '../../../components/EditorRico.jsx';
import IconoProyecto from '../../../components/IconoProyecto.jsx';
import { aplicarConDeshacer } from '../../../components/avisoDeshacer.jsx';
import { EmptyState, IconButton, ViewToolbar } from '../../../components/ui.jsx';
import { CLAVE_NOTA, borrarBorrador, diaDelBorrador, guardarBorrador, leerBorrador } from '../../../lib/borrador.js';
import { unirTexto } from '../../../lib/unir-texto.js';
import { colorPintado } from '../../../lib/colorProyecto.js';
import { COLECCIONES_OPERACION } from '../../../lib/deshacer.js';
import { hoyISO } from '../../../lib/domain.js';
import { fraseDeEspera } from '../../../lib/espera-de-respuesta.js';
import { proyectosProbables } from '../../../lib/de-que-proyecto.js';
import { dejadasIgual, dejarIgual, lineaDeOtroDia, lineaDeTermino, terminaHoy, yaSeConto } from '../../../lib/termina-hoy.js';
import { conAlgoEscrito, conEncabezados, encabezadoDe, loSuelto } from '../../../lib/reporte-del-dia.js';
import { extrasEnTexto, registrarExtras } from '../../../lib/registro-reporte.js';
import { IconActual, IconAgregar, IconCerrar, IconFijar, IconHecha, IconProyecto, IconRiesgo, IconSecCalendario, IconSecEsperas, IconTeclaPersona, IconSeparador } from '../../../lib/icons.js';
import { aIso, conDia, deIso } from '../../../lib/notas-plan/dias.js';
import { alCorrerBarra } from '../../../lib/notas-plan/edicion.js';
import { cambiosAlCorregir, lecturasAlCorregir } from '../../../lib/notas-plan/corregir.js';
import { comoFrase, decisionParecida } from '../../../lib/decisiones.js';
import { cifrasDelPlan, decisionesDelProyecto, filasDelPlan, loTocadoPrimero, ventanaDelPlan } from '../../../lib/notas-plan/filas.js';
import { macroDePendiente, pedidosDeNota } from '../../../lib/notas-plan/guardar.js';
import { opcionesDeLoQueSigue } from '../../../lib/notas-plan/lo-que-sigue.js';
import { fraseDeLinea, lineaEscrita } from '../../../lib/notas-plan/frase-de-linea.js';
import { fijasDe } from '../../../lib/notas-plan/documento.js';
import { planEntonces } from '../../../lib/notas-plan/reunion.js';
import { anclaDe, cambiosDe, crearTaller, fraseDeTerminada, leerNota, lecturasDe } from '../../../lib/notas-plan/nota.js';
import { aplicarLote } from '../../../lib/operaciones/index.js';
import { useStoreOpcional } from '../../../lib/store.jsx';
import { useResponderAcuerdo } from '../../../components/RespuestasDeAcuerdo.jsx';
import { soloTemas } from '../../../lib/puntos-de-reunion.js';
import { responsablesActivos } from '../../../lib/team-management.js';
import { actividadesDeProyecto } from '../../../lib/reuniones.js';
import CambiosAlCorregir from './CambiosAlCorregir.jsx';
import EstampasDeCapsulas from './EstampasDeCapsulas.jsx';
import Hilos from './Hilos.jsx';
import MenuCapsula from './MenuCapsula.jsx';
import NotasDelProyecto, { DetrasDeLaFecha } from './NotasDelProyecto.jsx';
import PlanVivo from './PlanVivo.jsx';
import PorConfirmar from './PorConfirmar.jsx';
import PuntosDeReunion from './PuntosDeReunion.jsx';
import PasoYViene from './PasoYViene.jsx';
import { DeQueProyecto, ProyectosDelDia, pasoALaVista, ReporteGuardado, TerminaHoy } from './DiaEntero.jsx';
import { ListaDeCambios, rotulosDeLectura, tonoDe } from './rotulos.jsx';
import { aceptarLoQueSigue, agregarAlFinal, asentar, cajaDe, conAnclas, decirDeCual, escribirEnSuParte, irAFrase, lecturaDe, ponerLinea, reemplazar } from './lectura-en-editor.js';
import LoDeEsaSemana from './LoDeEsaSemana.jsx';
import { useLoGris, useNotaViva, vuelaALaHoja } from './useNotaViva.js';
import './escribir.css';

// La hoja abierta de cada borrador: ahí vuelve lo que se deshace, aunque se haya
// salido de la que lo guardó.
const hojasAbiertas = new Map();

const CLAVE_REUNION = 'arttracker:borrador-nota-reunion';
// Cada día del reporte conserva lo suyo: "mañana" depende del día en que se escribió.
export const CLAVE_REPORTE = 'arttracker:borrador-reporte:';
// Al guardar en la reunión se ve caer la nota antes de pasar al siguiente.
const ANTES_DE_SEGUIR = 620;
// Una nota por proyecto admite 3000 caracteres; escrita de una vez para varios
// proyectos puede ser más larga antes de repartirse.
const LIMITE_TEXTO = 9000;
const LIMITE_REPORTE = 24000;
// Con más frases que estas, solo se une la que se está escribiendo.
const VARIAS = 3;
const CTX = { canal: 'interfaz' };
const ICONO_RAPIDA = { pend: IconHecha, espera: IconSecEsperas, hecho: IconHecha, fin: IconSecCalendario };
const ATAJO_GUARDAR = /Mac|iP/.test(globalThis.navigator?.platform ?? '') ? '⌘ ↵' : 'Ctrl ↵';
const conTeclado = () => Boolean(window.matchMedia?.('(pointer: fine)').matches);
const pantallaBaja = () => Boolean(window.matchMedia?.('(max-width: 1279px)').matches);
const quieto = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// En la reunión, la nota guardada se recoge hacia la pestaña de su proyecto,
// donde aparece el visto.
function viajaASuProyecto(hoja, pestana, proyecto) {
  if (quieto() || !hoja || !pestana) return;
  const [a, b] = [hoja.getBoundingClientRect(), pestana.getBoundingClientRect()];
  const copia = document.createElement('div');
  copia.className = 'np-viaja';
  copia.setAttribute('aria-hidden', 'true');
  copia.textContent = hoja.textContent;
  copia.style.setProperty('--p-color', colorPintado(proyecto?.color ?? 'var(--primary)'));
  Object.assign(copia.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px` });
  document.body.append(copia);
  const alto = copia.offsetHeight;
  const mueve = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + b.height / 2 - a.top - alto / 2}px)`;
  copia.animate([
    { opacity: 1, transform: 'none' },
    { opacity: 1, offset: 0.75 },
    { opacity: 0, transform: `${mueve} scale(${Math.min(1, b.width / a.width).toFixed(3)}, .2)` },
  ], { duration: 480, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'forwards' });
  window.setTimeout(() => copia.remove(), 480);
}

// `reunion`: lo que da `reunionEnCurso` (lib/notas-plan/reunion.js) más
// `semanaDe(pid)`, lo que pasó y lo que viene; `puntosDe(pid)`, lo que hay que
// conversar; `alMirar(pid)`, `alGuardar` y `alTerminar`.
// `escritura`: una ref donde deja { pendiente, guardarYTerminar }, para que el
// botón "Terminar" de la reunión no deje fuera lo que se está escribiendo.
// `reporte`: { fecha, titulo, filas, conNota, guardadas, personas, enTexto,
// alCorregir, alGuardar }, el día que se cuenta y lo que pasó en cada proyecto
// (lib/reporte-del-dia.js).
// `frase`: lo que llega escrito desde el buscador; entra al final de la hoja, en
// `proyectoInicial`.
// `edicion`: { nota, data, movidas, revisar, alTerminar }, una nota guardada que
// se corrige (CorregirNota.jsx). `data` llega sin lo que esa nota cambió.
export default function EscribirConPlan({ data, mutate, proyectoInicial = null, modos = null, reunion = null, reporte = null, escritura = null, edicion = null, frase: fraseInicial = null, alPonerFrase = null }) {
  const toast = useToast();
  const { sinEnvio } = useStoreOpcional() ?? {};
  const CLAVE_BORRADOR = reporte ? `${CLAVE_REPORTE}${reporte.fecha}` : reunion ? (reunion.titulo ? `${CLAVE_REUNION}:${reunion.id}` : CLAVE_REUNION) : edicion ? `${CLAVE_NOTA}:${edicion.nota.id}` : CLAVE_NOTA;
  const [recuperado, setRecuperado] = useState(() => leerBorrador(CLAVE_BORRADOR, { campos: ['texto'] }));
  const [texto, setTexto] = useState(() => recuperado?.texto ?? edicion?.nota.texto ?? '');
  // El texto del que partió esta corrección, por si otra persona cambia la nota.
  const [partida, setPartida] = useState(() => recuperado?.partida ?? edicion?.nota.texto ?? '');
  // Lo que quedó sin guardar se lee con el día en que se escribió: "mañana"
  // sigue siendo el mismo día aunque se abra después o pase la medianoche.
  const escritoEl = useRef(null);
  escritoEl.current = texto.trim() ? escritoEl.current ?? hoyISO() : null;
  const hoy = deIso(reporte?.fecha ?? edicion?.nota.fecha ?? (recuperado && diaDelBorrador(recuperado)) ?? reunion?.fecha ?? escritoEl.current ?? hoyISO());
  const taller = useMemo(() => crearTaller(data, { hoy, yoId: data.ajustes?.miResponsableId ?? null }), [data, hoy]);
  // En la reunión, los proyectos van en el orden en que se recorren.
  const proyectos = useMemo(() => {
    if (edicion) return taller.proyectos.filter((p) => p.id === edicion.nota.proyectoId);
    if (!reunion) return taller.proyectos;
    const lugar = new Map(reunion.orden.map((id, i) => [id, i]));
    return taller.proyectos.filter((p) => !reunion.solo || reunion.solo.has(p.id)).sort((a, b) => (lugar.get(a.id) ?? 99) - (lugar.get(b.id) ?? 99));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taller, reunion?.orden.join(), reunion?.solo]);
  const existe = useCallback((id) => taller.proyectos.some((p) => p.id === id), [taller]);
  // El proyecto de lo que va antes del primer encabezado: el del borrador, el
  // pedido en la dirección o el de la última nota.
  const [baseElegida, setBase] = useState(() => edicion?.nota.proyectoId || recuperado?.proyectoId || proyectoInicial
    || (reunion && (proyectos.find((p) => !reunion.conNota.has(p.id)) ?? proyectos[0])?.id)
    || [...(data.bitacora ?? [])].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).find((n) => existe(n.proyectoId))?.proyectoId || null);
  // El reporte es de todos: cada parte dice de qué proyecto es.
  const base = reporte ? null : existe(baseElegida) ? baseElegida : proyectos[0]?.id ?? null;
  const [visto, setVisto] = useState(null); // { id, firma }: mirar otro plan sin escribir en él; sin `id`, todos
  const [elegida, setElegida] = useState(null);
  const [todosLosPendientes, setTodos] = useState(false);
  const [moviendo, setMoviendo] = useState(false);
  const [fuera, setFuera] = useState([]);
  // Las decisiones de esta hoja que dejan sin efecto a otra: [{ pid, decision, anterior }].
  const [reemplazos, setReemplazos] = useState(() => recuperado?.reemplazos ?? []);
  const [saltados, setSaltados] = useState(() => new Set());
  const [error, setError] = useState(null);
  // Lo que quedó por confirmar y ya se mostró al guardar.
  const [repasado, setRepasado] = useState(null);

  const raiz = useRef(null);
  const pestanas = useRef(null);
  const pasoSolo = useRef(0);
  const hoja = useRef(null);
  const planRef = useRef(null);

  const personas = useMemo(() => responsablesActivos(data), [data]);
  const porId = useCallback((id) => (data.responsables ?? []).find((r) => r.id === id) ?? null, [data.responsables]);
  const nombreAId = useMemo(() => new Map((taller.de(base ?? taller.proyectos[0]?.id)?.base.personas ?? []).map((p) => [p.n, p.id])), [taller, base]);
  const porNombre = useCallback((n) => porId(nombreAId.get(n)), [nombreAId, porId]);

  // ── Lo que el editor necesita saber de la pantalla ──────────────────────
  const sigue = (linea, id, tras) => {
    const obra = taller.de(id);
    return obra ? obra.completar.sigue(obra.plan, linea, tras) : '';
  };
  // Los puntos escritos por alguien encabezan lo que se decide de ellos; los que
  // nombran una actividad o algo que se espera se leen como cualquier frase.
  const temas = useMemo(() => (reunion?.puntosDe ? taller.proyectos.flatMap((p) => reunion.puntosDe(p.id)).filter((p) => ['tema', 'respuesta'].includes(p.que)).map((p) => p.texto) : []), [taller, reunion]);
  const responderAcuerdo = useResponderAcuerdo({ data, mutate });
  const { puente, editor, setEditor, extensiones, leido, enfocar, marcada, setMarcada, contestar, menu, abrirMenu, alCerrarMenu, verOtras, elegirEnMenu } = useNotaViva({
    taller, base, temas, aparte: Boolean(reporte), aclarar: true, anclasIniciales: recuperado?.anclas ?? [], sigue, guardar: () => guardar(), alCorrer: setMoviendo,
  });
  // Al deshacer un guardado vuelve el texto y, con él, lo elegido a mano.
  useEffect(() => {
    if (!editor || !puente.anclasPorPoner || !texto) return;
    const anclas = puente.anclasPorPoner;
    puente.anclasPorPoner = null;
    conAnclas(editor.view, anclas);
  }, [editor, texto, puente]);

  // Al corregir, lo que la nota ya decía cuenta como se contestó entonces.
  const comoSeLeyo = useMemo(() => (edicion ? lecturasAlCorregir(edicion.nota, { taller, todo: edicion.revisar }) : (x) => x),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [edicion?.nota, edicion?.revisar, taller]);
  const leida = leido?.estado.nota ?? null;
  const nota = useMemo(() => comoSeLeyo(leida), [comoSeLeyo, leida]);
  // Mientras se teclea solo está a la vista lo que ya no va a cambiar.
  const vistaLeida = leido?.estado.vista.nota ?? null;
  const aLaVista = useMemo(() => comoSeLeyo(vistaLeida), [comoSeLeyo, vistaLeida]);
  const hayTexto = Boolean(texto.trim());
  const pid = visto && visto.firma === leido?.firma && (existe(visto.id) || (reporte && !visto.id)) ? visto.id : hayTexto && leido ? leido.donde : base;
  // La pestaña del proyecto que se ve queda siempre a la vista.
  useEffect(() => {
    const suya = pestanas.current?.querySelector('[aria-pressed="true"]');
    // Según el ancho, se desliza la fila o la barra que la lleva.
    let fila = suya?.parentElement;
    while (fila && !(fila.scrollWidth > fila.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(fila).overflowX))) fila = fila.parentElement?.closest('.page-frame *') ?? null;
    if (!fila) return;
    const [a, b] = [suya.getBoundingClientRect(), fila.getBoundingClientRect()];
    fila.scrollTo({ left: fila.scrollLeft + a.left - b.left - (b.width - a.width) / 2, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [pid]);
  // En la reunión, el siguiente entra desde el lado hacia el que se avanza.
  const anterior = useRef(pid);
  useLayoutEffect(() => {
    const [de, a] = [anterior.current, pid].map((id) => (reunion ? reunion.orden.indexOf(id) : -1));
    anterior.current = pid;
    if (de < 0 || a < 0 || de === a || quieto()) return;
    for (const lado of raiz.current?.querySelectorAll('.np-izquierda, .np-derecha') ?? []) {
      lado.animate([{ opacity: 0.3, transform: `translateX(${a > de ? 20 : -20}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.23,1,.32,1)' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid]);
  const mirando = reunion?.alMirar;
  useEffect(() => { mirando?.(pid ?? null); }, [mirando, pid]);
  // En el reporte, un título de proyecto sin nada debajo todavía no dice nada.
  const algoEscrito = hayTexto && (!edicion || edicion.revisar || texto !== edicion.nota.texto) && (!reporte || !nota || conAlgoEscrito(nota));

  useEffect(() => {
    guardarBorrador(CLAVE_BORRADOR, { texto: algoEscrito && texto !== edicion?.nota.texto ? texto : '', proyectoId: base, anclas: leido?.estado.anclas ?? [], ...(reemplazos.length ? { reemplazos } : {}), ...(edicion ? { partida } : { fecha: aIso(hoy) }) }, { campos: ['texto'] });
  }, [CLAVE_BORRADOR, texto, algoEscrito, base, leido?.estado.anclas, hoy, edicion, partida, reemplazos]);
  // Con la misma hoja abierta en dos ventanas, al guardar en una se borra el
  // borrador: la otra vuelve a dejar el suyo.
  const mio = useRef(null);
  useLayoutEffect(() => { mio.current = algoEscrito ? { texto, proyectoId: base, anclas: leido?.estado.anclas ?? [], reemplazos, ...(edicion ? { partida } : { fecha: aIso(hoy) }) } : null; });
  useEffect(() => {
    const alCambiar = (e) => { if (e.key === CLAVE_BORRADOR && e.newValue == null && mio.current) guardarBorrador(CLAVE_BORRADOR, mio.current, { campos: ['texto'] }); };
    window.addEventListener('storage', alCambiar);
    return () => window.removeEventListener('storage', alCambiar);
  }, [CLAVE_BORRADOR]);

  // ── El plan con lo que dice la nota ─────────────────────────────────────
  const obra = pid ? taller.de(pid) : null;
  const proyecto = taller.proyectos.find((p) => p.id === pid)?.proyecto ?? null;
  // Lo que se enseña en el plan; al guardar cuenta la nota tal cual.
  const notaVista = useMemo(() => {
    // El plan sigue a la opción marcada de lo que se pregunta. "Todo se atrasa,
    // menos el informe": solo falta saber cuál se queda, y se ve con la primera.
    const mirada = (x) => x.op.o === 'duda' && (x.clave === marcada.clave ? x.opciones[marcada.n] : x.op.c.o === 'siguen' && x.op.c);
    if (!aLaVista?.lecturas.some(mirada)) return aLaVista;
    return { ...aLaVista, lecturas: aLaVista.lecturas.map((x) => (mirada(x) ? { ...x, op: { o: 'duda', t: mirada(x).t, id: mirada(x).id ?? x.op.id, c: mirada(x), ...(mirada(x).o === 'siguen' ? { mirando: true } : {}) } } : x)) };
  }, [aLaVista, marcada]);
  const lecturas = useMemo(() => (notaVista && obra ? lecturasDe(notaVista, pid) : []), [notaVista, obra, pid]);
  // Cómo estaba el plan en la reunión anterior: de ahí parte cada barra.
  const antes = useMemo(() => (reunion?.anterior && pid ? planEntonces(data, pid, reunion.anterior) : null), [data, pid, reunion?.anterior]);
  const plan = useMemo(() => (obra ? taller.conCambios(obra.base, notaVista ? cambiosDe(notaVista, pid) : []) : null), [obra, notaVista, pid, taller]);
  const filaDe = (x) => x.op.t ?? x.op.id ?? null;
  const activas = lecturas.filter((x) => x.op.o !== 'sobre' || x.op.igual);
  const enElCursor = (l) => l.find((x) => leido.cursor >= x.ini && leido.cursor <= x.fin + 1) ?? l.filter((x) => x.ini <= leido.cursor).at(-1) ?? l.at(-1);
  const foco = activas.length > VARIAS ? enElCursor(activas) : null;
  const juntoAlFoco = (x) => !foco || x === foco || !nota.texto.slice(Math.min(foco.ini, x.ini), Math.max(foco.ini, x.ini)).includes('\n');

  // La actividad que solo se nombra se ve mientras el cursor está en su frase.
  const enCurso = foco || !leido ? null : lecturas.find((x) => leido.cursor >= x.ini && leido.cursor <= x.fin + 1) ?? null;
  const nombrada = enCurso?.op.o === 'sobre' ? enCurso.op.t : null;
  const { tocadas, leves } = useMemo(() => {
    const t = new Map();
    const l = new Set();
    for (const x of activas) {
      const id = x.op.o === 'dec' ? 'decisiones' : filaDe(x);
      const plena = juntoAlFoco(x);
      if (!plena && t.has(id)) continue;
      t.set(id, tonoDe(x.op.o));
      if (plena) l.delete(id); else l.add(id);
    }
    if (nombrada && !t.has(nombrada)) { t.set(nombrada, tonoDe('sobre')); l.add(nombrada); }
    return { tocadas: t, leves: l };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lecturas, foco, nombrada]);
  const nombradas = useMemo(() => new Set(lecturas.map(filaDe).filter(Boolean)), [lecturas]);
  const { filas, masPendientes } = useMemo(() => (plan
    ? filasDelPlan(plan, { hoy, dif: taller.dif, tocadas: nombradas, elegida, todos: todosLosPendientes, antes })
    : { filas: [], masPendientes: 0 }), [plan, hoy, taller, nombradas, elegida, todosLosPendientes, antes]);
  const ventana = useMemo(() => ventanaDelPlan(filas, { hoy, planDeHoy: obra?.plan }), [filas, hoy, obra]);
  const decisiones = useMemo(() => {
    if (!plan) return [];
    const todas = [
      ...decisionesDelProyecto(data, pid, { desde: ventana.desde, deIso }),
      ...plan.d.map((d) => ({ id: d.id, a: d.a, n: d.n, nueva: true })),
    ];
    const porDia = new Map();
    return todas.map((d) => { const lado = porDia.get(d.a) ?? 0; porDia.set(d.a, lado + 1); return { ...d, lado }; });
  }, [data, pid, plan, ventana.desde]);
  const cifras = useMemo(() => (plan ? cifrasDelPlan(plan, obra.plan, { dif: taller.dif, antes }) : null), [plan, obra, taller, antes]);

  const incompletos = activas.filter((x) => x.op.o === 'pend' && (![].concat(x.op.r ?? []).length || !x.op.v));
  const faltantes = useMemo(() => new Map(incompletos.map((x) => [x.op.id, { quien: ![].concat(x.op.r ?? []).length, cuando: !x.op.v, lectura: x }])), [incompletos]);
  // Lo que falta se ofrece al cerrar la frase o en una pausa, no mientras se escribe.
  const tecleando = Boolean(leido && !leido.estado.asentada);
  // Lo que no es obvio se pregunta: una por vez, la de la frase que se acaba de
  // escribir; al guardar, todas las que falten.
  const dudasDe = (n) => (n ? n.lecturas.filter((x) => x.op.o === 'duda') : []);
  const dudas = dudasDe(notaVista);
  const suyas = dudas.filter((x) => x.pid === pid);
  // Las fechas de una misma propuesta se preguntan en el orden en que se dijeron.
  const enOrden = (x) => (x.tentativa ? suyas.find((y) => y.tentativa && y.oracion === x.oracion) : x);
  const preguntaAhora = suyas.length && !tecleando ? enOrden(enElCursor(suyas)) : null;
  const incompletoAhora = incompletos.length && !tecleando ? enElCursor(incompletos) : null;
  // Si lo que viene detrás se corre o no con el cambio que se acaba de escribir.
  const deLoQueSigueAhora = useMemo(() => (obra && activas.length && !tecleando
    ? opcionesDeLoQueSigue({ taller, base: obra.base, lecturas, texto: nota.texto, cerca: enElCursor(activas) }) : []),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [taller, obra, lecturas, nota, leido]);
  // Mientras se teclea quedan los botones de la última pausa: no aparecen y
  // desaparecen con cada palabra. Al tocarlos se vuelve a leer la nota.
  const ofertas = useRef({ pregunta: null, incompleto: null, deLoQueSigue: [], pid: null });
  if (!tecleando || ofertas.current.pid !== pid) ofertas.current = { pregunta: preguntaAhora, incompleto: incompletoAhora, deLoQueSigue: deLoQueSigueAhora, pid };
  const repasando = Boolean(repasado && dudas.length);
  const pregunta = hayTexto ? suyas.find((x) => x.clave === ofertas.current.pregunta?.clave) ?? null : null;
  const preguntas = !hayTexto ? [] : repasando ? dudas : pregunta ? [pregunta] : [];
  const incompleto = hayTexto && !pregunta ? incompletos.find((x) => x.clave === ofertas.current.incompleto?.clave) ?? null : null;
  const deLoQueSigue = hayTexto && !pregunta && activas.length ? ofertas.current.deLoQueSigue : [];
  const decirLoQueSigue = (clave) => {
    const actual = comoSeLeyo(lecturaDe(editor).nota);
    const suyas = lecturasDe(actual, pid);
    const opcion = opcionesDeLoQueSigue({ taller, base: obra.base, lecturas: suyas, texto: actual.texto, cerca: enElCursor(suyas.filter((x) => x.op.o !== 'sobre')) }).find((o) => o.clave === clave);
    if (opcion) reemplazar(editor.view, opcion.poner, { cursor: 'final' });
    enfocar();
  };

  // La decisión que se acaba de escribir y la anterior que se le parece: solo se
  // unen si se toca "Reemplazar".
  const decididas = lecturas.filter((x) => x.op.o === 'dec');
  const decidida = decididas.length ? enElCursor(decididas).op.q : null;
  const unida = reemplazos.find((r) => r.pid === pid && r.decision === decidida) ?? null;
  const parecida = useMemo(() => (decidida && !tecleando && !unida
    ? decisionParecida(data, decidida, { proyectoId: pid, fecha: aIso(hoy), entradaId: edicion?.nota.id ?? null }) : null), [data, decidida, tecleando, unida, pid, hoy, edicion?.nota.id]);
  const reemplazable = unida?.anterior ?? (reemplazos.some((r) => r.anterior.id === parecida?.id) ? null : parecida);
  // Solo cuentan las que siguen escritas tal cual al guardar.
  const pedidosDeReemplazo = (notas, idDe) => notas.flatMap((n, i) => reemplazos
    .filter((r) => r.pid === n.proyectoId && lecturasDe(nota, r.pid).some((x) => x.op.o === 'dec' && x.op.q === r.decision))
    .map((r) => ({ op: 'decision.reemplazar', args: { entradaId: idDe(i), decision: r.decision, anteriorId: r.anterior.id } })));

  const activa = preguntas[0] ?? null;
  const { lugar, fantasma, sugerida } = useLoGris({ editor, leido, hoja });
  const elegidaAhora = activa && marcada.clave === activa.clave ? Math.min(marcada.n, activa.opciones.length - 1) : 0;
  // Tab confirma solo cuando la pregunta lo tiene marcado.
  const conTab = !sugerida && !tecleando;
  puente.confirmar = activa && conTab ? () => {
    const op = activa.opciones[elegidaAhora];
    if (op.o === 'otra-fecha') verOtras(activa, raiz.current.querySelector('.np-pregunta button[data-marcada]'));
    else contestar(activa, op);
    return true;
  } : null;
  // Lo escrito sin decir de qué proyecto: primero los más probables, y Tab elige
  // el que saca clara ventaja.
  const suelto = reporte && nota && hayTexto && !tecleando ? loSuelto(nota) : null;
  const deCual = useMemo(() => (suelto?.frase ? proyectosProbables(suelto.frase, taller) : null), [suelto?.frase, taller]);
  const decirProyecto = (p) => { decirDeCual(editor.view, { ...suelto, titulo: encabezadoDe(p) }); setError(null); enfocar(); };
  const probable = !activa && conTab ? proyectos.find((p) => p.id === deCual?.probable)?.proyecto ?? null : null;
  if (probable) puente.confirmar = () => { decirProyecto(probable); return true; };
  puente.descartar = activa ? () => { contestar(activa, null); return true; } : null;
  puente.elegirOtra = activa && activa.opciones.length > 1 && leido && !nota.texto.slice(leido.cursor).trim()
    ? (paso) => {
      // Desde la primera, la flecha hacia arriba sigue moviendo el cursor.
      if (elegidaAhora + paso < 0) return false;
      setMarcada({ clave: activa.clave, n: Math.min(elegidaAhora + paso, activa.opciones.length - 1) });
      return true;
    } : null;

  const notas = useMemo(() => (data.bitacora ?? [])
    .map((n, i) => ({ n, i }))
    .filter(({ n }) => n.proyectoId === pid && !(reunion && soloTemas(n.texto)))
    .sort((a, b) => String(b.n.fecha).localeCompare(String(a.n.fecha)) || b.i - a.i)
    .map(({ n }) => n), [data.bitacora, pid, reunion]);

  // ── Escribir desde el plan ──────────────────────────────────────────────
  const escribir = (frase) => {
    const { view } = editor;
    if (reporte) { escribirEnSuParte(view, { pid, titulo: encabezadoDe(proyecto), frase }); return; }
    const actual = lecturaDe(editor).nota;
    if (!actual.texto.trim()) { puente.base = pid; setBase(pid); }
    const ultimo = actual.texto.trim() ? actual.partes.at(-1)?.pid ?? base : pid;
    agregarAlFinal(view, frase, { encabezado: ultimo === pid ? null : `${obra.base.c}:` });
  };
  useEffect(() => {
    if (!fraseInicial || !editor || editor.isDestroyed) return;
    const { texto: escrito, partes } = lecturaDe(editor).nota;
    const suyo = existe(proyectoInicial) ? proyectoInicial : base;
    const ultimo = escrito.trim() ? partes.at(-1)?.pid ?? base : suyo;
    if (!escrito.trim()) { puente.base = suyo; setBase(suyo); }
    agregarAlFinal(editor.view, `${fraseInicial.charAt(0).toUpperCase()}${fraseInicial.slice(1).replace(/[.\s]+$/, '')}.`, { encabezado: ultimo === suyo ? null : `${taller.de(suyo).base.c}:` });
    alPonerFrase?.();
    enfocar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fraseInicial, editor]);
  const correrBarra = (fila, dia) => {
    const actividad = obra.base.t.find((t) => t.id === fila.id);
    // Correr la barra a mano contesta lo que se preguntaba de ella.
    const { nota: actual, anclas } = lecturaDe(editor);
    const duda = actual.lecturas.findLast((x) => x.pid === pid && x.op.o === 'duda' && x.op.t === fila.id && ['fin', 'mover'].includes(x.op.c.o));
    if (duda) conAnclas(editor.view, [...anclas, anclaDe(duda, duda.op.c)]);
    const cambio = alCorrerBarra({ nota: lecturaDe(editor).nota, pid, actividad: { ...actividad, hito: actividad.hito }, dia, hoy, dif: taller.dif });
    if (!cambio) return;
    if (cambio.agrega) { puente.fraseNueva = true; escribir(cambio.agrega); } else reemplazar(editor.view, cambio);
  };
  const corriendo = (va) => {
    setMoviendo(va);
    if (va) { puente.fraseNueva = false; editor.view.dispatch(closeHistory(editor.state.tr)); return; }
    // Una barra movida pide su porqué: la frase queda abierta.
    if (puente.fraseNueva) {
      const { view } = editor;
      const fin = () => (reporte ? view.state.selection.$to.end() : Selection.atEnd(view.state.doc).from);
      view.dispatch(view.state.tr.insertText(' porque ', fin()));
      view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, fin())));
    }
    enfocar();
  };
  // Lo que se toca en el plan no se pregunta.
  const seguro = (id) => {
    const { nota: actual, anclas } = lecturaDe(editor);
    const x = actual.lecturas.findLast((y) => y.op.o === 'duda' && !y.sinEntender && !y.leidaComo && y.pid === pid && y.opciones.some((o) => (o.t ?? o.id) === id));
    if (x) conAnclas(editor.view, [...anclas, anclaDe(x, x.opciones.find((o) => (o.t ?? o.id) === id))]);
  };
  const marcar = (fila) => {
    const x = (fila.tipo === 'espera' ? plan.e : fila.tipo === 'pendiente' ? [...plan.p, ...plan.notas] : plan.t).find((y) => y.id === fila.id);
    if (!x) return;
    escribir(fila.tipo === 'espera' ? obra.completar.llego(x) : fila.tipo === 'pendiente' ? (plan.notas.includes(x) ? `${x.n}: listo.` : obra.completar.listo(x)) : fraseDeTerminada(taller, pid, x));
    seguro(x.id);
    enfocar();
  };

  // ── Lo que contó el equipo, de un toque ─────────────────────────────────
  const [persona, setPersona] = useState(null); // { id, fecha }: solo lo que contó
  const solo = persona?.fecha === reporte?.fecha ? persona?.id ?? null : null;
  const frasesPuestas = useRef(new Set());
  const lineas = useMemo(() => {
    const salida = new Map();
    for (const f of reporte?.filas ?? []) {
      const suya = taller.de(f.id);
      if (!suya) continue;
      const guardadas = reporte.guardadas.filter((n) => n.proyectoId === f.id);
      const enLaHoja = nota?.partes.filter((p) => p.pid === f.id && !p.cab).map((p) => p.t) ?? [];
      const contexto = { lecturas: nota ? lecturasDe(nota, f.id) : [], cambios: guardadas.flatMap((n) => n.plan ?? []), puestas: frasesPuestas.current };
      salida.set(f.id, new Map(f.paso.filter(seDice).flatMap((c) => {
        const linea = fraseDeLinea(c, {
          nombreDe: (id) => suya.base.personas.find((p) => p.id === id)?.n ?? null,
          cambia: (clave) => suya.base.t.some((t) => t.id === clave && !t.hecho),
        });
        if (!linea) return [];
        const enHoja = lineaEscrita(c, linea.frase, { ...contexto, textos: enLaHoja, cambios: [] });
        return [[c, { ...linea, pid: f.id, enHoja, escrita: enHoja || lineaEscrita(c, linea.frase, { ...contexto, textos: guardadas.map((n) => n.texto), lecturas: [] }) }]];
      })));
    }
    return salida;
  }, [reporte, taller, nota]);
  const poner = (linea, nombre) => {
    const { view } = editor;
    if (linea.enHoja) { irAFrase(view, linea.frase); return; }
    // Desde "Todos" se siguen viendo todos, para tocar la siguiente.
    const enTodos = !pid;
    const donde = ponerLinea(view, puente, { ...linea, titulo: encabezadoDe(taller.proyectos.find((p) => p.id === linea.pid).proyecto) });
    frasesPuestas.current.add(linea.frase);
    if (enTodos) setVisto({ id: null, firma: puente.firma });
    vuelaALaHoja(view, donde, nombre);
    enfocar();
  };
  // Con teclado, la siguiente lleva "Tab": lo gris y las preguntas van primero, y
  // una frase a medias se termina antes.
  const enLaLinea = !hayTexto || !leido ? '' : nota.texto.slice(nota.texto.lastIndexOf('\n', leido.cursor - 1) + 1, leido.cursor);
  const puedeTab = Boolean(reporte && editor && conTab && !activa && !probable && conTeclado() && (!hayTexto || (leido && !nota.texto.slice(leido.cursor).split('\n')[0].trim() && (!enLaLinea.trim() || /[.!?:]\s*$/.test(enLaLinea)))));
  const siguienteLinea = (() => {
    if (!puedeTab) return null;
    for (const [id, suyas] of pid ? [[pid, lineas.get(pid) ?? new Map()]] : lineas) {
      const todas = [...suyas].map(([c, linea]) => ({ c, linea, id }));
      const tope = pasoALaVista(todas.map((x) => x.c));
      const aLaVista = !pid && solo ? todas.filter((x) => x.c.quienes?.includes(solo)) : pid || todas.length <= tope + 1 ? todas : todas.slice(0, tope);
      const falta = aLaVista.find((x) => !x.linea.escrita);
      if (falta) return falta;
    }
    return null;
  })();
  puente.ponerLinea = siguienteLinea ? () => { poner(siguienteLinea.linea, raiz.current.querySelector('.lin[data-tab] .lin-nombre')); return true; } : null;
  const accionDe = (id, c) => {
    const linea = lineas.get(id)?.get(c);
    if (!linea) return null;
    return { escrita: linea.escrita, conTab: siguienteLinea?.c === c, alTocar: linea.escrita && !linea.enHoja ? null : (nombre) => poner(linea, nombre) };
  };

  // ── Lo que termina hoy y nadie contó ────────────────────────────────────
  const [iguales, setIguales] = useState(() => (reporte ? dejadasIgual(reporte.fecha) : []));
  const terminan = useMemo(() => (reporte?.esHoy ? terminaHoy({ filas: reporte.filas, fecha: reporte.fecha, taller }) : []), [reporte, taller]);
  const porTerminar = !tecleando && !activa && !suelto && !solo
    ? terminan.find((x) => (!pid || x.pid === pid) && !iguales.includes(x.id) && !yaSeConto(x, { nota, guardadas: reporte.guardadas, filas: reporte.filas })) ?? null : null;

  const completar = (id, que, boton) => {
    const x = faltantes.get(id)?.lectura;
    if (!x) return;
    abrirMenu({
      pid, caja: boton.getBoundingClientRect(), completa: x, clase: que === 'quien' ? 'persona' : 'fecha',
      personas: obra.base.personas.map((p) => p.n), capsula: null,
    });
  };

  // ── La reunión: el siguiente proyecto sin nota ──────────────────────────
  const siguiente = useMemo(() => {
    if (!reunion) return null;
    const i = reunion.enMarcha.indexOf(pid);
    const resto = [...reunion.enMarcha.slice(i + 1), ...reunion.enMarcha.slice(0, Math.max(i, 0))];
    return resto.find((id) => existe(id) && !reunion.conNota.has(id) && !saltados.has(id)) ?? null;
  }, [reunion, pid, saltados, existe]);
  const seguir = () => {
    if (!siguiente) { reunion.alTerminar(); return; }
    setElegida(null);
    setTodos(false);
    setBase(siguiente);
    enfocar();
  };

  // ── Guardar ─────────────────────────────────────────────────────────────
  // Corregir una nota guardada: si la corrección cambia el plan, se pregunta.
  const [correccion, setCorreccion] = useState(null);
  const corregir = ({ doc, documento, entera }) => {
    const { nota: guardada, movidas, revisar } = edicion;
    if (guardada.texto !== partida) {
      setTexto(unirTexto(partida, texto, guardada.texto));
      setPartida(guardada.texto);
      setError('Otra persona cambió esta nota. Se agregó lo suyo: revisa y guarda.');
      return;
    }
    const nueva = pedidosDeNota({ data, taller, doc, documento, nota: entera, hoy, tipo: guardada.tipo, solo: guardada.proyectoId });
    if (nueva.error) { setError(nueva.error); return; }
    const c = cambiosAlCorregir({ data: edicion.data, antes: data, nota: guardada, texto: nueva.notas[0].texto, leida: nueva, movidas, todo: revisar });
    if (revisar ? c.filas.some((f) => f.cambioDespues || f.elegida == null) : c.filas.length) { setCorreccion(c); return; }
    terminarCorreccion(c, {});
  };
  const terminarCorreccion = (c, elecciones) => {
    setCorreccion(null);
    const { pedidos, fuera: noEntraron, error: motivo } = c.pedidosCon(elecciones);
    if (!motivo) pedidos.push(...pedidosDeReemplazo([edicion.nota], () => edicion.nota.id));
    if (motivo || !aplicarLote(edicion.data, pedidos, CTX).ok) { setError(motivo ?? 'No se pudo guardar: los datos cambiaron. Vuelve a intentarlo.'); return; }
    if (pedidos.length) {
      aplicarConDeshacer({
        toast, mutate, colecciones: COLECCIONES_OPERACION, uniqueID: 'escribir-nota',
        cambio: (d) => { const res = aplicarLote(d, pedidos, CTX); return res.ok ? res.datos : d; },
        mensaje: noEntraron.length ? `Nota corregida. Sin cambiar en el plan: ${noEntraron.map((f) => f.nombre).join(', ')}` : 'Nota corregida',
      });
    }
    borrarBorrador(CLAVE_BORRADOR);
    edicion.alTerminar();
  };
  // `hacia`, en la reunión: 'terminar' o el proyecto que se tocó mientras se
  // escribía; sin él, sigue el que falta.
  const guardarHacia = (hacia) => {
    if (!editor) return;
    if (!texto.trim()) { if (reunion) { reunion.alVer?.(pid); setSaltados((s) => new Set(s).add(pid)); seguir(); } return; }
    const doc = editor.getJSON();
    const { documento, anclas } = lecturaDe(editor);
    const entera = comoSeLeyo(leerNota(taller, documento.texto, { base, anclas, temas: puente.temas, fijas: fijasDe(documento), aparte: puente.aparte, aclarar: true }));
    if (reporte && loSuelto(entera)) { asentar(editor.view); setError('Falta elegir el proyecto.'); return; }
    // Lo que falta confirmar se pregunta una vez antes de guardar.
    const faltan = dudasDe(entera).map((x) => x.frase.trim());
    if (faltan.some((f) => !repasado?.includes(f))) { asentar(editor.view); setRepasado(faltan); enfocar(); return; }
    if (edicion) { corregir({ doc, documento, entera }); return; }
    const r = pedidosDeNota({ data, taller, doc, documento, nota: entera, hoy, reunion, reporte: Boolean(reporte) });
    r.pedidos.push(...pedidosDeReemplazo(r.notas, (i) => ({ $creado: i })));
    if (r.error || !aplicarLote(data, r.pedidos, CTX).ok) {
      setError(r.error ?? 'No se pudo guardar: los datos cambiaron. Vuelve a intentarlo.');
      return;
    }
    const antes = { texto, base, anclas, reemplazos, sola: r.notas.length === 1 && r.notas[0].proyectoId === base };
    if (reunion) viajaASuProyecto(editor.view.dom, pestanas.current?.querySelector(`[data-proyecto="${CSS.escape(r.notas[0].proyectoId)}"]`), proyecto);
    else if (!quieto() && hoja.current) {
      const copia = document.createElement('div');
      copia.className = 'np-hoja-que-baja editor-rico-superficie bitacora-contenido';
      copia.setAttribute('aria-hidden', 'true');
      copia.innerHTML = editor.view.dom.innerHTML;
      hoja.current.append(copia);
      copia.addEventListener('animationend', () => copia.remove());
      window.setTimeout(() => copia.remove(), 600);
    }
    aplicarConDeshacer({
      toast, mutate, colecciones: COLECCIONES_OPERACION, uniqueID: 'escribir-nota',
      cambio: (d) => {
        const res = aplicarLote(d, r.pedidos, CTX);
        if (!res.ok) return d;
        // "Lección: …" deja también la lección del proyecto.
        return registrarExtras(r.notas, { fecha: reunion?.fecha ?? aIso(hoy), autorId: taller.yoId })(res.datos);
      },
      mensaje: `${reporte ? 'Reporte guardado' : 'Nota guardada'}${sinEnvio?.() ? ' en este equipo, pendiente de envío' : ''}${r.notas.length === 1 ? '' : ` en ${r.notas.length} proyectos`}${extrasEnTexto(r.notas).map((x) => `; ${x}`).join('')}`,
      alDeshacer: () => {
        // Con la hoja cerrada, lo deshecho queda como borrador.
        if (reporte && !enPantalla.current.vivo) {
          const nuevo = leerBorrador(CLAVE_BORRADOR, { campos: ['texto'] })?.texto;
          guardarBorrador(CLAVE_BORRADOR, { texto: nuevo ? `${antes.texto.trimEnd()}\n${nuevo}` : antes.texto, anclas: antes.anclas, fecha: aIso(hoy) }, { campos: ['texto'] });
          reporte.alDevolver();
          return;
        }
        // La hoja abierta puede ser otra, si se salió y se volvió a entrar.
        const devolver = hojasAbiertas.get(CLAVE_BORRADOR);
        if (devolver) { devolver(antes); return; }
        const nuevo = leerBorrador(CLAVE_BORRADOR, { campos: ['texto'] })?.texto;
        guardarBorrador(CLAVE_BORRADOR, { texto: nuevo ? `${antes.texto.trimEnd()}\n${nuevo}` : antes.texto, proyectoId: antes.base, anclas: antes.anclas, fecha: aIso(hoy) }, { campos: ['texto'] });
      },
    });
    borrarBorrador(CLAVE_BORRADOR);
    if (!r.notas.some((n) => n.proyectoId === pid)) setBase(r.notas[0].proyectoId); else setBase(pid);
    setTexto('');
    setRecuperado(null);
    setElegida(null);
    setError(null);
    setRepasado(null);
    setFuera(r.fuera);
    setReemplazos([]);
    if (reporte) { setVisto(null); if (!r.fuera.length) reporte.alGuardar?.(); return; }
    enfocar();
    if (!reunion) return;
    reunion.alGuardar(r.notas.map((n) => n.proyectoId));
    // Con un cambio que no entró, se queda para leer por qué.
    if (r.fuera.length) return;
    if (hacia && hacia !== 'terminar') { setVisto(null); setTodos(false); setBase(hacia); return; }
    pasoSolo.current = window.setTimeout(() => {
      if (!enPantalla.current.vivo) return;
      if (hacia === 'terminar') reunion.alTerminar(); else seguirRef.current();
    }, ANTES_DE_SEGUIR);
  };
  const guardar = () => guardarHacia(null);
  // Lo que se deshizo vuelve a la hoja. Lo que ya se escribe se conserva debajo.
  const devolver = (antes) => {
    puente.anclasPorPoner = antes.anclas;
    setReemplazos((r) => [...r, ...(antes.reemplazos ?? [])]);
    setVisto(null);
    setBase(antes.base);
    setTexto(texto.trim() ? [antes.texto.trimEnd(), !reporte && !(antes.sola && antes.base === base) && `${taller.de(base)?.base.c ?? ''}:`, texto].filter(Boolean).join('\n') : antes.texto);
    setFuera([]);
  };
  const enPantalla = useRef({ vivo: false });
  useLayoutEffect(() => {
    enPantalla.current = { vivo: true };
    hojasAbiertas.set(CLAVE_BORRADOR, devolver);
    if (escritura) escritura.current = { pendiente: () => Boolean(editor && texto.trim()), guardarYTerminar: () => guardarHacia('terminar') };
  });
  useEffect(() => () => { enPantalla.current.vivo = false; if (escritura) escritura.current = null; }, [escritura]);
  useLayoutEffect(() => () => { hojasAbiertas.delete(CLAVE_BORRADOR); }, [CLAVE_BORRADOR]);
  // En una columna, cada proyecto de la reunión empieza desde arriba (R6, 25 dic).
  const yaVisto = useRef(pid);
  const enReunion = Boolean(reunion);
  useLayoutEffect(() => {
    if (!enReunion || yaVisto.current === pid) return;
    yaVisto.current = pid;
    // Después de que el editor se vacía, que también acomoda la vista.
    const espera = window.setTimeout(() => {
      const escribir = raiz.current;
      if (escribir && escribir.getBoundingClientRect().top < parseFloat(getComputedStyle(escribir).scrollMarginTop)) escribir.scrollIntoView({ block: 'start' });
    }, 60);
    return () => window.clearTimeout(espera);
  }, [enReunion, pid]);
  const seguirRef = useRef(seguir);
  useLayoutEffect(() => { seguirRef.current = seguir; });

  // La tarjeta de la nota crece con el texto y no se encoge mientras se escribe:
  // lo de abajo se queda en su sitio aunque entren y salgan botones.
  const alto = useRef({ ancho: 0, alto: 0 });
  useLayoutEffect(() => {
    const tarjeta = hoja.current?.closest('.np-hoja');
    if (!tarjeta) return;
    if (!hayTexto || alto.current.ancho !== tarjeta.offsetWidth) tarjeta.style.minHeight = '';
    const mide = tarjeta.offsetHeight;
    if (hayTexto && alto.current.ancho === tarjeta.offsetWidth) alto.current.alto = Math.max(alto.current.alto, mide);
    else alto.current = { ancho: tarjeta.offsetWidth, alto: mide };
    if (hayTexto) tarjeta.style.minHeight = `${alto.current.alto}px`;
    // Si la hoja pasa del alto visible, al bajar se llega a su final y a "Guardar".
    const lado = tarjeta.parentElement;
    lado.style.top = `${Math.min(0, lado.getBoundingClientRect().bottom - lado.lastElementChild.getBoundingClientRect().bottom)}px`;
  });

  // ── Hilos de la frase a su barra ────────────────────────────────────────
  const medirHilos = () => {
    const plano = planRef.current;
    if (!plano || !hoja.current || !editor || editor.isDestroyed) return [];
    const tarjeta = hoja.current.closest('.np-hoja').getBoundingClientRect();
    const marco = plano.getBoundingClientRect();
    if (marco.left < tarjeta.right + 12) return [];
    const x1 = marco.left + 8;
    const fila = (id) => plano.querySelector(`[data-fila="${CSS.escape(id)}"]`);
    const medio = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
    const cuerpo = raiz.current.closest('.page-frame-body')?.getBoundingClientRect();
    const seVe = (y) => !cuerpo || (y > cuerpo.top + 4 && y < cuerpo.bottom - 4);
    if (elegida) {
      const lista = raiz.current.querySelector('.np-notas');
      const destino = fila(elegida) ?? (elegida.startsWith('nota:') || decisiones.some((d) => d.id === elegida) ? fila('decisiones') : null);
      if (!lista || !destino) return [];
      const r = lista.getBoundingClientRect();
      const y1 = medio(destino);
      return [...lista.querySelectorAll('.np-nota')].flatMap((el, i) => {
        const y0 = medio(el);
        return y0 > r.top + 44 && y0 < r.bottom - 6 && seVe(y0) && seVe(y1) ? [{ clave: `${elegida}${i}`, grupo: 'elegida', x0: r.right, y0, x1, y1, tono: 'var(--np-color)' }] : [];
      });
    }
    if (!nota) return [];
    const conFoco = editor.view.hasFocus();
    const actual = conFoco ? enCurso : null;
    return lecturas.flatMap((x) => {
      if ((x.op.o === 'sobre' && enCurso !== x) || !juntoAlFoco(x)) return [];
      const destino = fila(x.op.o === 'dec' ? 'decisiones' : filaDe(x));
      const capsula = nota.capsulas.filter((c) => c.i >= x.ini && c.i < x.fin).at(-1);
      if (!destino || !capsula || lecturaDe(editor).nota !== leida) return [];
      const c = cajaDe(editor.view, capsula);
      const y0 = (c.top + c.bottom) / 2;
      const y1 = medio(destino);
      if (!seVe(y0) || !seVe(y1)) return [];
      return [{ clave: `${x.clave}${x.op.o}${x.op.t ?? ''}`, grupo: x.clave, x0: tarjeta.right, y0, x1, y1, tono: tonoDe(x.op.o), tenue: Boolean(actual && actual !== x), punteado: x.op.o === 'duda' }];
    });
  };

  const mirar = (id) => {
    // El proyecto que se toca manda sobre el paso automático al siguiente.
    window.clearTimeout(pasoSolo.current);
    if (id === pid) { if (reporte && id) editor?.view.focus(); return; }
    setElegida(null);
    setTodos(false);
    if (reporte) {
      if (!id) { setVisto({ id: null, firma: leido?.firma }); return; }
      // Tocar un proyecto lleva a su parte de la hoja.
      setVisto(null);
      escribirEnSuParte(editor.view, { pid: id, titulo: encabezadoDe(taller.proyectos.find((p) => p.id === id).proyecto) });
      editor.view.focus();
      // En una columna la hoja puede haber quedado arriba.
      requestAnimationFrame(() => {
        const tarjeta = hoja.current?.closest('.np-hoja');
        const visible = parseFloat(tarjeta ? getComputedStyle(tarjeta).scrollMarginTop : 0);
        if (tarjeta && tarjeta.getBoundingClientRect().top < visible) tarjeta.scrollIntoView({ block: 'start' });
      });
      return;
    }
    // En la reunión cada nota es de su proyecto: al pasar a otro se guarda la que
    // se escribe. Si falta confirmar algo, se pregunta antes de pasar.
    if (reunion && hayTexto) { guardarHacia(id); return; }
    if (hayTexto) setVisto({ id, firma: leido?.firma });
    else setBase(id);
  };

  if (!taller.proyectos.length) {
    return (
      <>
        {modos && <ViewToolbar as="section" className="page-frame-toolbar bitacora-filtros" label="Vista de la bitácora" modes={modos} />}
        <div className="page-frame-body es-workbench"><EmptyState Icon={IconProyecto} title="Todavía no hay proyectos" description="Crea uno en Proyectos para escribir su primera nota" /></div>
      </>
    );
  }

  const cuantas = (id) => (notaVista ? notaVista.lecturas.filter((x) => x.pid === id && (x.op.o !== 'sobre' || x.op.igual)).length : 0);
  const filaElegida = elegida ? filas.find((f) => f.id === elegida) : null;
  const decisionElegida = elegida ? decisiones.find((d) => d.id === elegida) : null;
  // Lo que hay que conversar del proyecto: al tocar un punto, la nota empieza
  // con él y queda abierta para apuntar lo que se decide.
  const puntos = reunion?.puntosDe?.(pid) ?? [];
  const delDia = reporte && pid ? reporte.filas.find((f) => f.id === pid) : null;
  const semana = delDia ? { titulo: reporte.titulo, esHoy: reporte.esHoy, ...delDia } : reunion?.semanaDe?.(pid) ?? null;
  const conNota = (reunion ?? reporte)?.conNota;
  const soloVisto = (id) => Boolean(reunion?.vistos?.has(id)) && !conNota.has(id) && id !== pid;
  // Con puntos por conversar, las frases de ejemplo repetirían lo mismo.
  const parteVacia = edicion ? false : reporte ? !nota || !conAlgoEscrito(nota, pid) : !hayTexto;
  const rapidas = !parteVacia || !obra || puntos.length ? [] : obra.completar.rapidas(obra.plan);
  // Ya se dijo algo de un punto si está escrito o si la nota cambia su actividad.
  const dichas = activas.flatMap((x) => [x.op.t, x.op.id]).filter(Boolean);
  const esperaYaEscrita = (p) => { const frase = p.que === 'respuesta' && fraseDeEspera(taller, pid, p.texto); return Boolean(frase) && nota.texto.includes(frase); };
  const tratado = (p) => Boolean(nota && (nota.texto.includes(p.texto) || esperaYaEscrita(p) || dichas.some((id) => p.id.split(':').at(-1) === String(id).split(':').at(-1))));
  // Lo que se espera ya está en "Por conversar": en el plan sale al hablar de eso.
  const ultima = (id) => String(id).split(':').at(-1);
  const yaDicho = new Set(puntos.filter((p) => p.que === 'espera' && !tratado(p)).map((p) => ultima(p.id)));
  const sinRepetidas = filas.filter((f) => f.tipo !== 'espera' || f.nueva || f.id === elegida || !yaDicho.has(ultima(f.id)));
  // Mientras se escribe en el iPad o el teléfono, lo que cambia queda a la vista.
  const filasVistas = pantallaBaja() && editor?.isFocused && !moviendo ? loTocadoPrimero(sinRepetidas, tocadas) : sinRepetidas;
  const cifrasVistas = cifras && { ...cifras, enEspera: cifras.enEspera - (filas.length - filasVistas.length) };
  const tratar = (p) => { if (!tratado(p)) escribir(`${p.texto}${/[.!?:]$/.test(p.texto) ? ' ' : ': '}`); editor?.view.focus(); };
  const diceGuardar = repasando ? 'Guardar sin confirmar' : !reunion ? 'Guardar' : hayTexto ? (siguiente ? 'Guardar y seguir' : 'Guardar y terminar') : siguiente ? 'Siguiente' : 'Terminar';
  // La palabra entera, no solo lo que falta: "campo" y no "mpo".
  const palabraSugerida = lugar && sugerida ? `${nota?.texto.slice(0, leido.cursor).match(/[\p{L}\p{N}]*$/u)?.[0] ?? ''}${sugerida}`.trim() : '';
  // En qué macro queda un encargo con día; se puede elegir otra.
  const lugarDe = (x) => {
    const macro = x.op.o === 'pend' && x.op.v ? macroDePendiente(plan, activas, x) : null;
    return macro && {
      nombre: macro.n,
      alTocar: (boton) => abrirMenu({ pid, caja: boton.getBoundingClientRect(), clase: 'actividad', capsula: null, deLugar: x, elegida: macro.id, actividades: plan.t.filter((t) => t.kind === 'macro' && !t.hecho && !t.conHora) }),
    };
  };
  const leidas = activas.filter(juntoAlFoco).flatMap((x) => rotulosDeLectura(x.op, plan, obra.base).map((r) => ({ ...r, clave: `${x.clave}${r.aparte ?? ''}`, lugar: lugarDe(x) })));
  const encargos = activas.filter((x) => x.op.o === 'pend' && x.op.v && juntoAlFoco(x))
    .flatMap((x) => [].concat(x.op.r ?? []).map((n) => ({ personaId: nombreAId.get(n), fecha: aIso(x.op.v) }))).filter((e) => e.personaId);
  const otroSinTexto = !reporte && hayTexto && nota && pid !== leido.donde && !nota.partes.some((p) => p.pid === pid);
  return (
    <>
      <ViewToolbar
        as="section"
        className="page-frame-toolbar bitacora-filtros"
        label={reunion ? 'Proyectos de la reunión' : reporte ? 'Proyectos del reporte' : 'Vista y proyecto'}
        modes={modos}
        filters={(
          <div ref={pestanas} className="np-proyectos" role="group" aria-label="Proyecto" style={{ '--np-cuentas-libres': Math.max(0, 2 - taller.proyectos.filter(({ id }) => cuantas(id) > 0).length) }}>
            {reporte && <button type="button" className="np-proyecto" aria-pressed={!pid} style={{ '--p-color': 'var(--primary)' }} onClick={() => mirar(null)}><span>Todos</span></button>}
            {proyectos.map(({ id, proyecto: p }) => (
              <button key={id} type="button" className="np-proyecto" data-proyecto={id} aria-pressed={id === pid} title={p.nombre} data-listo={conNota?.has(id) || undefined} data-visto={soloVisto(id) || undefined} onClick={() => mirar(id)}
                style={{ '--p-color': colorPintado(p.color ?? 'var(--primary)') }}>
                <IconoProyecto proyecto={p} size="compacto" />
                <span>{p.codigo || p.nombre}</span>
                {cuantas(id) > 0 ? <b key={cuantas(id)} className="tnum">{cuantas(id)}</b>
                  : conNota?.has(id) && <IconActual className="np-proyecto-listo" role="img" aria-label="Con nota" />}
                {soloVisto(id) && !cuantas(id) && <IconSeparador className="np-proyecto-visto" role="img" aria-label="Visto, sin acuerdos" />}
              </button>
            ))}
          </div>
        )}
      />
      <div className="page-frame-body es-workbench np-cuerpo">
        <div ref={raiz} className={`np-escribir ${reporte ? 'es-reporte' : ''}`.trim()} style={{ '--p-color': colorPintado(proyecto?.color ?? 'var(--primary)') }}>
          <EstampasDeCapsulas destino={raiz} personas={data.responsables ?? []} proyectos={taller.proyectos.map((p) => p.proyecto)} />
          <div className="np-izquierda">
            <section className="np-hoja" aria-label={reunion ? 'Acuerdos' : reporte ? 'Reporte del día' : edicion ? 'Corregir nota' : 'Escribir nota'}>
              {(reunion || edicion) && <header className="np-hoja-titulo"><h2>{reunion ? 'Acuerdos' : `Nota del ${conDia(hoy)}`}</h2></header>}
              <AvisoBorrador borrador={recuperado} onDescartar={() => { borrarBorrador(CLAVE_BORRADOR); setTexto(edicion?.nota.texto ?? ''); setPartida(edicion?.nota.texto ?? ''); setRecuperado(null); }}
                alPasarAHoy={reporte || edicion ? null : () => setRecuperado(null)} />
              <div ref={hoja} className="np-lienzo" onMouseDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); editor?.commands.focus('end'); } }}>
                <EditorRico
                  value={texto}
                  onChange={(valor) => { setTexto(valor); setElegida(null); setError(null); setFuera([]); if (!valor.trim()) setRecuperado(null); }}
                  limite={reporte ? LIMITE_REPORTE : LIMITE_TEXTO}
                  sinBarra
                  autoFocus={window.matchMedia?.('(pointer: fine)').matches}
                  alListo={setEditor}
                  etiqueta={reporte ? 'Reporte del día' : 'Nota'}
                  placeholder={reunion ? 'Escribe los acuerdos' : reporte ? 'Escribe el reporte del día' : 'Escribe una nota'}
                  alPegar={reporte ? (pegado) => conEncabezados(pegado, taller.proyectos.map((p) => p.proyecto)) : null}
                  personas={personas}
                  entregables={proyecto?.entregables ?? []}
                  actividades={pid ? actividadesDeProyecto(data, pid) : []}
                  extensiones={extensiones}
                />
                {lugar && (
                  <div ref={fantasma} className="np-lo-que-sigue" aria-hidden="true" style={{ top: lugar.top, textIndent: lugar.sangria }}
                    onPointerDown={(e) => { e.preventDefault(); editor.view.focus(); aceptarLoQueSigue(editor.view, puente); }}>
                    <span key={sugerida}>{sugerida}</span><kbd>Tab</kbd>
                  </div>
                )}
              </div>
              <div className="np-leido"><ListaDeCambios rotulos={leidas} porNombre={porNombre} /></div>
              {!reporte && !tecleando && <LoDeEsaSemana data={data} encargos={encargos} porId={porId} />}
              {reemplazable && (
                <div className="np-antes" data-unida={unida ? '' : undefined}>
                  <span>{unida ? 'Reemplaza a' : 'Antes'}</span>
                  <p>{comoFrase(reemplazable.texto)}</p>
                  <time dateTime={reemplazable.fecha}>{conDia(deIso(reemplazable.fecha))}</time>
                  {unida
                    ? <IconButton label="No reemplazar" Icon={IconCerrar} onClick={() => setReemplazos(reemplazos.filter((r) => r !== unida))} />
                    : <button type="button" className="btn-ghost" onClick={() => { setReemplazos([...reemplazos, { pid, decision: decidida, anterior: { id: reemplazable.id, texto: reemplazable.texto, fecha: reemplazable.fecha } }]); enfocar(); }}>Reemplazar</button>}
                </div>
              )}
              {preguntas.length > 0 && (
                <PorConfirmar preguntas={preguntas} faltan={dudas.length} elegida={elegidaAhora} conTab={conTab} conFrase={repasando || suyas.length > 1}
                  base={(id) => taller.de(id).base} mas={taller.mas} porNombre={porNombre} alMarcar={(x, n) => setMarcada({ clave: x.clave, n })} alElegir={contestar} alVerOtras={verOtras} />
              )}
              {incompleto && (
                <div className="np-falta">
                  {incompletos.length > 1 && <span>{incompleto.op.q}</span>}
                  {faltantes.get(incompleto.op.id)?.quien && <button type="button" onClick={(e) => completar(incompleto.op.id, 'quien', e.currentTarget)}><IconTeclaPersona aria-hidden="true" />Responsable</button>}
                  {faltantes.get(incompleto.op.id)?.cuando && <button type="button" onClick={(e) => completar(incompleto.op.id, 'cuando', e.currentTarget)}><IconSecCalendario aria-hidden="true" />Fecha</button>}
                </div>
              )}
              {deLoQueSigue.length > 0 && (
                <div className="np-falta">
                  {deLoQueSigue.map((o) => (
                    <button key={o.clave} type="button" title={o.nombres.join(', ')} onClick={() => decirLoQueSigue(o.clave)}>
                      {o.clave === 'igual' ? <IconSecCalendario aria-hidden="true" /> : <IconFijar aria-hidden="true" />}{o.texto}
                    </button>
                  ))}
                </div>
              )}
              {suelto && (
                <DeQueProyecto suelto={suelto} conFrase={nota.partes.some((p) => p.pid)} proyectos={deCual.orden.map((id) => proyectos.find((p) => p.id === id).proyecto)}
                  probable={deCual.probable} conTab={Boolean(probable) && conTeclado()} alElegir={decirProyecto} />
              )}
              {porTerminar && (
                <TerminaHoy key={porTerminar.id} x={porTerminar} proyecto={taller.proyectos.find((p) => p.id === porTerminar.pid).proyecto}
                  alTerminar={() => poner(lineaDeTermino(porTerminar, taller))} alDejar={() => setIguales(dejarIgual(reporte.fecha, porTerminar.id))}
                  alPasar={(boton) => abrirMenu({ pid: porTerminar.pid, caja: boton.getBoundingClientRect(), clase: 'fecha', capsula: null, alElegirDia: (dia) => poner(lineaDeOtroDia(porTerminar, dia, taller)) })} />
              )}
              {error && <p className="np-aviso" role="alert"><IconRiesgo aria-hidden="true" /><span>{error}</span></p>}
              {fuera.length > 0 && (
                <div className="np-aviso" role="status">
                  <IconRiesgo aria-hidden="true" />
                  <ul>{fuera.map((f, i) => <li key={i}><b>{f.nombre}</b>: {f.motivo}</li>)}</ul>
                  <IconButton label="Cerrar aviso" Icon={IconCerrar} onClick={() => setFuera([])} />
                </div>
              )}
              <footer className="np-pie">
                <div className="np-rapidas">
                  {rapidas.map(({ clase, texto: t }) => {
                    const Icono = ICONO_RAPIDA[clase];
                    return <button key={t} type="button" onClick={() => { escribir(t); editor?.view.focus(); }}><Icono aria-hidden="true" />{t.trim()}</button>;
                  })}
                  {otroSinTexto && (
                    <button type="button" onClick={() => { agregarAlFinal(editor.view, '', { encabezado: `${obra.base.c}:` }); editor.view.focus(); }}>
                      <IconAgregar aria-hidden="true" />{obra.base.c}
                    </button>
                  )}
                </div>
                {edicion && <button type="button" className="btn-ghost" onClick={() => { borrarBorrador(CLAVE_BORRADOR); edicion.alTerminar(); }}>Cancelar</button>}
                <button type="button" className="btn-cta" disabled={!algoEscrito && !reunion} aria-keyshortcuts="Meta+Enter Control+Enter" onClick={guardar}>
                  {diceGuardar}
                  {hayTexto && conTeclado() && <kbd aria-hidden="true">{ATAJO_GUARDAR}</kbd>}
                </button>
              </footer>
            </section>
            {puntos.length > 0 && <PuntosDeReunion key={`p${pid}`} puntos={puntos} porId={porId} tratado={tratado} alTocar={tratar} alResponder={responderAcuerdo} esperaDe={(p) => fraseDeEspera(taller, pid, p.texto)} alEsperar={(p) => { escribir(fraseDeEspera(taller, pid, p.texto)); enfocar(); }} />}
            {filaElegida
              ? <DetrasDeLaFecha key={filaElegida.id} data={data} fila={filaElegida} hoy={hoy} porId={porId} alCerrar={() => setElegida(null)} />
              : reporte && !pid ? <ReporteGuardado notas={reporte.guardadas} proyectos={data.proyectos} texto={reporte.enTexto} alCorregir={reporte.alCorregir} />
              : (!(reporte || edicion) || notas.length > 0) && <NotasDelProyecto key={pid} notas={notas} hoy={hoy} porId={porId} reunionId={reunion?.id ?? null} soloUna={decisionElegida?.notaId ?? null} alCerrar={() => setElegida(null)} />}
          </div>
          <div ref={planRef} className="np-derecha">
            {reporte && !pid && <ProyectosDelDia titulo={reporte.titulo} esHoy={reporte.esHoy} filas={reporte.filas} notas={reporte.generales} personas={reporte.personas} solo={solo} alElegirPersona={(id) => setPersona({ id, fecha: reporte.fecha })} porId={porId} alAbrir={mirar} accionDe={accionDe} />}
            {semana && <PasoYViene key={`s${pid}`} semana={semana} porId={porId} accionDe={delDia ? (c) => accionDe(pid, c) : null} />}
            {plan && (
              <PlanVivo
                key={pid} codigo={obra.base.c} filas={filasVistas} masPendientes={masPendientes} todosLosPendientes={todosLosPendientes} alVerPendientes={() => setTodos((v) => !v)}
                proyecto={proyecto} desde={reunion?.anterior ? deIso(reunion.anterior.fecha) : null}
                ventana={ventana} decisiones={decisiones} cifras={cifrasVistas} hoy={hoy} esHabil={taller.esHabil} mas={taller.mas}
                tocadas={tocadas} leves={leves} elegida={elegida} alElegir={(id) => setElegida((e) => (e === id ? null : id))}
                alCorrer={correrBarra} alCorriendo={corriendo} alMarcar={marcar} alCompletar={completar} faltantes={faltantes} porNombre={porNombre} moviendo={moviendo}
              />
            )}
          </div>
          <BarraDeTeclado activa={hayTexto && !menu && !correccion} sugerencia={palabraSugerida} alAceptar={() => aceptarLoQueSigue(editor.view, puente)} guardar={guardar} dice={diceGuardar} puedeGuardar={algoEscrito}
            hoja={hoja} renglon={leido?.firma} cursor={() => (editor?.view.hasFocus() ? editor.view.coordsAtPos(editor.state.selection.head).bottom : null)} />
          <Hilos medir={medirHilos} />
        </div>
        {correccion && <CambiosAlCorregir filas={correccion.filas} alCerrar={() => { setCorreccion(null); enfocar(); }} alGuardar={(e) => terminarCorreccion(correccion, e)} />}
        {menu && <MenuCapsula key={menu.id} menu={menu} alElegir={elegirEnMenu} alCerrar={alCerrarMenu} hoy={hoy} esHabil={taller.esHabil} porNombre={porNombre} />}
      </div>
    </>
  );
}
