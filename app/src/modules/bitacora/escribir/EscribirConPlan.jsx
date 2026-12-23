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
import AvisoBorrador from '../../../components/AvisoBorrador.jsx';
import EditorRico from '../../../components/EditorRico.jsx';
import IconoProyecto from '../../../components/IconoProyecto.jsx';
import { aplicarConDeshacer } from '../../../components/avisoDeshacer.jsx';
import { EmptyState, IconButton, ViewToolbar } from '../../../components/ui.jsx';
import { borrarBorrador, guardarBorrador, leerBorrador } from '../../../lib/borrador.js';
import { colorPintado } from '../../../lib/colorProyecto.js';
import { COLECCIONES_OPERACION } from '../../../lib/deshacer.js';
import { hoyISO } from '../../../lib/domain.js';
import { conAlgoEscrito, conEncabezados, encabezadoDe, loSuelto } from '../../../lib/reporte-del-dia.js';
import { extrasEnTexto, registrarExtras } from '../../../lib/registro-reporte.js';
import { IconActual, IconAgregar, IconCerrar, IconFijar, IconHecha, IconRiesgo, IconSecCalendario, IconSecEsperas, IconTeclaPersona } from '../../../lib/icons.js';
import { conFecha, conQuien, valeOfrecer } from '../../../lib/notas-plan/completar.js';
import { aIso, deIso } from '../../../lib/notas-plan/dias.js';
import { alCorrerBarra, alCorrerCapsula, duracion, fechaComo, otraActividad } from '../../../lib/notas-plan/edicion.js';
import { cifrasDelPlan, decisionesDelProyecto, filasDelPlan, ventanaDelPlan } from '../../../lib/notas-plan/filas.js';
import { pedidosDeNota } from '../../../lib/notas-plan/guardar.js';
import { opcionesDeLoQueSigue } from '../../../lib/notas-plan/lo-que-sigue.js';
import { conSuDia, conSuNombre } from '../../../lib/notas-plan/por-confirmar.js';
import { aTexto, fijasDe } from '../../../lib/notas-plan/documento.js';
import { planEntonces } from '../../../lib/notas-plan/reunion.js';
import { anclaDe, cambiosDe, crearTaller, fraseDeTerminada, fraseEn, leerNota, lecturasDe, proyectoEn } from '../../../lib/notas-plan/nota.js';
import { aplicarLote } from '../../../lib/operaciones/index.js';
import { soloTemas } from '../../../lib/puntos-de-reunion.js';
import { responsablesActivos } from '../../../lib/team-management.js';
import { actividadesDeProyecto } from '../../../lib/reuniones.js';
import EstampasDeCapsulas, { claveDeEstampa } from './EstampasDeCapsulas.jsx';
import Hilos from './Hilos.jsx';
import MenuCapsula from './MenuCapsula.jsx';
import NotasDelProyecto, { DetrasDeLaFecha } from './NotasDelProyecto.jsx';
import PlanVivo from './PlanVivo.jsx';
import PorConfirmar from './PorConfirmar.jsx';
import PuntosDeReunion from './PuntosDeReunion.jsx';
import PasoYViene from './PasoYViene.jsx';
import { DeQueProyecto, ProyectosDelDia, ReporteGuardado } from './DiaEntero.jsx';
import { ListaDeCambios, rotulosDeLectura, tonoDe } from './rotulos.jsx';
import {
  aceptarLoQueSigue, agregarAlFinal, asentar, cajaDe, conAnclas, CorregirAlTerminar, CLAVE_LECTURA, decirDeCual, escribirEnSuParte, LecturaDeNota, lecturaDe, reemplazar, releer,
} from './lectura-en-editor.js';
import './escribir.css';

const CLAVE_NOTA = 'arttracker:borrador-nota';
const CLAVE_REUNION = 'arttracker:borrador-nota-reunion';
export const CLAVE_REPORTE = 'arttracker:borrador-reporte';
// Al guardar en la reunión se ve caer la nota antes de pasar al siguiente.
const ANTES_DE_SEGUIR = 620;
// Una nota por proyecto admite 3000 caracteres; escrita de una vez para varios
// proyectos puede ser más larga antes de repartirse.
const LIMITE_TEXTO = 9000;
const LIMITE_REPORTE = 24000;
// Con más frases que estas, solo se une la que se está escribiendo.
const VARIAS = 3;
const CTX = { canal: 'interfaz' };
const SALIDA_DEL_MENU = 360;
// Lo gris sale en una pausa corta; a mitad de una palabra rápida distrae.
const PAUSA_ANTES_DE_OFRECER = 260;
const ICONO_RAPIDA = { pend: IconHecha, espera: IconSecEsperas, hecho: IconHecha, fin: IconSecCalendario };
const conMenuAbierto = (linea) => /(?:^|\s)[@#$/][^@#$/\n]{0,28}$/.test(linea);
const ultimaFrase = (linea) => {
  let desde = 0;
  for (const m of linea.matchAll(/[.;]\s+/g)) desde = m.index + m[0].length;
  return linea.slice(desde);
};
const quieto = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// `reunion`: lo que da `reunionEnCurso` (lib/notas-plan/reunion.js) más
// `semanaDe(pid)`, lo que pasó y lo que viene; `puntosDe(pid)`, lo que hay que
// conversar; `alGuardar` y `alTerminar`.
// `reporte`: { fecha, titulo, filas, conNota, guardadas, alGuardar }, el día que
// se cuenta y lo que pasó en cada proyecto (lib/reporte-del-dia.js).
export default function EscribirConPlan({ data, mutate, proyectoInicial = null, modos = null, reunion = null, reporte = null }) {
  const toast = useToast();
  const hoy = deIso(reporte?.fecha ?? hoyISO());
  const CLAVE_BORRADOR = reporte ? CLAVE_REPORTE : reunion ? CLAVE_REUNION : CLAVE_NOTA;
  const taller = useMemo(() => crearTaller(data, { hoy, yoId: data.ajustes?.miResponsableId ?? null }), [data, hoy]);
  // En la reunión, los proyectos van en el orden en que se recorren.
  const proyectos = useMemo(() => {
    if (!reunion) return taller.proyectos;
    const lugar = new Map(reunion.orden.map((id, i) => [id, i]));
    return [...taller.proyectos].sort((a, b) => (lugar.get(a.id) ?? 99) - (lugar.get(b.id) ?? 99));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taller, reunion?.orden.join()]);
  const existe = useCallback((id) => taller.proyectos.some((p) => p.id === id), [taller]);
  const [recuperado, setRecuperado] = useState(() => leerBorrador(CLAVE_BORRADOR, { campos: ['texto'] }));
  const [texto, setTexto] = useState(() => recuperado?.texto ?? '');
  // El proyecto de lo que va antes del primer encabezado: el del borrador, el
  // pedido en la dirección o el de la última nota.
  const [baseElegida, setBase] = useState(() => recuperado?.proyectoId || proyectoInicial
    || (reunion && (proyectos.find((p) => !reunion.conNota.has(p.id)) ?? proyectos[0])?.id)
    || [...(data.bitacora ?? [])].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).find((n) => existe(n.proyectoId))?.proyectoId || null);
  // El reporte es de todos: cada parte dice de qué proyecto es.
  const base = reporte ? null : existe(baseElegida) ? baseElegida : proyectos[0]?.id ?? null;
  const [visto, setVisto] = useState(null); // { id, firma }: mirar otro plan sin escribir en él; sin `id`, todos
  const [leido, setLeido] = useState(null);
  const [elegida, setElegida] = useState(null);
  const [todosLosPendientes, setTodos] = useState(false);
  const [menu, setMenu] = useState(null);
  const [moviendo, setMoviendo] = useState(false);
  const [fuera, setFuera] = useState([]);
  const [saltados, setSaltados] = useState(() => new Set());
  const [error, setError] = useState(null);
  // Lo que quedó por confirmar y ya se mostró al guardar.
  const [repasado, setRepasado] = useState(null);
  const [marcada, setMarcada] = useState({ clave: null, n: 0 });
  const [editor, setEditor] = useState(null);

  const raiz = useRef(null);
  const hoja = useRef(null);
  const fantasmaRef = useRef(null);
  const planRef = useRef(null);
  const [puente] = useState(() => ({ taller, base, sugerida: '', anclasIniciales: recuperado?.anclas ?? [] }));

  const personas = useMemo(() => responsablesActivos(data), [data]);
  const porId = useCallback((id) => (data.responsables ?? []).find((r) => r.id === id) ?? null, [data.responsables]);
  const nombreAId = useMemo(() => new Map((taller.de(base ?? taller.proyectos[0]?.id)?.base.personas ?? []).map((p) => [p.n, p.id])), [taller, base]);
  const porNombre = useCallback((n) => porId(nombreAId.get(n)), [nombreAId, porId]);

  // ── Lo que el editor necesita saber de la pantalla ──────────────────────
  const sigue = (linea, id) => {
    const obra = taller.de(id);
    return obra ? obra.completar.sigue(obra.plan, linea) : '';
  };
  // Los puntos escritos por alguien encabezan lo que se decide de ellos; los que
  // nombran una actividad o algo que se espera se leen como cualquier frase.
  const temas = useMemo(() => (reunion?.puntosDe ? taller.proyectos.flatMap((p) => reunion.puntosDe(p.id)).filter((p) => ['tema', 'respuesta'].includes(p.que)).map((p) => p.texto) : []), [taller, reunion]);
  Object.assign(puente, {
    taller,
    base,
    temas,
    aparte: Boolean(reporte),
    iconoDePersona: (pid, nombre) => {
      const id = taller.de(pid)?.base.personas.find((p) => p.n === nombre)?.id;
      return id ? claveDeEstampa('persona', id) : 'fuera';
    },
    correrCapsula: (capsula, dicho, k) => alCorrerCapsula(capsula, dicho, k, taller),
    sigue: (hasta) => sigue(ultimaFrase(hasta.slice(hasta.lastIndexOf('\n') + 1).replace(/^- /, '')), puente.donde ?? base),
    callar: () => { puente.callado = puente.firma; puente.alLeer(puente.view); },
    guardar: () => guardar(),
    alCorrer: setMoviendo,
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
        && linea.trim() && !nota.texto.slice(cursor).trim() && !conMenuAbierto(linea)
        && !nota.contextos.some((c) => cursor > c.i && cursor <= c.i + c.l);
      const sugerida = ofrece ? sigue(ultimaFrase(linea), donde) : '';
      // Si se teclea lo mismo que estaba en gris, sigue a la vista.
      const continua = sugerida && puente.mostrada && puente.mostrada.endsWith(sugerida) && nota.texto.startsWith(puente.mostradaEn);
      const nueva = !continua && valeOfrecer(sugerida);
      window.clearTimeout(puente.esperaGris);
      puente.mostrarYa = null;
      const mostrar = (gris) => {
        puente.sugerida = gris;
        if (gris && !continua) { puente.mostrada = gris; puente.mostradaEn = nota.texto; }
        setLeido({ estado, cursor, donde, firma: puente.firma, sugerida: gris, pos: selection.from });
      };
      if (!sugerida) puente.mostrada = '';
      mostrar(continua ? sugerida : '');
      if (nueva) {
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
  // Al deshacer un guardado vuelve el texto y, con él, lo elegido a mano.
  useEffect(() => {
    if (!editor || !puente.anclasPorPoner || !texto) return;
    const anclas = puente.anclasPorPoner;
    puente.anclasPorPoner = null;
    conAnclas(editor.view, anclas);
  }, [editor, texto, puente]);

  const nota = leido?.estado.nota ?? null;
  // Mientras se teclea solo está a la vista lo que ya no va a cambiar.
  const aLaVista = leido?.estado.vista.nota ?? null;
  const hayTexto = Boolean(texto.trim());
  const pid = visto && visto.firma === leido?.firma && (existe(visto.id) || (reporte && !visto.id)) ? visto.id : hayTexto && leido ? leido.donde : base;
  // En el reporte, un título de proyecto sin nada debajo todavía no dice nada.
  const algoEscrito = hayTexto && (!reporte || !nota || conAlgoEscrito(nota));

  useEffect(() => {
    guardarBorrador(CLAVE_BORRADOR, { texto: algoEscrito ? texto : '', proyectoId: base, anclas: leido?.estado.anclas ?? [], ...(reporte ? { fecha: reporte.fecha } : {}) }, { campos: ['texto'] });
  }, [texto, algoEscrito, base, leido?.estado.anclas, reporte?.fecha]);

  // ── El plan con lo que dice la nota ─────────────────────────────────────
  const obra = pid ? taller.de(pid) : null;
  const proyecto = taller.proyectos.find((p) => p.id === pid)?.proyecto ?? null;
  // Lo que se enseña en el plan; al guardar cuenta la nota tal cual.
  const notaVista = useMemo(() => {
    // El plan sigue a la opción marcada de lo que se pregunta. "Todo se atrasa,
    // menos el informe": solo falta saber cuál se queda, y se ve con la primera.
    const mirada = (x) => x.op.o === 'duda' && (x.clave === marcada.clave ? x.opciones[marcada.n] : x.op.c.o === 'siguen' && x.op.c);
    if (!aLaVista?.lecturas.some(mirada)) return aLaVista;
    return { ...aLaVista, lecturas: aLaVista.lecturas.map((x) => (mirada(x) ? { ...x, op: { o: 'duda', t: mirada(x).t, id: x.op.id, c: mirada(x), ...(mirada(x).o === 'siguen' ? { mirando: true } : {}) } } : x)) };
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
    const actual = lecturaDe(editor).nota;
    const suyas = lecturasDe(actual, pid);
    const opcion = opcionesDeLoQueSigue({ taller, base: obra.base, lecturas: suyas, texto: actual.texto, cerca: enElCursor(suyas.filter((x) => x.op.o !== 'sobre')) }).find((o) => o.clave === clave);
    if (opcion) reemplazar(editor.view, opcion.poner, { cursor: 'final' });
    enfocar();
  };

  // Contestar: la opción elegida mueve el plan; sin opción, la frase se queda
  // como texto. Si no decía de qué actividad habla, su nombre se escribe.
  const contestar = (x, op) => {
    const { view } = editor;
    const { nota: actual, anclas } = lecturaDe(editor);
    const viva = actual.lecturas.find((y) => y.op.o === 'duda' && y.ini === x.ini && y.op.c.o === x.op.c.o) ?? x;
    const t = op && taller.de(viva.pid).base.t.find((y) => y.id === op.t);
    const cambio = t ? conSuNombre(actual.texto, viva, t) : op && conSuDia(actual.texto, viva, op);
    if (cambio) {
      const corre = cambio.t.length - cambio.l;
      const cursor = aTexto(CLAVE_LECTURA.getState(view.state).documento, view.state.selection.from);
      reemplazar(view, cambio, {
        cursor: cursor === cambio.i + cambio.l ? 'final' : null,
        anclas: [...anclas.map((a) => (a.i >= cambio.i + cambio.l ? { ...a, i: a.i + corre, ...(a.f == null ? {} : { f: a.f + corre }) } : a)), { ...anclaDe(viva, op), i: cambio.i + cambio.t.length - 1 }],
      });
    } else conAnclas(view, [...anclas, anclaDe(viva, op)]);
    setMarcada({ clave: null, n: 0 });
    enfocar();
  };
  const activa = preguntas[0] ?? null;
  const sugerida = leido?.sugerida ?? '';
  const elegidaAhora = activa && marcada.clave === activa.clave ? Math.min(marcada.n, activa.opciones.length - 1) : 0;
  // Tab confirma solo cuando la pregunta lo tiene marcado.
  const conTab = !sugerida && !tecleando;
  puente.confirmar = activa && conTab ? () => { contestar(activa, activa.opciones[elegidaAhora]); return true; } : null;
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
  const enfocar = () => { if (window.matchMedia?.('(pointer: fine)').matches) editor?.view.focus(); };
  const escribir = (frase) => {
    const { view } = editor;
    if (reporte) { escribirEnSuParte(view, { pid, titulo: encabezadoDe(proyecto), frase }); return; }
    const actual = lecturaDe(editor).nota;
    if (!actual.texto.trim()) { puente.base = pid; setBase(pid); }
    const ultimo = actual.texto.trim() ? actual.partes.at(-1)?.pid ?? base : pid;
    agregarAlFinal(view, frase, { encabezado: ultimo === pid ? null : `${obra.base.c}:` });
  };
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
    const x = actual.lecturas.findLast((y) => y.op.o === 'duda' && y.pid === pid && y.opciones.some((o) => o.t === id));
    if (x) conAnclas(editor.view, [...anclas, anclaDe(x, x.opciones.find((o) => o.t === id))]);
  };
  const marcar = (fila) => {
    const x = (fila.tipo === 'espera' ? plan.e : fila.tipo === 'pendiente' ? plan.p : plan.t).find((y) => y.id === fila.id);
    if (!x) return;
    escribir(fila.tipo === 'espera' ? obra.completar.llego(x) : fila.tipo === 'pendiente' ? obra.completar.listo(x) : fraseDeTerminada(taller, pid, x));
    seguro(x.id);
    enfocar();
  };

  // ── Menú de una cápsula y lo que falta ──────────────────────────────────
  // Espera a que el globo termine de salir; si mientras tanto se abrió otro,
  // ese se queda.
  const alCerrarMenu = useCallback((id) => {
    window.setTimeout(() => setMenu((m) => (m?.id === id ? null : m)), SALIDA_DEL_MENU);
  }, []);
  const abrir = (datos) => setMenu({ ...datos, id: Date.now(), color: colorPintado(taller.proyectos.find((p) => p.id === datos.pid)?.proyecto.color ?? 'var(--primary)') });
  const abrirMenuDe = (capsula, view) => {
    const actual = CLAVE_LECTURA.getState(view.state).nota;
    const suya = actual.lecturas.find((x) => x.op.o !== 'sobre' && capsula.i >= x.ini && capsula.i < x.fin) ?? null;
    const deQuien = taller.de(capsula.pid);
    const datos = { capsula, pid: capsula.pid, frase: capsula.k === 'per' ? null : suya, caja: cajaDe(view, capsula) };
    if (capsula.k === 'per') abrir({ ...datos, clase: 'persona', personas: deQuien.lector.quienes(deQuien.base) });
    else if (capsula.k === 'act') abrir({ ...datos, clase: 'actividad', actividades: deQuien.base.t.filter((t) => !t.madre || t.id === capsula.v) });
    else if (capsula.k === 'dur') abrir({ ...datos, clase: 'dias' });
    else if (capsula.k === 'ver') abrir({ ...datos, clase: 'tipo' });
    else if (capsula.k === 'fec') {
      // Una fecha suelta al lado de una actividad puede ser su cierre.
      const [desde, hasta] = fraseEn(actual.texto, capsula.i);
      const cerca = suya ? [] : [...new Set(actual.capsulas.filter((c) => c.k === 'act' && c.i >= desde && c.i < hasta).map((c) => c.v))];
      abrir({ ...datos, clase: 'fecha', actividades: cerca.map((id) => deQuien.base.t.find((t) => t.id === id)).filter(Boolean) });
    }
  };
  const completar = (id, que, boton) => {
    const x = faltantes.get(id)?.lectura;
    if (!x) return;
    abrir({
      pid, caja: boton.getBoundingClientRect(), completa: x, clase: que === 'quien' ? 'persona' : 'fecha',
      personas: obra.base.personas.map((p) => p.n), capsula: null,
    });
  };
  const verOtras = (x, boton) => {
    const deQuien = taller.de(x.pid);
    if (x.op.c.o === 'pend') { abrir({ pid: x.pid, caja: boton.getBoundingClientRect(), clase: 'fecha', capsula: null, deLaPregunta: x }); return; }
    abrir({ pid: x.pid, caja: boton.getBoundingClientRect(), clase: 'actividad', capsula: null, deLaPregunta: x, actividades: deQuien.base.t.filter((t) => !t.hecho && !t.conHora && !x.opciones.some((o) => o.t === t.id)).sort((a, b) => a.b - b.b) });
  };
  const elegirEnMenu = (que, valor) => {
    const { capsula, completa, frase, deLaPregunta } = menu;
    const { view } = editor;
    if (deLaPregunta) { contestar(deLaPregunta, { ...deLaPregunta.op.c, ...(que === 'fecha' ? { v: valor } : { t: valor.id }) }); return; }
    const { nota: actual, anclas } = lecturaDe(editor);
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
  const guardar = () => {
    if (!editor) return;
    if (!texto.trim()) { if (reunion) { setSaltados((s) => new Set(s).add(pid)); seguir(); } return; }
    const doc = editor.getJSON();
    const { documento, anclas } = lecturaDe(editor);
    const entera = leerNota(taller, documento.texto, { base, anclas, temas: puente.temas, fijas: fijasDe(documento), aparte: puente.aparte });
    if (reporte && loSuelto(entera)) { asentar(editor.view); setError('Falta elegir el proyecto.'); return; }
    // Lo que falta confirmar se pregunta una vez antes de guardar.
    const faltan = dudasDe(entera).map((x) => x.frase.trim());
    if (faltan.some((f) => !repasado?.includes(f))) { asentar(editor.view); setRepasado(faltan); enfocar(); return; }
    const r = pedidosDeNota({ data, taller, doc, documento, nota: entera, hoy, reunion, reporte: Boolean(reporte) });
    if (r.error || !aplicarLote(data, r.pedidos, CTX).ok) {
      setError(r.error ?? 'No se pudo guardar: los datos cambiaron. Vuelve a intentarlo.');
      return;
    }
    const antes = { texto, base, anclas };
    if (!quieto() && hoja.current) {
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
      mensaje: `${reporte ? 'Reporte guardado' : 'Nota guardada'}${r.notas.length === 1 ? '' : ` en ${r.notas.length} proyectos`}${extrasEnTexto(r.notas).map((x) => `; ${x}`).join('')}`,
      alDeshacer: () => { puente.anclasPorPoner = antes.anclas; setBase(antes.base); setTexto(antes.texto); setFuera([]); },
    });
    borrarBorrador(CLAVE_BORRADOR);
    if (!r.notas.some((n) => n.proyectoId === pid)) setBase(r.notas[0].proyectoId); else setBase(pid);
    setTexto('');
    setRecuperado(null);
    setElegida(null);
    setError(null);
    setRepasado(null);
    setFuera(r.fuera);
    if (reporte) { setVisto(null); if (!r.fuera.length) reporte.alGuardar?.(); return; }
    enfocar();
    if (!reunion) return;
    reunion.alGuardar(r.notas.map((n) => n.proyectoId));
    // Con un cambio que no entró, se queda para leer por qué.
    if (!r.fuera.length) window.setTimeout(() => seguirRef.current(), ANTES_DE_SEGUIR);
  };
  const seguirRef = useRef(seguir);
  useLayoutEffect(() => { seguirRef.current = seguir; });

  // ── La nota: lo que sigue en gris, junto al cursor ──────────────────────
  const [lugar, setLugar] = useState(null);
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
  }, [sugerida, leido, editor]);
  useLayoutEffect(() => {
    const el = hoja.current;
    if (!el) return;
    const f = fantasmaRef.current;
    // Más alto que lo escrito solo si lo gris baja a otro renglón.
    el.style.minHeight = '';
    if (lugar && f && f.offsetTop + f.offsetHeight > el.offsetHeight) el.style.minHeight = `${f.offsetTop + f.offsetHeight}px`;
  }, [lugar]);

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
      if (!destino || !capsula || lecturaDe(editor).nota !== nota) return [];
      const c = cajaDe(editor.view, capsula);
      const y0 = (c.top + c.bottom) / 2;
      const y1 = medio(destino);
      if (!seVe(y0) || !seVe(y1)) return [];
      return [{ clave: `${x.clave}${x.op.o}${x.op.t ?? ''}`, grupo: x.clave, x0: tarjeta.right, y0, x1, y1, tono: tonoDe(x.op.o), tenue: Boolean(actual && actual !== x), punteado: x.op.o === 'duda' }];
    });
  };

  const mirar = (id) => {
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
    if (hayTexto) setVisto({ id, firma: leido?.firma });
    else setBase(id);
  };

  if (!taller.proyectos.length) {
    return (
      <>
        <ViewToolbar as="section" className="page-frame-toolbar bitacora-filtros" label="Vista de la bitácora" modes={modos} />
        <div className="page-frame-body es-workbench"><EmptyState title="Todavía no hay proyectos" description="Crea uno en Proyectos para escribir su primera nota" /></div>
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
  const semana = delDia ? { titulo: reporte.titulo, ...delDia } : reunion?.semanaDe?.(pid) ?? null;
  const conNota = (reunion ?? reporte)?.conNota;
  // Con puntos por conversar, las frases de ejemplo repetirían lo mismo.
  const parteVacia = reporte ? !nota || !conAlgoEscrito(nota, pid) : !hayTexto;
  const rapidas = !parteVacia || !obra || puntos.length ? [] : obra.completar.rapidas(obra.plan);
  const suelto = reporte && nota && hayTexto && !tecleando ? loSuelto(nota) : null;
  // Ya se dijo algo de un punto si está escrito o si la nota cambia su actividad.
  const dichas = activas.flatMap((x) => [x.op.t, x.op.id]).filter(Boolean);
  const tratado = (p) => Boolean(nota && (nota.texto.includes(p.texto) || dichas.some((id) => p.id.split(':').at(-1) === String(id).split(':').at(-1))));
  // Lo que se espera ya está en "Por conversar": en el plan sale al hablar de eso.
  const ultima = (id) => String(id).split(':').at(-1);
  const yaDicho = new Set(puntos.filter((p) => p.que === 'espera' && !tratado(p)).map((p) => ultima(p.id)));
  const filasVistas = filas.filter((f) => f.tipo !== 'espera' || f.nueva || f.id === elegida || !yaDicho.has(ultima(f.id)));
  const cifrasVistas = cifras && { ...cifras, enEspera: cifras.enEspera - (filas.length - filasVistas.length) };
  const tratar = (p) => { if (!tratado(p)) escribir(`${p.texto}${/[.!?:]$/.test(p.texto) ? ' ' : ': '}`); editor?.view.focus(); };
  const leidas = activas.filter(juntoAlFoco).flatMap((x) => rotulosDeLectura(x.op, plan, obra.base).map((r) => ({ ...r, clave: `${x.clave}${r.aparte ?? ''}` })));
  const otroSinTexto = !reporte && hayTexto && nota && pid !== leido.donde && !nota.partes.some((p) => p.pid === pid);
  return (
    <>
      <ViewToolbar
        as="section"
        className="page-frame-toolbar bitacora-filtros"
        label={reunion ? 'Proyectos de la reunión' : reporte ? 'Proyectos del reporte' : 'Vista y proyecto'}
        modes={modos}
        filters={(
          <div className="np-proyectos" role="group" aria-label="Proyecto" style={{ '--np-cuentas-libres': Math.max(0, 2 - taller.proyectos.filter(({ id }) => cuantas(id) > 0).length) }}>
            {reporte && <button type="button" className="np-proyecto" aria-pressed={!pid} style={{ '--p-color': 'var(--primary)' }} onClick={() => mirar(null)}><span>Todos</span></button>}
            {proyectos.map(({ id, proyecto: p }) => (
              <button key={id} type="button" className="np-proyecto" aria-pressed={id === pid} title={p.nombre} data-listo={conNota?.has(id) || undefined} onClick={() => mirar(id)}
                style={{ '--p-color': colorPintado(p.color ?? 'var(--primary)') }}>
                <IconoProyecto proyecto={p} size="compacto" />
                <span>{p.codigo || p.nombre}</span>
                {cuantas(id) > 0 ? <b key={cuantas(id)} className="tnum">{cuantas(id)}</b>
                  : conNota?.has(id) && <IconActual className="np-proyecto-listo" role="img" aria-label="Con nota" />}
              </button>
            ))}
          </div>
        )}
      />
      <div className="page-frame-body es-workbench np-cuerpo">
        <div ref={raiz} className={`np-escribir ${reporte ? 'es-reporte' : ''}`.trim()} style={{ '--p-color': colorPintado(proyecto?.color ?? 'var(--primary)') }}>
          <EstampasDeCapsulas destino={raiz} personas={data.responsables ?? []} proyectos={taller.proyectos.map((p) => p.proyecto)} />
          <div className="np-izquierda">
            <section className="np-hoja" aria-label={reunion ? 'Acuerdos' : reporte ? 'Reporte del día' : 'Escribir nota'}>
              {reunion && <header className="np-hoja-titulo"><h2>Acuerdos</h2></header>}
              <AvisoBorrador borrador={recuperado} onDescartar={() => { borrarBorrador(CLAVE_BORRADOR); setTexto(''); setRecuperado(null); }} />
              <div ref={hoja} className="np-lienzo" onMouseDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); editor?.commands.focus('end'); } }}>
                <EditorRico
                  value={texto}
                  onChange={(valor) => { setTexto(valor); setElegida(null); setError(null); setFuera([]); if (!valor.trim()) setRecuperado(null); }}
                  limite={reporte ? LIMITE_REPORTE : LIMITE_TEXTO}
                  sinBarra
                  autoFocus={window.matchMedia?.('(pointer: fine)').matches}
                  alListo={setEditor}
                  etiqueta={reporte ? 'Reporte del día' : 'Nota'}
                  placeholder={reunion ? 'Qué se acuerda…' : reporte ? 'Qué pasó…' : 'Escribir…'}
                  alPegar={reporte ? (pegado) => conEncabezados(pegado, taller.proyectos.map((p) => p.proyecto)) : null}
                  personas={personas}
                  entregables={proyecto?.entregables ?? []}
                  actividades={pid ? actividadesDeProyecto(data, pid) : []}
                  extensiones={extensiones}
                />
                {lugar && (
                  <div ref={fantasmaRef} className="np-lo-que-sigue" aria-hidden="true" style={{ top: lugar.top, textIndent: lugar.sangria }}
                    onPointerDown={(e) => { e.preventDefault(); editor.view.focus(); aceptarLoQueSigue(editor.view, puente); }}>
                    <span key={sugerida}>{sugerida}</span><kbd>Tab</kbd>
                  </div>
                )}
              </div>
              <div className="np-leido"><ListaDeCambios rotulos={leidas} porNombre={porNombre} /></div>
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
                <DeQueProyecto suelto={suelto} conFrase={nota.partes.some((p) => p.pid)} proyectos={proyectos.map((p) => p.proyecto)}
                  alElegir={(p) => { decirDeCual(editor.view, { ...suelto, titulo: encabezadoDe(p) }); setError(null); enfocar(); }} />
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
                <button type="button" className="btn-cta" disabled={!algoEscrito && !reunion} aria-keyshortcuts="Meta+Enter Control+Enter" onClick={guardar}>
                  {repasando ? 'Guardar sin confirmar' : !reunion ? 'Guardar' : hayTexto ? (siguiente ? 'Guardar y seguir' : 'Guardar y terminar') : siguiente ? 'Siguiente' : 'Terminar'}
                </button>
              </footer>
            </section>
            {puntos.length > 0 && <PuntosDeReunion key={`p${pid}`} puntos={puntos} porId={porId} tratado={tratado} alTocar={tratar} />}
            {filaElegida
              ? <DetrasDeLaFecha key={filaElegida.id} data={data} fila={filaElegida} hoy={hoy} porId={porId} alCerrar={() => setElegida(null)} />
              : reporte && !pid ? <ReporteGuardado notas={reporte.guardadas} proyectos={data.proyectos} />
              : (!reporte || notas.length > 0) && <NotasDelProyecto key={pid} notas={notas} hoy={hoy} porId={porId} reunionId={reunion?.id ?? null} soloUna={decisionElegida?.notaId ?? null} alCerrar={() => setElegida(null)} />}
          </div>
          <div ref={planRef} className="np-derecha">
            {reporte && !pid && <ProyectosDelDia titulo={reporte.titulo} filas={reporte.filas} porId={porId} alAbrir={mirar} />}
            {semana && <PasoYViene key={`s${pid}`} semana={semana} porId={porId} />}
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
          <Hilos medir={medirHilos} />
        </div>
        {menu && <MenuCapsula key={menu.id} menu={menu} alElegir={elegirEnMenu} alCerrar={alCerrarMenu} hoy={hoy} esHabil={taller.esHabil} porNombre={porNombre} />}
      </div>
    </>
  );
}
