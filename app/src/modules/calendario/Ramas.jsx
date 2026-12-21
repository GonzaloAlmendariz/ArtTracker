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
import '../../components/periodos.css';
import './ramas.css';

// Una escala cómoda para leer; el árbol se desliza en vertical (dueño, 18 dic:
// «no tiene que ajustarse al alto de la pantalla»).
const ESCALAS = [
  { id: 'normal', label: 'Normal', pxDia: 22 },
  { id: 'amplia', label: 'Amplio', pxDia: 32 },
];
// Árbol: un proyecto a fondo. Bosque: todos los proyectos sobre la misma regla.
const PX_BOSQUE = 22;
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
const mesLargo = (iso) => `${mesCorto(iso)} ${iso.slice(0, 4)}`;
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
      {dias.filter((d) => (todos || d.lunes) && d.numero !== 1 && !(arbol.hoy && Math.abs(d.y + pxDia / 2 - arbol.hoy.y) < 13) && !(arbol.final && Math.abs(d.y + pxDia / 2 - arbol.final.y) < 13)).map((d) => (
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
  // Unión de la rama con el tronco: dos curvas cóncavas que abren el trazo
  // donde toca el tronco, como una rama de verdad (dueño, 20 dic: la cuña
  // triangular se veía «geometría forzada»).
  const { x, y } = r.union ?? r.control[0];
  const l = r.lado;
  const f = g * 2.2; // cuánto se abre
  const w = 1.3; // medio grosor del trazo
  return `M ${x - l} ${y - w - f} Q ${x} ${y - w} ${x + l * f} ${y - w} L ${x + l * f} ${y + w} Q ${x} ${y + w} ${x - l} ${y + w + f} Z`;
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
          {rama.subida && <path className="ramas-tarjeta-rama" d={rama.subida} transform={`translate(${-e.x} ${-(e.y - 12)})`} />}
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
                  const clase = `ramas-paso ${entrega ? 'es-entrega' : ''}`.trim();
                  if (abajo == null) return <circle className={`ramas-tarjeta-dia ${entrega ? 'es-entrega' : ''}`.trim()} cx={xs} cy={cierre} r={entrega ? 3.5 : 3} />;
                  const arriba = h.fila.hasta + 3;
                  // El tope de abajo nunca sale de la tarjeta (dueño, 20 dic).
                  const piso = Math.min(abajo - 3, e.alto - 6);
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
              <li key={`${h.kind}:${h.id}`} className={h.fila?.calza ? 'calza' : undefined} style={h.fila ? { top: h.fila.top, ...(h.fila.calza ? { height: h.fila.alto } : null) } : undefined}>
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
  // Bosque (dueño, 20 dic: «casi como una vista de árbol pero con árboles uno
  // al lado del otro»): el mismo árbol de cada proyecto, con sus tarjetas,
  // todos sobre los mismos días y una sola regla.
  const arbolesBosque = useMemo(() => {
    if (vista !== 'bosque') return [];
    // El mismo árbol de la vista Árbol con «Macros y micros» (tarjetas a la
    // medida, cada micro en su día). Todos comparten la escala: la del
    // proyecto que más la necesita.
    const opciones = (pxDia, extra) => ({ pxDia, hoy, nombresMicros: true, ...extra });
    const primeros = proyectos.map((p) => arbolDelProyecto(data, p.id, opciones(PX_BOSQUE))).filter((a) => a && !a.vacio);
    if (!primeros.length) return [];
    const px = Math.max(PX_BOSQUE, ...primeros.map((a) => pxDiaParaMicros(data, a.proyecto.id)));
    const rangoComun = { desde: primeros.map((a) => a.desde).sort()[0], hasta: primeros.map((a) => a.hasta).sort().at(-1) };
    return primeros.map((a) => arbolDelProyecto(data, a.proyecto.id, opciones(px, { rango: rangoComun })));
  }, [vista, proyectos, data, hoy]);
  const bosque = useMemo(() => {
    if (!arbolesBosque.length) return null;
    const D = Math.max(...arbolesBosque.map((a) => a.desplazamiento));
    const alto = Math.max(...arbolesBosque.map((a) => a.alto - a.desplazamiento)) + D;
    const regla = arbolesBosque[0].regla;
    let x = regla;
    const columnas = arbolesBosque.map((a) => {
      const c = { a, x, ancho: a.ancho - a.regla };
      x += c.ancho;
      return c;
    });
    return { D, alto, regla, columnas, ancho: x, base: arbolesBosque[0] };
  }, [arbolesBosque]);
  const [elegido, setElegido] = useState(null);
  useEffect(() => { setElegido(null); }, [proyectoId, vista]);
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
  }, [amplio?.vacio, vista]);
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
  }, [proyectoId, arbol?.vacio, pxDia, k > 0.999, vista]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    const lienzo = lienzoRef.current;
    if (!lienzo || !bosque) return;
    const hoyB = bosque.base.hoy;
    lienzo.scrollTop = Math.max(0, hoyB ? hoyB.y + bosque.D - lienzo.clientHeight * 0.7 : 0);
  }, [Boolean(bosque)]); // eslint-disable-line react-hooks/exhaustive-deps

  const elegirProyecto = (id) => setSp((actual) => {
    const siguiente = new URLSearchParams(actual);
    siguiente.set('proyecto', id);
    return siguiente;
  }, { replace: true });
  const personas = useMemo(() => new Map((data.responsables ?? []).map((r) => [r.id, r])), [data.responsables]);
  const color = colorPintado(arbol?.proyecto?.color ?? '#134E4A');
  const abrirEnCronograma = (pieza) => irA(`/proyectos/${encodeURIComponent(pieza?.proyectoId ?? proyectoId)}/cronograma${pieza && ['macro', 'micro'].includes(pieza.kind) ? `?actividad=${pieza.kind}:${encodeURIComponent(pieza.id)}` : ''}`);

  // Tocar un día de la regla: ese día queda elegido y el detalle lista lo que pasa en él.
  const elegirDia = (fecha) => {
    const cae = (x) => x.inicio && x.inicio <= fecha && (x.fin ?? x.inicio) >= fecha;
    const piezas = [];
    for (const a of (vista === 'bosque' ? arbolesBosque : [arbol]).filter(Boolean)) {
      for (const r of a.ramas ?? []) {
        const hojas = (r.hojas ?? []).filter(cae);
        if (cae(r) || hojas.length) piezas.push({ macro: r, hojas, proyecto: a.proyecto });
      }
      // Las micros y entregas sueltas, que cuelgan del tronco sin macro, también cuentan.
      const sueltas = (a.hojasDelTronco ?? []).filter(cae);
      if (sueltas.length) piezas.push({ macro: null, hojas: sueltas, proyecto: a.proyecto });
    }
    setElegido((actual) => (actual?.kind === 'dia' && actual.inicio === fecha ? null
      : { kind: 'dia', id: `dia:${fecha}`, inicio: fecha, fin: fecha, nombre: diaLargo(fecha), piezas }));
  };
  // pid: el proyecto de la pieza (en el Bosque hay varios a la vez).
  const seleccionar = (pieza, macro = null, pid = null) => (event) => {
    event.stopPropagation();
    setElegido({ ...pieza, macroNombre: macro?.nombre ?? null, proyectoId: pid ?? proyectoId });
  };
  const teclaElegir = (pieza, macro, pid) => (event) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); seleccionar(pieza, macro, pid)(event); }
  };
  const propsPieza = (pieza, macro = null, pid = null) => ({
    role: 'button', tabIndex: 0,
    'aria-label': `${pieza.kind === 'macro' ? 'Macro' : pieza.kind === 'micro' ? 'Micro' : 'Entregable'} ${macro ? `${pieza.nombre} de ${macro.nombre}` : pieza.nombre}, ${rango(pieza.inicio, pieza.fin)}${pieza.quienes?.length ? `, ${pieza.quienes.join(' y ')}` : ''}`,
    'aria-pressed': elegido?.id === pieza.id,
    onClick: seleccionar(pieza, macro, pid),
    onKeyDown: teclaElegir(pieza, macro, pid),
  });

  // Una hoja por micro en su fecha sobre la rama; su nombre va en la tarjeta
  // de la macro. Junto a una tarjeta, las hojas son chicas para no tocarla.
  const hoja = (h, macro, a = arbol) => {
    const estado = h.kind === 'entregable' ? 'es-fruto' : h.estado === 'hecha' ? 'es-hecha' : h.atrasada ? 'es-atrasada' : 'es-pendiente';
    // Junto a una tarjeta caben 26 px: la hoja llega hasta 22 (antes 0,55 y se
    // leía como un garabato).
    const t = a.angosto ? 0.6 : macro && a.enBandera ? 0.7 : 1;
    const xr = h.x + h.lado * 16 * t;
    const yr = h.y - 12 * t;
    return (
      <g key={`${h.kind}:${h.id}`} className={`ramas-hoja ${estado} ${elegido?.id === h.id ? 'is-elegida' : ''}`.trim()} {...propsPieza(h, macro, a.proyecto.id)}>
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

  // El dibujo de un árbol (ramas, tronco, fases): lo usan el Árbol y el Bosque.
  const dibujo = (a, { semilla = false } = {}) => (
    <>
              {/* Semanas y meses: líneas tenues detrás de todo. */}
              {a.lunes.map((l) => <line key={l.fecha} className="ramas-semana" x1={a.regla} x2={a.ancho} y1={l.y} y2={l.y} />)}
              {a.meses.map((m) => (
                <g key={m.fecha} className="ramas-mes">
                  <line x1={a.regla} x2={a.ancho} y1={m.y} y2={m.y} />
                </g>
              ))}
              {periodosEnRango(data, a.desde, a.hasta).map((p) => {
                const yArriba = a.y(p.fin > a.hasta ? a.hasta : p.fin);
                const yAbajo = a.y(p.inicio < a.desde ? a.desde : p.inicio) + a.pxDia;
                return (
                  <g key={p.id} className={`ramas-periodo ${p.inicio === p.fin ? 'es-fecha' : ''}`.trim()}>
                    <title>{`${p.nombre}, ${rango(p.inicio, p.fin)}`}</title>
                    <rect x="0" y={yArriba} width={a.ancho} height={Math.max(yAbajo - yArriba, 3)} />
                    <text x={a.ancho - 12} y={yAbajo - 6} textAnchor="end">{p.nombre}</text>
                  </g>
                );
              })}

              {/* Hoy: la línea va detrás del árbol; su píldora, delante. */}
              {a.final && <line className="ramas-final-linea" x1={a.regla} x2={a.ancho} y1={a.final.y} y2={a.final.y} />}
              {a.hoy && <line className="ramas-hoy-linea" x1="0" x2={a.ancho} y1={a.hoy.y} y2={a.hoy.y} />}

              {/* Ramas: brazos que salen del tronco, más gruesos al nacer. */}
              {a.ramas.map((r, i) => {
                const { d } = r;
                const estado = r.estado === 'hecha' ? 'es-hecha' : r.atrasada ? 'es-atrasada' : '';
                return (
                  <g key={r.id} className={`ramas-rama ${estado} ${elegido?.id === r.id ? 'is-elegida' : ''}`.trim()} style={{ '--orden': i }}>
                    {/* Donde la rama toca el tronco, una unión curva. */}
                    <path className="ramas-rama-hombro" d={hombro(r, a.angosto ? 2.4 : 3.5)} />
                    <path className="ramas-rama-trazo" d={d} pathLength="1" />
                    <g {...propsPieza(r, null, a.proyecto.id)}>
                      <path className="ramas-rama-zona" d={d} />
                      {r.etiqueta.guia && <path className="ramas-guia" d={`M ${r.etiqueta.guia.x1} ${r.etiqueta.guia.y1} C ${(r.etiqueta.guia.x1 + r.etiqueta.guia.x2) / 2} ${r.etiqueta.guia.y1}, ${(r.etiqueta.guia.x1 + r.etiqueta.guia.x2) / 2} ${r.etiqueta.guia.y2}, ${r.etiqueta.guia.x2} ${r.etiqueta.guia.y2}`} />}
                    </g>
                    {/* La tarjeta cuelga de la punta de su rama, como una bandera. */}
                    {r.etiqueta.bandera && !r.etiqueta.aMedida && <path className="ramas-asta" d={`M ${r.punta.x} ${r.punta.y} V ${r.etiqueta.y + 2} H ${r.lado > 0 ? r.etiqueta.x : r.etiqueta.x + r.etiqueta.ancho}`} />}
                    {/* Con las micros dentro de la tarjeta, la rama no repite hojas. */}
                    {/* Cerca de la línea que va a la tarjeta, la hoja crece hacia el otro
                        lado: antes se montaba sobre esa línea (dueño, 20 dic: «corte
                        que se ve algo mal»). */}
                    {!(r.etiqueta.bandera && a.conMicros) && r.hojas.map((h) => hoja(
                      r.etiqueta.bandera && Math.abs(h.y - (r.etiqueta.y + 2)) < 26 ? { ...h, lado: -h.lado } : h, r, a,
                    ))}
                  </g>
                );
              })}

              {/* Tronco: un tramo por fase, más grueso abajo y del tono más claro al más firme. */}
              {a.tramos.map((t) => <path key={t.id} className={`ramas-tramo ${t.indice % 2 ? 'es-impar' : 'es-par'}`} d={t.silueta} />)}
              {a.hojasDelTronco.map((h) => hoja(h, null, a))}
              {a.angosto ? a.tramos.map((t) => (
                // Recogido: el nombre de la fase corre en vertical por su carril, junto a su tramo.
                <g key={`n:${t.id}`} className="ramas-fase es-carril">
                  <title>{`Fase ${t.nombre}, ${rango(t.inicio, t.fin)}`}</title>
                  <text x={a.troncoX - 22} y={(t.yBase + t.yCopa) / 2} textAnchor="middle" dominantBaseline="central"
                    transform={`rotate(-90 ${a.troncoX - 22} ${(t.yBase + t.yCopa) / 2})`}>{t.nombre}</text>
                </g>
              )) : a.tramos.map((t) => {
                // Carril de fases junto a la regla: una barra del tono de su tramo y el nombre en vertical.
                const x = a.regla + 7;
                const medio = (t.yBase + t.yCopa) / 2;
                return (
                  <g key={`n:${t.id}`} className="ramas-fase es-carril">
                    <title>{`Fase ${t.nombre}, ${rango(t.inicio, t.fin)}`}</title>
                    <rect className={`ramas-fase-barra ${t.indice % 2 ? 'es-impar' : 'es-par'}`} x={x - 2} y={t.yCopa + 2} width="4" height={Math.max(4, t.yBase - t.yCopa - 4)} rx="2" />
                    <text x={x + 11} y={medio} textAnchor="middle" dominantBaseline="central" transform={`rotate(-90 ${x + 11} ${medio})`}>{t.nombre}</text>
                  </g>
                );
              })}
              {/* Bosque (dueño, 21 dic): cada árbol nace de una semilla el día que empieza su proyecto. */}
              {semilla && (() => {
                const inicio = a.ramas.map((r) => r.inicio).sort()[0];
                return (
                  <g className="ramas-semilla" transform={`translate(${a.troncoX} ${a.raiz - 1}) scale(${Math.max(0.7, (a.troncoBase ?? 26) / 26)})`}>
                    <title>{inicio ? `Inicio del proyecto, ${fmtLargo(inicio)}` : 'Inicio del proyecto'}</title>
                    {/* Tierra, raicillas y la semilla abierta de la que brota el tallo. */}
                    <path className="ramas-semilla-tierra" d="M -74 46 C -56 26 -26 20 0 20 C 26 20 56 26 74 46 Q 0 54 -74 46 Z" />
                    <g className="ramas-semilla-raices">
                      <path d="M 0 32 C 2 40 -3 48 1 60" />
                      <path className="es-fina" d="M -5 33 C -13 37 -20 40 -30 45" />
                      <path className="es-fina" d="M 5 33 C 13 38 22 40 31 47" />
                      <path className="es-fina" d="M 0 44 C -5 48 -9 52 -12 58" />
                      <path className="es-fina" d="M 1 46 C 6 49 10 53 13 59" />
                    </g>
                    <ellipse className="ramas-semilla-germen" cx="0" cy="22" rx="9" ry="12" />
                    <g transform="rotate(-10 -6 22)">
                      <path className="ramas-semilla-cascara" d="M -6 7 C -17 5 -38 9 -38 21 C -38 32 -21 36 -6 34 C -9 26 -9 15 -6 7 Z" />
                      <path className="ramas-semilla-veta" d="M -14 11 C -25 13 -31 18 -30 25" />
                    </g>
                    <g transform="rotate(10 6 22)">
                      <path className="ramas-semilla-cascara es-luz" d="M 6 7 C 17 5 38 9 38 21 C 38 32 21 36 6 34 C 9 26 9 15 6 7 Z" />
                      <path className="ramas-semilla-veta" d="M 14 11 C 25 13 31 18 30 25" />
                    </g>
                    <path className="ramas-tramo es-par ramas-semilla-tallo" d="M -13 -1 L 13 -1 C 9 6 6 13 4 24 L -4 24 C -6 13 -9 6 -13 -1 Z" />
                  </g>
                );
              })()}
              {/* La fecha final: un aro en el tronco; su nombre va en la regla, donde nada lo cruza. */}
              {a.final && <circle className="ramas-final" cx={a.troncoX} cy={a.final.y} r="6"><title>{`Fecha final, ${fmtLargo(a.final.fecha)}`}</title></circle>}
    </>
  );
  const tarjetas = (a) => a.ramas.map((r) => <Tarjeta key={r.id} rama={r} personas={personas} elegido={elegido} onElegir={(pieza, macro) => seleccionar(pieza, macro, a.proyecto.id)} />);

  const detalle = elegido && (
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
                      {elegido.piezas.flatMap(({ macro, hojas, proyecto }) => [
                        macro && <li key={`m:${macro.id}`}>
                          <button type="button" onClick={(event) => { event.stopPropagation(); setElegido({ ...macro, macroNombre: null, proyectoId: proyecto?.id }); }}>
                            <time dateTime={macro.inicio}>{rango(macro.inicio, macro.fin)}</time>
                            <span className="ramas-detalle-micro-nombre es-macro">{macro.nombre}</span>
                            <small>{[vista === 'bosque' && proyecto?.nombre, 'macro', macro.quienes?.join(' y ')].filter(Boolean).join(' · ')}</small>
                          </button>
                        </li>,
                        ...hojas.map((h) => (
                          <li key={`${h.kind}:${h.id}`}>
                            <button type="button" onClick={(event) => { event.stopPropagation(); setElegido({ ...h, macroNombre: macro?.nombre ?? null, proyectoId: proyecto?.id }); }}>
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
                        <button type="button" onClick={(event) => { event.stopPropagation(); setElegido({ ...h, macroNombre: elegido.nombre, proyectoId: elegido.proyectoId }); }}>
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
          );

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
        !bosque ? (
          <EmptyState Icon={IconProyecto} title="Todavía no hay un plan que dibujar"
            description="Cuando un proyecto tenga macros con fechas en su Cronograma, aquí crece su árbol." />
        ) : (
          <div className="ramas-marco es-bosque" style={{ '--ramas-color': 'var(--accent, #134E4A)', '--ramas-regla-ancho': `${bosque.regla}px` }}>
            <div className="ramas-lienzo" ref={lienzoRef} onClick={() => setElegido(null)}>
              <div className="bosque-cabezas" style={{ width: bosque.ancho, '--bosque-regla': `${bosque.regla}px` }}>
                <span className="bosque-cabeza-regla" style={{ width: bosque.regla }} />
                {bosque.columnas.map(({ a, x, ancho }) => (
                  <button key={a.proyecto.id} type="button" className="bosque-cabeza" title={`Abrir el árbol de ${a.proyecto.nombre}`}
                    style={{ left: x, width: ancho, '--ramas-color': colorPintado(a.proyecto.color ?? '#134E4A') }}
                    onClick={(e) => { e.stopPropagation(); setVista('arbol'); elegirProyecto(a.proyecto.id); }}>
                    <strong>{a.proyecto.nombre}</strong>
                    <span>{rango(a.ramas.map((r) => r.inicio).sort()[0] ?? a.desde, a.final?.fecha ?? a.ramas.map((r) => r.fin).sort().at(-1) ?? a.hasta)} · {a.ramas.length} {a.ramas.length === 1 ? 'macro' : 'macros'}</span>
                  </button>
                ))}
              </div>
              <div className="ramas-contenido" style={{ width: bosque.ancho }}>
                <svg className="ramas-svg-regla" width={bosque.regla} height={bosque.alto} aria-hidden="true">
                  <g transform={`translate(0 ${bosque.D})`}>
                    <Regla arbol={bosque.base} elegido={elegido} onDia={elegirDia} />
                    {bosque.base.meses.map((m) => (
                      <g key={m.fecha} className="ramas-mes">
                        <line x1="0" x2={bosque.regla} y1={m.y} y2={m.y} />
                        <text x="6" y={m.y - 5}>{mesLargo(m.fecha)}</text>
                      </g>
                    ))}
                    {bosque.base.hoy && (
                      <g className="ramas-hoy">
                        <rect x="4" y={bosque.base.hoy.y - 10} width={bosque.regla - 8} height="20" rx="10" />
                        <text x={bosque.regla / 2} y={bosque.base.hoy.y + 4} textAnchor="middle">{`Hoy ${Number(bosque.base.hoy.fecha.slice(8, 10))}`}</text>
                      </g>
                    )}
                  </g>
                </svg>
                <svg className="ramas-svg" style={{ marginLeft: -bosque.regla }} width={bosque.ancho} height={bosque.alto}
                  role="group" aria-label="Todos los proyectos en marcha, cada uno como un árbol, sobre los mismos días">
                  {/* Cada árbol en su propia columna: un svg que recorta lo que no es suyo. */}
                  {bosque.columnas.map(({ a, x, ancho }, i) => (
                    <svg key={a.proyecto.id} x={x} y="0" width={ancho} height={bosque.alto} viewBox={`${a.regla} ${-bosque.D} ${ancho} ${bosque.alto}`}
                      className={`bosque-columna ${i % 2 ? 'es-impar' : ''}`.trim()} style={{ '--ramas-color': colorPintado(a.proyecto.color ?? '#134E4A') }}>
                      <rect className="bosque-claro" x={a.regla} y={-bosque.D} width={ancho} height={bosque.alto} />
                      {dibujo(a, { semilla: true })}
                    </svg>
                  ))}
                  {bosque.columnas.slice(1).map(({ a, x }) => <line key={`div:${a.proyecto.id}`} className="bosque-divisor" x1={x} x2={x} y1="0" y2={bosque.alto} />)}
                </svg>
                <div className="ramas-tarjetas" style={{ width: bosque.ancho, height: bosque.alto }}>
                  {bosque.columnas.map(({ a, x }) => (
                    <div key={a.proyecto.id} className="bosque-tarjetas" style={{ transform: `translate(${x - a.regla}px, ${bosque.D}px)`, '--ramas-color': colorPintado(a.proyecto.color ?? '#134E4A') }}>
                      {tarjetas(a)}
                    </div>
                  ))}
                  {elegido?.inicio && (
                    <div className="ramas-franja-dias" aria-hidden="true" style={{
                      left: bosque.regla, width: bosque.ancho - bosque.regla,
                      top: bosque.base.y(elegido.fin ?? elegido.inicio) + bosque.D,
                      height: bosque.base.y(elegido.inicio) - bosque.base.y(elegido.fin ?? elegido.inicio) + bosque.base.pxDia,
                    }} />
                  )}
                </div>
              </div>
            </div>
            {detalle}
          </div>
        )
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
              {dibujo(arbol)}
              </g>
            </svg>
            {/* Las tarjetas de las macros, encima del árbol y en su misma escala. */}
            <div className="ramas-tarjetas" style={{ width: arbol.ancho, height: arbol.alto, transform: `scale(${k})` }}>
              <div style={{ transform: `translateY(${arbol.desplazamiento}px)` }}>
                {tarjetas(arbol)}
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
          {detalle}
        </div>
      )}
    </div>
  );
}
