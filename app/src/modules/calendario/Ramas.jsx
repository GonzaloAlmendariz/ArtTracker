// Fechas › Ramas (dueño, 18 dic): el plan de un proyecto como un árbol que
// crece hacia arriba. El eje vertical es el tiempo (abajo el inicio, arriba
// el final); las fases son el tronco, las macros ramas que se abren como
// brazos y las micros hojas de su rama. Se desliza en vertical.
// Seleccionar muestra el detalle; editar sigue en el Cronograma.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../../lib/store.jsx';
import { fmtCorto, fmtLargo, hoyISO } from '../../lib/domain.js';
import { arbolDelProyecto, INTERLINEA_MACRO, lineas, proyectosConArbol, pxDiaParaAlto } from '../../lib/ramas.js';
import { periodosEnRango } from '../../lib/periodos.js';
import { colorPintado } from '../../lib/colorProyecto.js';
import { antetituloDe } from '../../app/destinos.js';
import { useIrA } from '../../app/ir-a.jsx';
import { EmptyState, PageHeader, ViewSwitch } from '../../components/ui.jsx';
import { IconCerrar, IconProyecto } from '../../lib/icons.js';
import '../../components/periodos.css';
import './ramas.css';

// Una escala cómoda para leer; el árbol se desliza en vertical (dueño, 18 dic:
// «no tiene que ajustarse al alto de la pantalla»).
const ESCALAS = [
  { id: 'normal', label: 'Normal', pxDia: 22 },
  { id: 'amplia', label: 'Amplio', pxDia: 32 },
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

// Regla de fechas a la izquierda: cada día con su marca; el lunes dice «lun 22»;
// con la escala amplia, todos los días llevan su número. Sábado y domingo, tono
// tenue. Lo elegido pinta sus días en la regla.
function Regla({ arbol, elegido }) {
  const { regla, pxDia, dias } = arbol;
  const todos = pxDia >= 12;
  return (
    <g className="ramas-regla" aria-hidden="true">
      <rect className="ramas-regla-fondo" x="0" y={arbol.y(arbol.hasta)} width={regla} height={arbol.y(arbol.desde) - arbol.y(arbol.hasta) + pxDia} />
      {dias.filter((d) => d.finde).map((d) => <rect key={`f${d.fecha}`} className="ramas-regla-finde" x="0" y={d.y} width={regla} height={pxDia} />)}
      {elegido?.inicio && (
        <rect className="ramas-regla-elegido" x="0" width={regla} rx="3"
          y={arbol.y(elegido.fin ?? elegido.inicio)} height={arbol.y(elegido.inicio) - arbol.y(elegido.fin ?? elegido.inicio) + pxDia} />
      )}
      {dias.map((d) => (
        <line key={`t${d.fecha}`} className={`ramas-regla-marca ${d.lunes ? 'es-lunes' : ''}`.trim()}
          x1={regla - (d.lunes ? 10 : 5)} x2={regla} y1={d.y + pxDia} y2={d.y + pxDia} />
      ))}
      {dias.filter((d) => (todos || d.lunes) && !(arbol.angosto && d.numero === 1) && !(arbol.hoy && Math.abs(d.y + pxDia / 2 - arbol.hoy.y) < 13)).map((d) => (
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

function Etiqueta({ x, y, lado, titulo, detalle, fuerte = false, centrada = false, max, interlinea = 15, clase = '' }) {
  const ancla = centrada ? 'middle' : lado > 0 ? 'start' : 'end';
  const partes = lineas(titulo, max);
  return (
    <g className={`ramas-etiqueta ${fuerte ? 'es-fuerte' : ''} ${clase}`.trim()}>
      <text x={x} y={y} textAnchor={ancla} className="ramas-etiqueta-titulo">
        {partes.map((linea, i) => <tspan key={i} x={x} dy={i === 0 ? 0 : interlinea}>{linea}</tspan>)}
      </text>
      {detalle && <text x={x} y={y + (partes.length - 1) * interlinea + 15} textAnchor={ancla} className="ramas-etiqueta-detalle">{detalle}</text>}
    </g>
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
  const [escala, setEscala] = useState('normal');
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
  const amplio = useMemo(() => (proyectoId ? arbolDelProyecto(data, proyectoId, { pxDia, hoy, visible, nombresMicros }) : null), [data, proyectoId, pxDia, hoy, visible, nombresMicros]);
  // Si el árbol completo no cabe ni achicado al 88 %, se prueba más junto
  // (iPad acostado, Mac de 13"); si tampoco, se recoge (teléfono, iPad en vertical).
  const noCabe = (a) => Boolean(a && !a.vacio && anchoVisible && anchoVisible < a.ancho * 0.88);
  const medio = useMemo(() => (noCabe(amplio) ? arbolDelProyecto(data, proyectoId, { pxDia, hoy, medio: true, visible, nombresMicros }) : null), [amplio, anchoVisible, data, proyectoId, pxDia, hoy, nombresMicros]); // eslint-disable-line react-hooks/exhaustive-deps
  // Antes de recoger se prueba la bandera compacta (iPad en vertical).
  const compacto = useMemo(() => (noCabe(medio) ? arbolDelProyecto(data, proyectoId, { pxDia, hoy, compacto: true, visible, nombresMicros }) : null), [medio, anchoVisible, data, proyectoId, pxDia, hoy, nombresMicros]); // eslint-disable-line react-hooks/exhaustive-deps
  // Se recoge solo en pantallas angostas (teléfono, iPad en vertical); en una
  // grande que no alcanza, el árbol se desliza de lado con la regla fija.
  const angosto = noCabe(medio) && noCabe(compacto) && anchoVisible < 900;
  const recogido = useMemo(() => (angosto ? arbolDelProyecto(data, proyectoId, { pxDia, hoy, angosto: Math.round(anchoVisible / 20) * 20, nombresMicros }) : null), [angosto, anchoVisible, data, proyectoId, pxDia, hoy, nombresMicros]);
  const arbol = recogido ?? (compacto && anchoVisible < 900 && !noCabe(compacto) ? compacto : null) ?? medio ?? amplio;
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
  const color = colorPintado(arbol?.proyecto?.color ?? '#134E4A');
  const periodos = arbol && !arbol.vacio ? periodosEnRango(data, arbol.desde, arbol.hasta) : [];
  const abrirEnCronograma = (pieza) => irA(`/proyectos/${encodeURIComponent(proyectoId)}/cronograma${pieza && ['macro', 'micro'].includes(pieza.kind) ? `?actividad=${pieza.kind}:${encodeURIComponent(pieza.id)}` : ''}`);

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

  const hoja = (h, macro) => {
    const estado = h.kind === 'entregable' ? 'es-fruto' : h.estado === 'hecha' ? 'es-hecha' : h.atrasada ? 'es-atrasada' : 'es-pendiente';
    const max = h.enLista ? arbol.caracteresMicro : arbol.caracteres;
    const ancho = Math.max(...lineas(h.titulo, max).map((l) => l.length)) * 6.6;
    const altoZona = lineas(h.titulo, max).length * 15 + 16;
    const xa = h.xEtiqueta - h.lado * 5;
    const ya = h.yEtiqueta - 4;
    // Cada hoja cuelga de una ramita que se abre en arco hacia afuera y arriba.
    // Recogido, las ramas van más juntas: hojas más chicas.
    const t = arbol.angosto ? 0.6 : 1;
    const xr = h.x + h.lado * 16 * t;
    const yr = h.y - 12 * t;
    const xHoja = h.kind === 'entregable' ? h.x + h.lado * 6 : xr + h.lado * 16;
    const yHoja = h.kind === 'entregable' ? h.y : yr - 8;
    return (
      <g key={`${h.kind}:${h.id}`} className={`ramas-hoja ${estado} ${elegido?.id === h.id ? 'is-elegida' : ''}`.trim()} {...propsPieza(h, macro)}>
        {/* El tallo se abre en arco hacia afuera y sube hasta su nombre. */}
        {arbol.conNombres && <path className="ramas-tallo" d={`M ${xHoja} ${yHoja} Q ${xHoja + (xa - xHoja) * 0.12} ${ya}, ${xa} ${ya}`} />}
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
        {!arbol.conNombres ? (
          // Sin nombre: la hoja entera se toca (44 px) y abre su detalle.
          <circle className="ramas-zona" cx={xr} cy={yr - 2} r="22" />
        ) : (
          <>
            <rect className="ramas-zona" x={h.lado > 0 ? Math.min(h.x, h.xEtiqueta) : h.xEtiqueta - ancho} y={h.yEtiqueta - 14}
              width={ancho + Math.abs(h.xEtiqueta - h.x)} height={altoZona} />
            <Etiqueta x={h.xEtiqueta} y={h.yEtiqueta} lado={h.lado} titulo={h.titulo} max={max} clase="es-micro"
              detalle={[h.quienes?.join(' y '), rango(h.inicio, h.fin)].filter(Boolean).join(' · ')} />
          </>
        )}
      </g>
    );
  };

  // Recogido: las micros de una macro, en lista bajo su nombre (más chicas y suaves).
  const listaMicros = (r) => {
    let cursor = r.etiqueta.y + (lineas(r.nombre, arbol.caracteres).length - 1) * 15 + 15 + 20;
    return r.etiqueta.micros.map(({ hoja: h, lineas: partes }) => {
      const y0 = cursor;
      cursor += partes.length * 13 + 16;
      return (
        <g key={`l:${h.kind}:${h.id}`} className={`ramas-etiqueta es-micro es-lista ${elegido?.id === h.id ? 'is-elegida' : ''}`.trim()} {...propsPieza(h, r)}>
          <rect className="ramas-zona" x={r.etiqueta.x - 4} y={y0 - 12} width={arbol.ancho - r.etiqueta.x} height={partes.length * 13 + 14} />
          <text x={r.etiqueta.x} y={y0} className="ramas-etiqueta-titulo">
            {partes.map((linea, i) => <tspan key={i} x={r.etiqueta.x} dy={i === 0 ? 0 : 13}>{linea}</tspan>)}
          </text>
          <text x={r.etiqueta.x} y={y0 + (partes.length - 1) * 13 + 12} className="ramas-etiqueta-detalle">
            {[h.quienes?.join(' y '), rango(h.inicio, h.fin)].filter(Boolean).join(' · ')}
          </text>
        </g>
      );
    });
  };

  return (
    <div className="page-frame has-toolbar ramas-page">
      <PageHeader
        eyebrow={antetituloDe('calendario', 'ramas') ?? 'Fechas'}
        title="Ramas"
        meta={arbol && !arbol.vacio ? `${arbol.tramos.length} ${arbol.tramos.length === 1 ? 'fase' : 'fases'} · ${arbol.ramas.length} ${arbol.ramas.length === 1 ? 'macro' : 'macros'} · ${arbol.ramas.reduce((n, r) => n + r.hojas.filter((h) => h.kind === 'micro').length, 0) + arbol.hojasDelTronco.filter((h) => h.kind === 'micro').length} micros` : undefined}
      />
      {proyectos.length > 0 && (
        <section className="page-frame-toolbar ramas-toolbar" aria-label="Opciones de Ramas">
          <label className="view-filter">
            <span className="sr-only">Proyecto</span>
            <select value={proyectoId ?? ''} onChange={(e) => elegirProyecto(e.target.value)} aria-label="Proyecto">
              {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
          <ViewSwitch label="Escala del tiempo" value={escala} onChange={setEscala} options={ESCALAS} />
          {!arbol?.angosto && <ViewSwitch label="Qué se nombra" value={nombres} onChange={setNombres} options={NOMBRES} />}
          <p className="ramas-leyenda" aria-hidden="true">
            <span><i className="ramas-leyenda-tronco" />Fases</span>
            <span><i className="ramas-leyenda-rama" />Macros</span>
            <span><svg viewBox="-1 -8 18 16"><path d={caminoHoja(0, 0, 1)} /></svg>Micros</span>
            <span><i className="ramas-leyenda-fruto" />Entregas</span>
          </p>
        </section>
      )}
      {!arbol || arbol.vacio ? (
        <EmptyState Icon={IconProyecto} title="Todavía no hay un plan que dibujar"
          description="Cuando un proyecto tenga macros con fechas en su Cronograma, aquí crece su árbol." />
      ) : (
        <div className="ramas-marco" style={{ '--ramas-color': color }}>
          <div className="ramas-lienzo" ref={lienzoRef} onClick={() => setElegido(null)}>
            {/* La regla de fechas queda fija a la izquierda aunque el árbol se deslice de lado. */}
            <div className="ramas-contenido" style={{ width: arbol.ancho * k }}>
            <svg className="ramas-svg-regla" width={arbol.regla * k} height={arbol.alto * k} viewBox={`0 0 ${arbol.regla} ${arbol.alto}`} aria-hidden="true">
              <g transform={`translate(0 ${arbol.desplazamiento})`}>
                <Regla arbol={arbol} elegido={elegido} />
                {arbol.meses.map((m) => (
                  <g key={m.fecha} className="ramas-mes">
                    <line x1="0" x2={arbol.regla} y1={m.y} y2={m.y} />
                    <text x="6" y={m.y - 5}>{arbol.angosto ? mesCorto(m.fecha) : mesLargo(m.fecha)}</text>
                  </g>
                ))}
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
              {/* Lo elegido marca sus días de punta a punta. */}
              {elegido?.inicio && (
                <rect className="ramas-elegido-dias" x={arbol.regla} width={arbol.ancho - arbol.regla}
                  y={arbol.y(elegido.fin ?? elegido.inicio)} height={arbol.y(elegido.inicio) - arbol.y(elegido.fin ?? elegido.inicio) + pxDia} />
              )}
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
              {arbol.hoy && <line className="ramas-hoy-linea" x1="0" x2={arbol.ancho} y1={arbol.hoy.y} y2={arbol.hoy.y} />}

              {/* Raíz: el día que empieza el proyecto. */}
              <g className="ramas-raiz" aria-hidden="true">
                <path d={`M ${arbol.troncoX - 13} ${arbol.raiz} C ${arbol.troncoX - 22} ${arbol.raiz + 8}, ${arbol.troncoX - 38} ${arbol.raiz + 10}, ${arbol.troncoX - 54} ${arbol.raiz + 16}`} />
                <path d={`M ${arbol.troncoX + 13} ${arbol.raiz} C ${arbol.troncoX + 22} ${arbol.raiz + 8}, ${arbol.troncoX + 38} ${arbol.raiz + 10}, ${arbol.troncoX + 54} ${arbol.raiz + 16}`} />
                <path d={`M ${arbol.troncoX - 4} ${arbol.raiz} C ${arbol.troncoX - 6} ${arbol.raiz + 10}, ${arbol.troncoX - 10} ${arbol.raiz + 16}, ${arbol.troncoX - 16} ${arbol.raiz + 24}`} />
                <path d={`M ${arbol.troncoX + 5} ${arbol.raiz} C ${arbol.troncoX + 7} ${arbol.raiz + 10}, ${arbol.troncoX + 12} ${arbol.raiz + 18}, ${arbol.troncoX + 20} ${arbol.raiz + 26}`} />
              </g>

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
                      <Etiqueta x={r.etiqueta.x} y={r.etiqueta.y} lado={r.lado} fuerte centrada={r.etiqueta.centrada} max={arbol.caracteres} interlinea={arbol.angosto ? 15 : INTERLINEA_MACRO}
                        titulo={r.nombre} detalle={arbol.angosto || arbol.compacto ? rango(r.inicio, r.fin) : [r.quienes.join(' y '), rango(r.inicio, r.fin)].filter(Boolean).join(' · ')} />
                    </g>
                    {r.etiqueta.micros?.length > 0 && listaMicros(r)}
                    {r.hojas.map((h) => hoja(h, r))}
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
              {arbol.final && (
                <g className="ramas-final">
                  <circle cx={arbol.troncoX} cy={arbol.final.y} r="7" />
                  <text x={arbol.angosto ? arbol.troncoX + 12 : arbol.troncoX} y={arbol.angosto ? arbol.final.y + 4 : arbol.final.y - 16} textAnchor={arbol.angosto ? 'start' : 'middle'}>Fecha final · {fmtCorto(arbol.final.fecha)}</text>
                </g>
              )}
              </g>
            </svg>
            </div>
          </div>
          {elegido && (
            <aside className="ramas-detalle" aria-label="Detalle">
              <header>
                <span className="ramas-detalle-tipo">{elegido.kind === 'macro' ? 'Macro' : elegido.kind === 'micro' ? 'Micro' : 'Entregable'}</span>
                <button type="button" className="icon-btn" onClick={() => setElegido(null)} aria-label="Cerrar detalle"><IconCerrar aria-hidden="true" /></button>
              </header>
              <h2>{elegido.macroNombre ? `${elegido.macroNombre} · ${elegido.nombre}` : elegido.nombre}</h2>
              <dl>
                <div><dt>Cuándo</dt><dd>{elegido.inicio === elegido.fin ? fmtLargo(elegido.inicio) : `del ${fmtLargo(elegido.inicio)} al ${fmtLargo(elegido.fin)}`}</dd></div>
                {elegido.quienes?.length > 0 && <div><dt>Quién</dt><dd>{elegido.quienes.join(' y ')}</dd></div>}
                {elegido.kind !== 'entregable' && <div><dt>Estado</dt><dd>{elegido.atrasada ? 'Atrasada' : ESTADO_LABEL[elegido.estado] ?? 'Pendiente'}</dd></div>}
                {elegido.entrega && <div><dt>Entrega</dt><dd>{elegido.entrega.nombre} · {fmtLargo(elegido.entrega.fecha)}</dd></div>}
                {elegido.nota && <div><dt>Nota</dt><dd className="ramas-nota">{elegido.nota}</dd></div>}
              </dl>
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
