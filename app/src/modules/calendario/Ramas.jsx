// Fechas › Ramas (dueño, 18 dic): el plan de un proyecto como un árbol que
// crece hacia arriba. El eje vertical es el tiempo (abajo el inicio, arriba
// el final); las fases son el tronco, las macros ramas que se abren como
// brazos y las micros hojas de su rama. Se desliza en vertical.
// Seleccionar muestra el detalle; editar sigue en el Cronograma.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../../lib/store.jsx';
import { fmtCorto, fmtLargo, hoyISO } from '../../lib/domain.js';
import { arbolDelProyecto, pxDiaParaMicros, proyectosConArbol, pxDiaParaAlto } from '../../lib/ramas.js';
import { periodosEnRango } from '../../lib/periodos.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { antetituloDe } from '../../app/destinos.js';
import { useIrA } from '../../app/ir-a.jsx';
import { Avatar, EmptyState, PageHeader, ViewSwitch } from '../../components/ui.jsx';
import { IconCerrar, IconProyecto } from '../../lib/icons.js';
import { tipoDeMicro } from '../../lib/tipo-micro.js';
import IconoPaso from '../proyectos/IconoPaso.jsx';
import Bosque from './Bosque.jsx';
import '../../components/periodos.css';
import './ramas.css';

// Una escala cómoda para leer; el árbol se desliza en vertical (dueño, 18 dic:
// «no tiene que ajustarse al alto de la pantalla»).
const ESCALAS = [
  { id: 'normal', label: 'Normal', pxDia: 22 },
  { id: 'amplia', label: 'Amplio', pxDia: 32 },
];
// Árbol: un proyecto a fondo. Bosque: todos los proyectos sobre la misma regla.
const DENSIDADES = [
  { id: 'nombres', label: 'Con nombres' },
  { id: 'compacto', label: 'Sin nombres' },
];
const VISTAS = [
  { id: 'arbol', label: 'Árbol' },
  { id: 'bosque', label: 'Bosque' },
];
const NOMBRES = [
  { id: 'macros', label: 'Macros' },
  { id: 'todo', label: 'Macros y micros' },
];
const ESTADO_LABEL = { pendiente: 'Pendiente', en_curso: 'En curso', hecha: 'Hecha', no_aplica: 'Ya no aplica' };
const rango = (a, b) => (a === b ? fmtCorto(a) : `${fmtCorto(a)} al ${fmtCorto(b)}`);

// En la regla: «ENE 27» (o «ENE» en el teléfono).
const mesCorto = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE', { month: 'short' }).replace('.', '').toUpperCase();
const mesLargo = (iso) => `${mesCorto(iso)} ${iso.slice(2, 4)}`;
// «Dic 2026» (arriba de la regla, fijo).
const mesConAnio = (mes) => {
  const texto = new Date(`${mes}-15T12:00:00`).toLocaleDateString('es-PE', { month: 'short', year: 'numeric' }).replace('.', '').replace(' de ', ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

// «Lunes 4 de enero»: el día elegido en la regla, dicho completo.
const diaLargo = (fecha) => {
  const texto = new Date(`${fecha}T12:00:00`).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

// Regla de fechas a la izquierda: cada día con su marca; el lunes dice «lun 22»;
// con la escala amplia, todos los días llevan su número. Sábado y domingo, tono
// tenue. Lo elegido pinta sus días en la regla.
function Regla({ arbol, elegido, onDia }) {
  const { regla, pxDia, dias } = arbol;
  const todos = pxDia >= 12;
  return (
    <g className="ramas-regla" aria-hidden="true">
      <rect className="ramas-regla-fondo" x="0" y={arbol.y(arbol.hasta)} width={regla} height={arbol.y(arbol.desde) - arbol.y(arbol.hasta) + pxDia} />
      {dias.filter((d) => d.finde).map((d) => <rect key={`f${d.fecha}`} className="ramas-regla-finde" x="0" y={d.y} width={regla} height={pxDia} />)}
      {elegido?.inicio && (
        <g className="ramas-regla-elegido">
          <rect x="0" width={regla} y={arbol.y(elegido.fin ?? elegido.inicio)} height={arbol.y(elegido.inicio) - arbol.y(elegido.fin ?? elegido.inicio) + pxDia} />
          {/* Las mismas dos líneas de la franja: el día se lee como una sola banda. */}
          <line x1="0" x2={regla} y1={arbol.y(elegido.fin ?? elegido.inicio) + 0.75} y2={arbol.y(elegido.fin ?? elegido.inicio) + 0.75} />
          <line x1="0" x2={regla} y1={arbol.y(elegido.inicio) + pxDia - 0.75} y2={arbol.y(elegido.inicio) + pxDia - 0.75} />
        </g>
      )}
      {/* Cada día de la regla se toca: resalta ese día de borde a borde y
          lista lo que pasa en él (dueño, 20 dic: «que yo pueda apretar el día»). */}
      {onDia && dias.map((d) => (
        <rect key={`z${d.fecha}`} className="ramas-regla-zona" x="0" y={d.y} width={regla} height={pxDia}
          onClick={(event) => { event.stopPropagation(); onDia(d.fecha); }} />
      ))}
      {dias.map((d) => (
        <line key={`t${d.fecha}`} className={`ramas-regla-marca ${d.lunes ? 'es-lunes' : ''}`.trim()}
          x1={regla - (d.lunes ? 10 : 5)} x2={regla} y1={d.y + pxDia} y2={d.y + pxDia} />
      ))}
      {dias.filter((d) => (todos || d.lunes) && !(arbol.angosto && d.numero === 1) && !(arbol.hoy && Math.abs(d.y + pxDia / 2 - arbol.hoy.y) < 13) && !(arbol.final && Math.abs(d.y + pxDia / 2 - arbol.final.y) < 13)).map((d) => (
        <text key={`n${d.fecha}`} className={`ramas-regla-dia ${d.lunes ? 'es-lunes' : ''} ${d.finde ? 'es-finde' : ''}`.trim()}
          x={regla - 13} y={d.y + pxDia / 2 + 3.5} textAnchor="end">
          {d.lunes && !arbol.angosto ? `${d.corto} ${d.numero}` : d.numero}
        </text>
      ))}
      <line className="ramas-regla-borde" x1={regla} x2={regla} y1={arbol.y(arbol.hasta)} y2={arbol.y(arbol.desde) + pxDia} />
    </g>
  );
}

// El hombro de una rama: del tronco al codo, de 7 px al grueso de la rama.
function hombro(r, g = 3.5) {
  const [ini, codo] = r.control;
  const fin = codo.x - r.lado * Math.min(28, Math.abs(codo.x - ini.x) * 0.5);
  return `M ${ini.x} ${ini.y - g} L ${fin} ${ini.y - 1.3} L ${fin} ${ini.y + 1.3} L ${ini.x} ${ini.y + g} Z`;
}

// Una hoja: almendra que sale de la rama hacia afuera y hacia arriba.
function caminoHoja(x, y, lado, t = 1) {
  const l = 16 * lado * t;
  return `M ${x} ${y} C ${x + l * 0.2} ${y - 9 * t}, ${x + l * 0.75} ${y - 11 * t}, ${x + l} ${y - 8 * t} C ${x + l * 0.8} ${y - t}, ${x + l * 0.35} ${y + 3 * t}, ${x} ${y} Z`;
}

// Primer nombre (y «+N» si son más), como en el calendario.
const primerNombre = (texto) => String(texto ?? '').trim().split(/\s+/)[0];

// Quién: avatares de las personas (dueño, 18 dic: «reutilización de avatares»).
function Personas({ ids, nombres, personas, conNombre = true }) {
  const lista = (ids ?? []).map((id) => personas.get(id)).filter(Boolean);
  if (!lista.length) return null;
  return (
    <span className="ramas-personas" title={(nombres ?? lista.map((r) => r.nombre)).join(', ')}>
      <span className="ramas-personas-avatares">{lista.slice(0, 3).map((r) => <Avatar key={r.id} resp={r} title={r.nombre} />)}</span>
      {conNombre && <span className="ramas-personas-nombre">{primerNombre(lista[0].nombre)}{lista.length > 1 && ` +${lista.length - 1}`}</span>}
    </span>
  );
}

const estadoDe = (pieza) => (pieza.kind === 'entregable' ? 'es-entrega'
  : pieza.estado === 'hecha' ? 'es-hecha' : pieza.atrasada ? 'es-atrasada' : pieza.estado === 'en_curso' ? 'es-en-curso' : 'es-pendiente');
const ESTADO_CORTO = { 'es-hecha': 'Hecha', 'es-atrasada': 'Atrasada', 'es-en-curso': 'En curso' };

// «8 al 13 ene» si es el mismo mes; «30 dic al 6 ene» si no.
const rangoCorto = (a, b) => {
  if (!b || a === b) return fmtCorto(a);
  return a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8, 10))} al ${fmtCorto(b)}` : `${fmtCorto(a)} al ${fmtCorto(b)}`;
};
// Ancho aproximado de un texto de 11,5 px (para decidir si el nombre cabe).
const anchoTexto = (texto, px = 6.2) => String(texto ?? '').length * px;

// Cada macro es una tarjeta suave junto a la punta de su rama, con sus micros
// adentro (dueño, 18 dic: «para poder distinguir cada cosa es necesario
// contenedores, algo de color diferenciado»). Quién la hace va con su avatar
// del chat; cada micro dice con un ícono qué paso es (borrador, revisión…).
// El alto lo calcula lib/ramas.js (altoTarjeta) con estas mismas medidas.
function Tarjeta({ rama, personas, elegido, onElegir }) {
  const e = rama.etiqueta;
  const estado = estadoDe(rama);
  const fecha = rangoCorto(rama.inicio, rama.fin);
  const nombreQuien = primerNombre(personas.get(rama.quienesIds?.[0])?.nombre);
  // Sin superponer: el nombre va solo si cabe con la fecha y el estado (antes
  // «Gonzalo» quedaba encima de «30 nov al 18 dic»).
  const sinNombre = 24 + 18 + 6 + anchoTexto(fecha) + (ESTADO_CORTO[estado] ? 52 : 0);
  const conNombre = sinNombre + 6 + anchoTexto(nombreQuien, 6.6) + (rama.quienesIds?.length > 1 ? 18 : 0) <= e.ancho;
  return (
    <div className={`ramas-tarjeta ${estado} ${e.bandera && rama.lado < 0 ? 'es-izquierda' : ''} ${e.aMedida ? 'es-a-medida' : ''} ${elegido?.id === rama.id ? 'is-elegida' : ''}`.trim()}
      data-alto={Math.round(e.alto)} style={{ left: e.x, top: e.y - 12, width: e.ancho, ...(e.aMedida ? { height: e.alto } : null) }}>
      {/* A la medida: la banda marca sus días contra la regla; cada micro tiene
          su punto en el día que le toca y, si su fila subió, una guía la une. */}
      {e.aMedida && (
        <svg className="ramas-tarjeta-dias" width={e.ancho} height={e.alto} aria-hidden="true">
          <rect className="ramas-tarjeta-banda" x={rama.lado > 0 ? -0.5 : e.ancho - 2.5} y={e.banda.arriba} width="3" height={Math.max(3, e.banda.abajo - e.banda.arriba)} rx="1.5" />
          {e.micros.filter((h) => h.fila).map((h) => {
            const xb = rama.lado > 0 ? 10 : e.ancho - 10;
            const xf = rama.lado > 0 ? 16 : e.ancho - 16;
            const yf = h.fila.top + h.fila.alto / 2;
            // La guía solo cuando el día queda fuera de su fila (antes, un
            // ganchito aparecía por pocos píxeles y parecía un error).
            const fuera = h.fila.dia < h.fila.top + 6 || h.fila.dia > h.fila.top + h.fila.alto - 6;
            const entrega = h.kind === 'entregable' || h.entrega;
            return (
              <g key={`d:${h.kind}:${h.id}`}>
                {fuera && <path className="ramas-tarjeta-guia" d={`M ${xb} ${h.fila.dia} L ${xf} ${h.fila.dia} L ${xf} ${yf}`} />}
                {(() => {
                  // Los días de cada paso, en una columna propia entre la banda de
                  // la macro y la fila: desde cuándo puede empezar (o su primer día)
                  // hasta su fecha, con topes en los extremos como un boxplot.
                  const xs = rama.lado > 0 ? 10 : e.ancho - 10;
                  const cierre = h.fila.hasta + (h.fila.paso ?? 0) / 2;
                  const abajo = h.fila.ventana ?? (h.fila.varios ? h.fila.desde : null);
                  const variante = (typeof window !== 'undefined' && window.__VARIANTE_PASO__) || 'boxplot';
                  const clase = `ramas-paso es-${variante} ${entrega ? 'es-entrega' : ''}`.trim();
                  if (abajo == null) return <circle className={`ramas-tarjeta-dia ${entrega ? 'es-entrega' : ''}`.trim()} cx={xs} cy={cierre} r={entrega ? 3.5 : 3} />;
                  const arriba = h.fila.hasta + 1.5;
                  const piso = abajo - 1.5;
                  if (variante === 'barra') {
                    return (
                      <g className={clase}>
                        <rect className="ramas-paso-cuerpo" x={xs - 3} y={arriba} width="6" height={Math.max(4, piso - arriba)} rx="3" />
                        <circle className={`ramas-tarjeta-dia ${entrega ? 'es-entrega' : ''}`.trim()} cx={xs} cy={cierre} r={entrega ? 3.5 : 3} />
                      </g>
                    );
                  }
                  if (variante === 'caja') {
                    // Caja: el plazo como una caja; el día de la fecha, con su raya.
                    return (
                      <g className={clase}>
                        <rect className="ramas-paso-caja" x={xs - 4} y={arriba} width="8" height={Math.max(4, piso - arriba)} rx="1.5" />
                        <line className="ramas-paso-mediana" x1={xs - 4} x2={xs + 4} y1={cierre} y2={cierre} />
                      </g>
                    );
                  }
                  return (
                    <g className={clase}>
                      <line className="ramas-paso-eje" x1={xs} x2={xs} y1={arriba} y2={piso} />
                      <line className="ramas-paso-tope" x1={xs - 4} x2={xs + 4} y1={piso} y2={piso} />
                      <line className="ramas-paso-tope" x1={xs - 4} x2={xs + 4} y1={arriba} y2={arriba} />
                      <circle className={`ramas-tarjeta-dia ${entrega ? 'es-entrega' : ''}`.trim()} cx={xs} cy={cierre} r={entrega ? 3.5 : 3} />
                    </g>
                  );
                })()}
              </g>
            );
          })}
        </svg>
      )}
      <button type="button" className="ramas-tarjeta-cabeza" onClick={onElegir(rama)} aria-pressed={elegido?.id === rama.id}>
        <span className="ramas-tarjeta-titulo">{rama.nombre}</span>
        <span className="ramas-tarjeta-meta">
          <Personas ids={rama.quienesIds} nombres={rama.quienes} personas={personas} conNombre={conNombre} />
          <time dateTime={rama.inicio}>{fecha}</time>
          {ESTADO_CORTO[estado] && <span className="ramas-tarjeta-estado">{ESTADO_CORTO[estado]}</span>}
        </span>
      </button>
      {e.micros.length > 0 && (
        <ol className="ramas-tarjeta-micros">
          {e.micros.map((h) => {
            const estadoMicro = estadoDe(h);
            const entrega = h.kind === 'entregable' || h.entrega;
            const paso = h.kind === 'micro' ? tipoDeMicro(h.titulo) : null;
            const quien = personas.get(h.quienesIds?.[0]);
            const fechaMicro = rangoCorto(h.inicio, h.fin);
            const nombreCabe = quien && e.ancho >= 200
              && 40 + 22 + anchoTexto(primerNombre(quien.nombre), 6) + (entrega && paso ? 15 : 0) + anchoTexto(fechaMicro, 6) + (ESTADO_CORTO[estadoMicro] ? 56 : 0) <= e.ancho;
            return (
              <li key={`${h.kind}:${h.id}`} style={h.fila ? { top: h.fila.top } : undefined}>
                <button type="button" className={`ramas-micro ${estadoMicro} ${entrega ? 'con-entrega' : ''} ${elegido?.id === h.id ? 'is-elegida' : ''}`.trim()}
                  onClick={onElegir(h, rama)} aria-pressed={elegido?.id === h.id}>
                  <span className="ramas-micro-marca">
                    {paso ? <IconoPaso tipo={paso} className="ramas-micro-paso" />
                      : entrega ? <i className="ramas-micro-rombo" aria-hidden="true" />
                        : <i className="ramas-micro-punto" aria-hidden="true" />}
                  </span>
                  <span className="ramas-micro-nombre">{h.titulo}</span>
                  <span className="ramas-micro-detalle">
                    {quien && (
                      <span className="ramas-micro-quien" title={(h.quienes ?? [quien.nombre]).join(', ')}>
                        <Avatar resp={quien} title={quien.nombre} />
                        {nombreCabe && <span>{primerNombre(quien.nombre)}{h.quienesIds.length > 1 && ` +${h.quienesIds.length - 1}`}</span>}
                      </span>
                    )}
                    {entrega && paso && <i className="ramas-micro-rombo" aria-label="Entrega" />}
                    <time dateTime={h.inicio}>{fechaMicro}</time>
                    {ESTADO_CORTO[estadoMicro] && <span className="ramas-micro-estado">{ESTADO_CORTO[estadoMicro]}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export default function Ramas() {
  const { data } = useStore();
  const irA = useIrA();
  const hoy = hoyISO();
  const [sp, setSp] = useSearchParams();
  const proyectos = useMemo(() => proyectosConArbol(data, hoy), [data, hoy]);
  const pedido = sp.get('proyecto');
  const proyectoId = proyectos.some((p) => p.id === pedido) ? pedido : proyectos[0]?.id ?? null;
  const [escala] = useState('normal');
  const [vista, setVista] = useState('arbol');
  // En el teléfono el Bosque abre sin nombres: así caben todos los proyectos.
  const [densidad, setDensidad] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 768 ? 'compacto' : 'nombres'));
  const [nombres, setNombres] = useState('todo');
  const nombresMicros = nombres === 'todo';
  const [anchoVisible, setAnchoVisible] = useState(0);
  const visible = Math.round(anchoVisible / 20) * 20;
  const [altoVisible, setAltoVisible] = useState(0);
  // Un proyecto corto se estira hasta llenar el alto (sin espacio en blanco);
  // uno largo usa la escala elegida y se desliza.
  const llenar = useMemo(() => (proyectoId && altoVisible ? pxDiaParaAlto(data, proyectoId, Math.round(altoVisible / 20) * 20, { hoy, visible, nombresMicros }, { min: 1, max: 60 }) : 0),
    [data, proyectoId, altoVisible, hoy, visible, nombresMicros]);
  const pxDia = Math.max(ESCALAS.find((e) => e.id === escala)?.pxDia ?? 22, llenar);
  // Con las micros a la vista, el día se abre lo justo para que cada micro quede en su día.
  const pxMicros = useMemo(() => (proyectoId && nombresMicros ? pxDiaParaMicros(data, proyectoId) : 0), [data, proyectoId, nombresMicros]);
  const pxDiaArbol = Math.max(pxDia, pxMicros);
  const amplio = useMemo(() => (proyectoId ? arbolDelProyecto(data, proyectoId, { pxDia: pxDiaArbol, hoy, visible, nombresMicros }) : null), [data, proyectoId, pxDiaArbol, hoy, visible, nombresMicros]);
  // Si el árbol completo no cabe ni achicado al 88 %, se prueba más junto
  // (iPad acostado, Mac de 13"); si tampoco, se recoge (teléfono, iPad en vertical).
  const noCabe = (a) => Boolean(a && !a.vacio && anchoVisible && anchoVisible < a.ancho * 0.88);
  const medio = useMemo(() => (noCabe(amplio) ? arbolDelProyecto(data, proyectoId, { pxDia: pxDiaArbol, hoy, medio: true, visible, nombresMicros }) : null), [amplio, anchoVisible, data, proyectoId, pxDiaArbol, hoy, nombresMicros]); // eslint-disable-line react-hooks/exhaustive-deps
  // Antes de recoger se prueba la bandera compacta (iPad en vertical).
  const compacto = useMemo(() => (noCabe(medio) ? arbolDelProyecto(data, proyectoId, { pxDia: pxDiaArbol, hoy, compacto: true, visible, nombresMicros }) : null), [medio, anchoVisible, data, proyectoId, pxDiaArbol, hoy, nombresMicros]); // eslint-disable-line react-hooks/exhaustive-deps
  // Se recoge solo en pantallas angostas (teléfono, iPad en vertical); en una
  // grande que no alcanza, el árbol se desliza de lado con la regla fija.
  const angosto = noCabe(medio) && noCabe(compacto) && anchoVisible < 900;
  const recogido = useMemo(() => {
    if (!angosto) return null;
    const opciones = { pxDia, hoy, angosto: Math.round(anchoVisible / 20) * 20, nombresMicros };
    const primero = arbolDelProyecto(data, proyectoId, opciones);
    // Si los nombres con sus micros no caben junto a sus puntas, los días se alargan.
    return primero && primero.pxSugerido > pxDia ? arbolDelProyecto(data, proyectoId, { ...opciones, pxDia: Math.min(60, primero.pxSugerido) }) : primero;
  }, [angosto, anchoVisible, data, proyectoId, pxDia, hoy, nombresMicros]);
  // Si la bandera compacta cabe entera, gana a deslizar de lado (una tarjeta cortada
  // por el borde no se lee): vale también en pantallas grandes.
  const arbol = recogido ?? (compacto && !noCabe(compacto) ? compacto : null) ?? medio ?? amplio;
  const [elegido, setElegido] = useState(null);
  useEffect(() => { setElegido(null); }, [proyectoId]);
  const lienzoRef = useRef(null);
  // Un árbol más ancho que la ventana se achica hasta un 88 % para verse
  // entero; más allá, se recoge (ver arriba).
  useLayoutEffect(() => {
    const lienzo = lienzoRef.current;
    if (!lienzo) return undefined;
    const medir = () => { setAnchoVisible(lienzo.clientWidth); setAltoVisible(lienzo.clientHeight); };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(lienzo);
    return () => observador.disconnect();
  }, [amplio?.vacio]);
  // Si el árbol sigue a un lado, ese borde se desvanece: una tarjeta cortada
  // en seco parecía un error; así se lee «hay más, desliza».
  const [bordes, setBordes] = useState({ izq: false, der: false, mes: null });
  const medirBordes = () => {
    const l = lienzoRef.current;
    if (!l) return;
    const izq = l.scrollLeft > 4;
    const der = l.scrollLeft + l.clientWidth < l.scrollWidth - 4;
    // El mes del día que asoma arriba queda fijo sobre la regla: al deslizar
    // siempre se sabe en qué mes se está (antes solo se leía en el cambio de mes).
    let mes = null;
    if (arbol && !arbol.vacio && k > 0) {
      const yArriba = l.scrollTop / k - arbol.desplazamiento + 6;
      const dia = arbol.dias.reduce((mejor, d) => (Math.abs(d.y + arbol.pxDia / 2 - yArriba) < Math.abs((mejor?.y ?? Infinity) + arbol.pxDia / 2 - yArriba) ? d : mejor), null);
      mes = dia ? dia.fecha.slice(0, 7) : null;
    }
    setBordes((b) => (b.izq === izq && b.der === der && b.mes === mes ? b : { izq, der, mes }));
  };
  useEffect(medirBordes);
  const k = arbol && !arbol.vacio && anchoVisible ? Math.max(0.88, Math.min(1, anchoVisible / arbol.ancho)) : 1;

  // Al entrar o cambiar de proyecto, la vista se abre en hoy.
  useLayoutEffect(() => {
    const lienzo = lienzoRef.current;
    if (!lienzo || !arbol || arbol.vacio) return;
    const objetivo = arbol.hoy ? (arbol.hoy.y + arbol.desplazamiento) * k - lienzo.clientHeight * 0.85 : lienzo.scrollHeight;
    lienzo.scrollTop = Math.max(0, objetivo);
    lienzo.scrollLeft = Math.max(0, arbol.troncoX * k - lienzo.clientWidth / 2);
  }, [proyectoId, arbol?.vacio, pxDia, k > 0.999]); // eslint-disable-line react-hooks/exhaustive-deps

  const elegirProyecto = (id) => setSp((actual) => {
    const siguiente = new URLSearchParams(actual);
    siguiente.set('proyecto', id);
    return siguiente;
  }, { replace: true });
  const personas = useMemo(() => new Map((data.responsables ?? []).map((r) => [r.id, r])), [data.responsables]);
  const color = colorPintado(arbol?.proyecto?.color ?? '#134E4A');
  const periodos = arbol && !arbol.vacio ? periodosEnRango(data, arbol.desde, arbol.hasta) : [];
  const abrirEnCronograma = (pieza) => irA(`/proyectos/${encodeURIComponent(proyectoId)}/cronograma${pieza && ['macro', 'micro'].includes(pieza.kind) ? `?actividad=${pieza.kind}:${encodeURIComponent(pieza.id)}` : ''}`);

  // Tocar un día de la regla: ese día queda elegido y el detalle lista lo que pasa en él.
  const elegirDia = (fecha) => {
    const cae = (x) => x.inicio && x.inicio <= fecha && (x.fin ?? x.inicio) >= fecha;
    const piezas = [];
    for (const r of arbol?.ramas ?? []) {
      const hojas = (r.hojas ?? []).filter(cae);
      if (cae(r) || hojas.length) piezas.push({ macro: r, hojas });
    }
    // Las micros y entregas sueltas, que cuelgan del tronco sin macro, también cuentan.
    const sueltas = (arbol?.hojasDelTronco ?? []).filter(cae);
    if (sueltas.length) piezas.push({ macro: null, hojas: sueltas });
    setElegido((actual) => (actual?.kind === 'dia' && actual.inicio === fecha ? null
      : { kind: 'dia', id: `dia:${fecha}`, inicio: fecha, fin: fecha, nombre: diaLargo(fecha), piezas }));
  };
  const seleccionar = (pieza, macro = null) => (event) => {
    event.stopPropagation();
    setElegido({ ...pieza, macroNombre: macro?.nombre ?? null });
  };
  const teclaElegir = (pieza, macro) => (event) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); seleccionar(pieza, macro)(event); }
  };
  const propsPieza = (pieza, macro = null) => ({
    role: 'button', tabIndex: 0,
    'aria-label': `${pieza.kind === 'macro' ? 'Macro' : pieza.kind === 'micro' ? 'Micro' : 'Entregable'} ${macro ? `${pieza.nombre} de ${macro.nombre}` : pieza.nombre}, ${rango(pieza.inicio, pieza.fin)}${pieza.quienes?.length ? `, ${pieza.quienes.join(' y ')}` : ''}`,
    'aria-pressed': elegido?.id === pieza.id,
    onClick: seleccionar(pieza, macro),
    onKeyDown: teclaElegir(pieza, macro),
  });

  // Una hoja por micro en su fecha sobre la rama; su nombre va en la tarjeta
  // de la macro. Junto a una tarjeta, las hojas son chicas para no tocarla.
  const hoja = (h, macro) => {
    const estado = h.kind === 'entregable' ? 'es-fruto' : h.estado === 'hecha' ? 'es-hecha' : h.atrasada ? 'es-atrasada' : 'es-pendiente';
    // Junto a una tarjeta caben 26 px: la hoja llega hasta 22 (antes 0,55 y se
    // leía como un garabato).
    const t = arbol.angosto ? 0.6 : macro && arbol.enBandera ? 0.7 : 1;
    const xr = h.x + h.lado * 16 * t;
    const yr = h.y - 12 * t;
    return (
      <g key={`${h.kind}:${h.id}`} className={`ramas-hoja ${estado} ${elegido?.id === h.id ? 'is-elegida' : ''}`.trim()} {...propsPieza(h, macro)}>
        {h.kind === 'entregable'
          ? <rect className="ramas-fruto" x={h.x - 5} y={h.y - 5} width="10" height="10" rx="2" transform={`rotate(45 ${h.x} ${h.y})`} />
          : (
            <>
              <path className="ramas-ramita" d={`M ${h.x} ${h.y} Q ${h.x + h.lado * 13 * t} ${h.y - 1}, ${xr} ${yr}`} />
              <path className="ramas-hoja-forma" d={caminoHoja(xr, yr, h.lado, t)} />
            </>
          )}
        {h.entrega && <rect className={`ramas-fruto ${h.entrega.estado === 'entregado' || h.entrega.estado === 'aprobado' ? 'es-entregado' : ''}`.trim()}
          x={h.x - 4.5} y={h.y - 4.5} width="9" height="9" rx="1.5" transform={`rotate(45 ${h.x} ${h.y})`} />}
        {/* La hoja entera se toca y abre su detalle. */}
        <circle className="ramas-zona" cx={xr} cy={yr - 2} r={14 + 8 * t} />
      </g>
    );
  };

  return (
    <div className="page-frame has-toolbar ramas-page">
      <PageHeader
        eyebrow={antetituloDe('calendario', 'ramas') ?? 'Fechas'}
        title="Vista de árbol"
        meta={vista === 'bosque' ? `${proyectos.length} ${proyectos.length === 1 ? 'proyecto' : 'proyectos'} en marcha` : arbol && !arbol.vacio ? `${arbol.tramos.length} ${arbol.tramos.length === 1 ? 'fase' : 'fases'} · ${arbol.ramas.length} ${arbol.ramas.length === 1 ? 'macro' : 'macros'} · ${arbol.ramas.reduce((n, r) => n + r.hojas.filter((h) => h.kind === 'micro').length, 0) + arbol.hojasDelTronco.filter((h) => h.kind === 'micro').length} micros` : undefined}
      />
      {proyectos.length > 0 && (
        <section className="page-frame-toolbar view-toolbar ramas-toolbar" aria-label="Opciones de la vista de árbol">
          <ViewSwitch label="Vista" value={vista} onChange={setVista} options={VISTAS} />
          {vista === 'arbol' && <label className="view-filter">
            <span className="sr-only">Proyecto</span>
            <select value={proyectoId ?? ''} onChange={(e) => elegirProyecto(e.target.value)} aria-label="Proyecto">
              {proyectos.map((p) => <option key={p.id} value={p.id} data-detalle={p.codigo} data-color={p.color ?? undefined}>{p.nombre}</option>)}
            </select>
          </label>}
          {vista === 'bosque' && <ViewSwitch label="Nombres de las macros" value={densidad} onChange={setDensidad} options={DENSIDADES} />}
          {vista === 'arbol' && !arbol?.angosto && <ViewSwitch label="Qué se nombra" value={nombres} onChange={setNombres} options={NOMBRES} />}
          <p className="ramas-leyenda" aria-hidden="true">
            <span><i className="ramas-leyenda-tronco" />Fases</span>
            <span><i className="ramas-leyenda-rama" />Macros</span>
            <span><svg viewBox="-1 -12 18 16"><path d={caminoHoja(0, 0, 1)} /></svg>Micros</span>
            <span><i className="ramas-leyenda-fruto" />Entregas</span>
          </p>
        </section>
      )}
      {vista === 'bosque' ? (
        <Bosque data={data} hoy={hoy} compacto={densidad === 'compacto'} onAbrirProyecto={(id) => { setVista('arbol'); elegirProyecto(id); }} />
      ) : !arbol || arbol.vacio ? (
        <EmptyState Icon={IconProyecto} title="Todavía no hay un plan que dibujar"
          description="Cuando un proyecto tenga macros con fechas en su Cronograma, aquí crece su árbol." />
      ) : (
        <div className={`ramas-marco ${arbol.angosto ? 'es-recogido' : ''} ${bordes.izq ? 'sigue-izq' : ''} ${bordes.der ? 'sigue-der' : ''}`.replace(/\s+/g, ' ').trim()} style={{ '--ramas-color': color, '--ramas-regla-ancho': `${Math.round(arbol.regla * k)}px` }}>
          {bordes.mes && <span className="ramas-mes-fijo" aria-hidden="true">{arbol.angosto ? mesCorto(`${bordes.mes}-15`).toLowerCase().replace(/^./, (c) => c.toUpperCase()) : mesConAnio(bordes.mes)}</span>}
          <div className="ramas-lienzo" ref={lienzoRef} onClick={() => setElegido(null)} onScroll={medirBordes}>
            {/* La regla de fechas queda fija a la izquierda aunque el árbol se deslice de lado. */}
            <div className="ramas-contenido" style={{ width: arbol.ancho * k }}>
            <svg className="ramas-svg-regla" width={arbol.regla * k} height={arbol.alto * k} viewBox={`0 0 ${arbol.regla} ${arbol.alto}`} aria-hidden="true">
              <g transform={`translate(0 ${arbol.desplazamiento})`}>
                <Regla arbol={arbol} elegido={elegido} onDia={elegirDia} />
                {arbol.meses.map((m) => (
                  <g key={m.fecha} className="ramas-mes">
                    <line x1="0" x2={arbol.regla} y1={m.y} y2={m.y} />
                    <text x="6" y={m.y - 5}>{arbol.angosto ? mesCorto(m.fecha) : mesLargo(m.fecha)}</text>
                  </g>
                ))}
                {arbol.final && (
                  <g className="ramas-final-regla">
                    <line x1="0" x2={arbol.regla} y1={arbol.final.y} y2={arbol.final.y} />
                    <rect x="4" y={arbol.final.y - 10} width={arbol.regla - 8} height="20" rx="10" />
                    <text x={arbol.regla / 2} y={arbol.final.y + 4} textAnchor="middle">{arbol.angosto ? 'Fin' : `Fin ${Number(arbol.final.fecha.slice(8, 10))} ${mesCorto(arbol.final.fecha).toLowerCase()}`}</text>
                  </g>
                )}
                {arbol.hoy && (
                  <g className="ramas-hoy">
                    <rect x="4" y={arbol.hoy.y - 10} width={arbol.regla - 8} height="20" rx="10" />
                    <text x={arbol.regla / 2} y={arbol.hoy.y + 4} textAnchor="middle">{arbol.angosto ? 'Hoy' : `Hoy ${Number(arbol.hoy.fecha.slice(8, 10))}`}</text>
                  </g>
                )}
              </g>
            </svg>
            <svg className="ramas-svg" style={{ marginLeft: -arbol.regla * k }} width={arbol.ancho * k} height={arbol.alto * k} viewBox={`0 0 ${arbol.ancho} ${arbol.alto}`}
              role="group" aria-label={`Plan de ${arbol.proyecto.nombre} como árbol: el tiempo sube`}>
              <g transform={`translate(0 ${arbol.desplazamiento})`}>
              {/* Semanas y meses: líneas tenues detrás de todo. */}
              {arbol.lunes.map((l) => <line key={l.fecha} className="ramas-semana" x1={arbol.regla} x2={arbol.ancho} y1={l.y} y2={l.y} />)}
              {arbol.meses.map((m) => (
                <g key={m.fecha} className="ramas-mes">
                  <line x1={arbol.regla} x2={arbol.ancho} y1={m.y} y2={m.y} />
                </g>
              ))}
              {periodos.map((p) => {
                const yArriba = arbol.y(p.fin > arbol.hasta ? arbol.hasta : p.fin);
                const yAbajo = arbol.y(p.inicio < arbol.desde ? arbol.desde : p.inicio) + pxDia;
                return (
                  <g key={p.id} className={`ramas-periodo ${p.inicio === p.fin ? 'es-fecha' : ''}`.trim()}>
                    <title>{`${p.nombre}, ${rango(p.inicio, p.fin)}`}</title>
                    <rect x="0" y={yArriba} width={arbol.ancho} height={Math.max(yAbajo - yArriba, 3)} />
                    <text x={arbol.ancho - 12} y={yAbajo - 6} textAnchor="end">{p.nombre}</text>
                  </g>
                );
              })}

              {/* Hoy: la línea va detrás del árbol; su píldora, delante. */}
              {arbol.final && <line className="ramas-final-linea" x1={arbol.regla} x2={arbol.ancho} y1={arbol.final.y} y2={arbol.final.y} />}
              {arbol.hoy && <line className="ramas-hoy-linea" x1="0" x2={arbol.ancho} y1={arbol.hoy.y} y2={arbol.hoy.y} />}

              {/* Ramas: brazos que salen del tronco, más gruesos al nacer. */}
              {arbol.ramas.map((r, i) => {
                const { d } = r;
                const estado = r.estado === 'hecha' ? 'es-hecha' : r.atrasada ? 'es-atrasada' : '';
                return (
                  <g key={r.id} className={`ramas-rama ${estado} ${elegido?.id === r.id ? 'is-elegida' : ''}`.trim()} style={{ '--orden': i }}>
                    {/* El brazo nace grueso en el tronco y se afina hasta el codo. */}
                    <path className="ramas-rama-hombro" d={hombro(r, arbol.angosto ? 2.4 : 3.5)} />
                    <path className="ramas-rama-trazo" d={d} pathLength="1" />
                    <g {...propsPieza(r)}>
                      <path className="ramas-rama-zona" d={d} />
                      {r.etiqueta.guia && <path className="ramas-guia" d={`M ${r.etiqueta.guia.x1} ${r.etiqueta.guia.y1} C ${(r.etiqueta.guia.x1 + r.etiqueta.guia.x2) / 2} ${r.etiqueta.guia.y1}, ${(r.etiqueta.guia.x1 + r.etiqueta.guia.x2) / 2} ${r.etiqueta.guia.y2}, ${r.etiqueta.guia.x2} ${r.etiqueta.guia.y2}`} />}
                    </g>
                    {/* La tarjeta cuelga de la punta de su rama, como una bandera. */}
                    {r.etiqueta.bandera && !r.etiqueta.aMedida && <path className="ramas-asta" d={`M ${r.punta.x} ${r.punta.y} V ${r.etiqueta.y + 2} H ${r.lado > 0 ? r.etiqueta.x : r.etiqueta.x + r.etiqueta.ancho}`} />}
                    {/* Con las micros dentro de la tarjeta, la rama no repite hojas. */}
                    {/* Cerca de la línea que va a la tarjeta, la hoja crece hacia el otro
                        lado: antes se montaba sobre esa línea (dueño, 20 dic: «corte
                        que se ve algo mal»). */}
                    {!(r.etiqueta.bandera && arbol.conMicros) && r.hojas.map((h) => hoja(
                      r.etiqueta.bandera && Math.abs(h.y - (r.etiqueta.y + 2)) < 26 ? { ...h, lado: -h.lado } : h, r,
                    ))}
                  </g>
                );
              })}

              {/* Tronco: un tramo por fase, más grueso abajo y del tono más claro al más firme. */}
              {arbol.tramos.map((t) => <path key={t.id} className={`ramas-tramo ${t.indice % 2 ? 'es-impar' : 'es-par'}`} d={t.silueta} />)}
              {arbol.hojasDelTronco.map((h) => hoja(h, null))}
              {arbol.angosto ? arbol.tramos.map((t) => (
                // Recogido: el nombre de la fase corre en vertical por su carril, junto a su tramo.
                <g key={`n:${t.id}`} className="ramas-fase es-carril">
                  <title>{`Fase ${t.nombre}, ${rango(t.inicio, t.fin)}`}</title>
                  <text x={arbol.troncoX - 22} y={(t.yBase + t.yCopa) / 2} textAnchor="middle" dominantBaseline="central"
                    transform={`rotate(-90 ${arbol.troncoX - 22} ${(t.yBase + t.yCopa) / 2})`}>{t.nombre}</text>
                </g>
              )) : arbol.tramos.map((t) => {
                // Carril de fases junto a la regla: una barra del tono de su tramo y el nombre en vertical.
                const x = arbol.regla + 7;
                const medio = (t.yBase + t.yCopa) / 2;
                return (
                  <g key={`n:${t.id}`} className="ramas-fase es-carril">
                    <title>{`Fase ${t.nombre}, ${rango(t.inicio, t.fin)}`}</title>
                    <rect className={`ramas-fase-barra ${t.indice % 2 ? 'es-impar' : 'es-par'}`} x={x - 2} y={t.yCopa + 2} width="4" height={Math.max(4, t.yBase - t.yCopa - 4)} rx="2" />
                    <text x={x + 11} y={medio} textAnchor="middle" dominantBaseline="central" transform={`rotate(-90 ${x + 11} ${medio})`}>{t.nombre}</text>
                  </g>
                );
              })}
              {/* La fecha final: un aro en el tronco; su nombre va en la regla, donde nada lo cruza. */}
              {arbol.final && <circle className="ramas-final" cx={arbol.troncoX} cy={arbol.final.y} r="6"><title>{`Fecha final, ${fmtLargo(arbol.final.fecha)}`}</title></circle>}
              </g>
            </svg>
            {/* Las tarjetas de las macros, encima del árbol y en su misma escala. */}
            <div className="ramas-tarjetas" style={{ width: arbol.ancho, height: arbol.alto, transform: `scale(${k})` }}>
              <div style={{ transform: `translateY(${arbol.desplazamiento}px)` }}>
                {arbol.ramas.map((r) => <Tarjeta key={r.id} rama={r} personas={personas} elegido={elegido} onElegir={(pieza, macro) => seleccionar(pieza, macro)} />)}
                {/* Lo elegido marca sus días con una franja pareja de borde a borde,
                    encima de las tarjetas: el mismo grosor en la regla, entre ramas
                    y dentro de cada tarjeta (dueño, 20 dic). */}
                {elegido?.inicio && (
                  <div className="ramas-franja-dias" aria-hidden="true" style={{
                    left: arbol.regla, width: arbol.ancho - arbol.regla,
                    top: arbol.y(elegido.fin ?? elegido.inicio),
                    height: arbol.y(elegido.inicio) - arbol.y(elegido.fin ?? elegido.inicio) + arbol.pxDia,
                  }} />
                )}
              </div>
            </div>
            </div>
          </div>
          {elegido && (
            <aside className="ramas-detalle" aria-label="Detalle">
              <header>
                <span className="ramas-detalle-tipo">{elegido.kind === 'dia' ? 'Día' : elegido.kind === 'macro' ? 'Macro' : elegido.kind === 'micro' ? 'Micro' : 'Entregable'}</span>
                <button type="button" className="icon-btn" onClick={() => setElegido(null)} aria-label="Cerrar detalle"><IconCerrar aria-hidden="true" /></button>
              </header>
              {elegido.macroNombre && <p className="ramas-detalle-macro">{elegido.macroNombre}</p>}
              <h2>{elegido.nombre}</h2>
              {elegido.kind === 'dia' && (
                <section className="ramas-detalle-micros es-dia" aria-label="Lo que pasa este día">
                  <h3>{elegido.piezas.length ? 'En este día' : 'Nada del plan cae en este día'}</h3>
                  {elegido.piezas.length > 0 && (
                    <ol>
                      {elegido.piezas.flatMap(({ macro, hojas }) => [
                        macro && <li key={`m:${macro.id}`}>
                          <button type="button" onClick={(event) => { event.stopPropagation(); setElegido({ ...macro, macroNombre: null }); }}>
                            <time dateTime={macro.inicio}>{rango(macro.inicio, macro.fin)}</time>
                            <span className="ramas-detalle-micro-nombre es-macro">{macro.nombre}</span>
                            <small>{['macro', macro.quienes?.join(' y ')].filter(Boolean).join(' · ')}</small>
                          </button>
                        </li>,
                        ...hojas.map((h) => (
                          <li key={`${h.kind}:${h.id}`}>
                            <button type="button" onClick={(event) => { event.stopPropagation(); setElegido({ ...h, macroNombre: macro?.nombre ?? null }); }}>
                              <time dateTime={h.inicio}>{rango(h.inicio, h.fin)}</time>
                              <span className="ramas-detalle-micro-nombre">{h.kind === 'entregable' ? h.titulo : h.nombre}</span>
                              <small>{[h.quienes?.join(' y '), (h.entrega || h.kind === 'entregable') && 'entrega', h.estado === 'hecha' && 'hecha'].filter(Boolean).join(' · ')}</small>
                            </button>
                          </li>
                        )),
                      ])}
                    </ol>
                  )}
                </section>
              )}
              {elegido.kind !== 'dia' && <dl>
                <div><dt>Cuándo</dt><dd>{elegido.inicio === elegido.fin ? fmtLargo(elegido.inicio) : `del ${fmtLargo(elegido.inicio)} al ${fmtLargo(elegido.fin)}`}</dd></div>
                {elegido.quienes?.length > 0 && (
                  <div><dt>Quién</dt><dd className="ramas-detalle-quien">
                    {(elegido.quienesIds ?? []).map((id) => personas.get(id)).filter(Boolean).map((r) => (
                      <span key={r.id} className="ramas-detalle-persona"><Avatar resp={r} title={r.nombre} dibujo /><span>{r.nombre}</span></span>
                    ))}
                    {!elegido.quienesIds?.length && <span>{elegido.quienes.join(' y ')}</span>}
                  </dd></div>
                )}
                {elegido.kind !== 'entregable' && <div><dt>Estado</dt><dd>{elegido.atrasada ? 'Atrasada' : ESTADO_LABEL[elegido.estado] ?? 'Pendiente'}</dd></div>}
                {elegido.entrega && <div><dt>Entrega</dt><dd>{elegido.entrega.nombre} · {fmtLargo(elegido.entrega.fecha)}</dd></div>}
                {elegido.nota && <div><dt>Nota</dt><dd className="ramas-nota">{elegido.nota}</dd></div>}
              </dl>}
              {elegido.kind === 'macro' && elegido.hojas?.length > 0 && (
                <section className="ramas-detalle-micros" aria-label="Micros y entregas de esta macro">
                  <h3>{elegido.hojas.filter((h) => h.kind === 'micro').length} micros</h3>
                  <ol>
                    {[...elegido.hojas].sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0)).map((h) => (
                      <li key={`${h.kind}:${h.id}`}>
                        <button type="button" onClick={(event) => { event.stopPropagation(); setElegido({ ...h, macroNombre: elegido.nombre }); }}>
                          <time dateTime={h.inicio}>{rango(h.inicio, h.fin)}</time>
                          <span className="ramas-detalle-micro-nombre">{h.kind === 'entregable' ? h.titulo : h.nombre}</span>
                          <small>{[h.quienes?.join(' y '), (h.entrega || h.kind === 'entregable') && 'entrega', h.estado === 'hecha' && 'hecha', h.atrasada && 'atrasada'].filter(Boolean).join(' · ')}</small>
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              <button type="button" className="btn-cta" onClick={() => abrirEnCronograma(elegido)}>Abrir en Cronograma</button>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
