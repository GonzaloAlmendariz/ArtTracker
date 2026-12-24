// El plan del proyecto al lado de la nota. Las actividades son barras, porque
// duran; lo que se espera, los pendientes y las decisiones son un icono en su
// día. Cada fila dice con palabras cómo va, y cada cambio, cuántos días fueron.
// Tocar una fila muestra las notas que la movieron; arrastrar su barra escribe
// la frase en la nota.
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import IconoProyecto from '../../../components/IconoProyecto.jsx';
import { Avatar } from '../../../components/ui.jsx';
import { IconActual, IconDesplegar, IconRiesgo, IconSecDecisiones, IconSecEsperas, IconSeleccionar, IconVolverAVer } from '../../../lib/icons.js';
import { hoyISO } from '../../../lib/domain.js';
import { aIso, conDia, corta } from '../../../lib/notas-plan/dias.js';
import { esActividad } from '../../../lib/notas-plan/filas.js';
import { conSigno, LoQueFalta } from './rotulos.jsx';

const SALIDA = 280;
const PARTIDA = 1100;
// Los grupos que siguen a las actividades: el icono del título es el mismo que
// marca el día en la pista.
const GRUPOS = {
  espera: { titulo: 'En espera', Icono: IconSecEsperas, fecha: 'Llega', marcar: 'Marcar como recibido' },
  pendiente: { titulo: 'Pendientes', Icono: IconSeleccionar, fecha: 'Para', marcar: 'Marcar como terminado' },
};
const quieto = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// Una fecha que cambia avanza contando los días junto con su barra.
function useContando(n, { retraso = 0, seguido = false } = {}) {
  const [visto, setVisto] = useState(n);
  const actual = useRef(n);
  useEffect(() => {
    if (n === actual.current) return undefined;
    if (n == null || actual.current == null || seguido || quieto()) { actual.current = n; setVisto(n); return undefined; }
    let reloj = 0;
    const paso = () => {
      const resta = n - actual.current;
      actual.current += Math.sign(resta) * Math.ceil(Math.abs(resta) / 5);
      setVisto(actual.current);
      if (actual.current !== n) reloj = window.setTimeout(paso, 42);
    };
    reloj = window.setTimeout(paso, retraso);
    return () => window.clearTimeout(reloj);
  }, [n, retraso, seguido]);
  return visto;
}

// Lo que deja de estar en el plan se cierra con su alto antes de irse.
function useFilasConSalida(filas) {
  const previas = useRef(filas);
  const [salientes, setSalientes] = useState([]);
  useLayoutEffect(() => {
    const antes = previas.current;
    previas.current = filas;
    const ids = new Set(filas.map((f) => f.id));
    const idas = antes.map((fila, indice) => ({ fila, indice })).filter(({ fila }) => !ids.has(fila.id));
    if (!idas.length || quieto()) return undefined;
    setSalientes((l) => [...l.filter((x) => !idas.some((y) => y.fila.id === x.fila.id)), ...idas]);
    const reloj = window.setTimeout(() => setSalientes((l) => l.filter((x) => !idas.includes(x))), SALIDA);
    return () => window.clearTimeout(reloj);
  }, [filas]);
  return useMemo(() => {
    const ids = new Set(filas.map((f) => f.id));
    const todas = filas.map((fila) => ({ fila, sale: false }));
    for (const { fila, indice } of salientes) if (!ids.has(fila.id)) todas.splice(Math.min(indice, todas.length), 0, { fila, sale: true });
    return todas;
  }, [filas, salientes]);
}

function Personas({ nombres, porNombre }) {
  if (!nombres?.length) return null;
  return (
    <span className="np-personas">
      {nombres.slice(0, 3).map((n) => {
        const resp = porNombre(n);
        return resp ? <Avatar key={n} resp={resp} title={resp.nombre} /> : null;
      })}
    </span>
  );
}

// De qué proyecto es el plan y sus dos fechas: cuándo termina lo planificado y
// cuál es la fecha final acordada.
function Cabecera({ proyecto, cifras, seguido }) {
  const fin = useContando(cifras.fin, { seguido });
  const { corrida, final, sePasa } = cifras;
  return (
    <header className="np-cifras">
      <h2 className="np-plan-de"><IconoProyecto proyecto={proyecto} size="estandar" /><span>{proyecto.nombre}</span></h2>
      {fin != null && (
        <dl className="np-cifra" data-cambio={corrida ? (corrida > 0 ? 'tarde' : 'antes') : undefined}>
          <dt>El plan termina</dt>
          <dd className="tnum">{conDia(fin)}{corrida !== 0 && <em key={corrida}>{conSigno(corrida)}</em>}</dd>
        </dl>
      )}
      {final != null && (
        <dl className="np-cifra" data-cambio={sePasa ? 'tarde' : undefined}>
          <dt>Fecha final del proyecto</dt>
          <dd className="tnum">{conDia(final)}{sePasa > 0 && <em key={sePasa}>{sePasa === 1 ? 'Se pasa 1 día' : `Se pasa ${sePasa} días`}</em>}</dd>
        </dl>
      )}
    </header>
  );
}

// El mismo círculo en todas las filas: vacío, abierto; con la marca, terminado.
function Marca({ hecha, titulo, nombre, alMarcar }) {
  if (hecha || !alMarcar) return <span className={`np-marca ${hecha ? 'es-hecha' : ''}`} aria-hidden="true">{hecha && <IconActual />}</span>;
  return <button type="button" className="np-marca" title={titulo} aria-label={`${titulo}: ${nombre}`} onClick={alMarcar}><IconActual aria-hidden="true" /></button>;
}

function Fila({ fila, sale, entra, orden, retraso, X, tono, leve, elegida, seguido, porNombre, faltaResponsable, faltaFecha, acciones }) {
  // Solo entra animada la que aparece con el plan ya a la vista.
  const [animada] = useState(entra);
  const actividad = esActividad(fila);
  const { tarde, corrida, quiza, sigue, espera } = fila;
  const fecha = useContando(actividad ? fila.b : fila.fin ?? fila.v, { retraso, seguido });
  // Lo que empezó antes de lo que se ve arranca en el borde de la pista.
  const caja = (a, b) => ({ left: `${Math.max(X(a), 0)}%`, width: `${Math.max(X(b + 1) - Math.max(X(a), 0), 0.5)}%` });
  const pasada = actividad && X(fila.b + 1) <= 0;
  const movida = actividad && (fila.a !== fila.a0 || fila.b !== fila.b0);
  const estira = movida && fila.a === fila.a0 && !fila.hito;
  const cola = quiza
    ? [Math.min(fila.b, quiza) + 1, Math.max(fila.b, quiza), fila.porConfirmar ? 'es-duda es-propuesta' : 'es-duda']
    : estira ? [Math.min(fila.b0, fila.b) + 1, Math.max(fila.b0, fila.b), fila.b < fila.b0 ? 'es-menos' : 'es-mas'] : null;
  // Sin fecha firme, lo que se corrió se va perdiendo: debajo no queda la barra.
  const hastaAntes = sigue && cola?.[2] === 'es-mas';
  const terminada = actividad ? fila.estado === 'hecha' : fila.fin != null;
  const seArrastra = actividad && !terminada && !sale;
  const { Icono, marcar = 'Marcar como terminada' } = GRUPOS[fila.tipo] ?? {};
  const micros = fila.pasos ? `${fila.hechos ? `${fila.hechos} de ` : ''}${fila.pasos} ${fila.pasos === 1 ? 'micro' : 'micros'}` : '';
  const resumen = [fila.n, fila.de, fila.dice, fila.falta?.que, fila.falta?.de, fila.riesgo && 'con un problema', micros, fecha == null ? 'sin fecha' : `${actividad ? 'termina el' : 'para el'} ${conDia(actividad ? fila.b : fila.fin ?? fila.v)}`, corrida ? conSigno(corrida) : ''].filter(Boolean).join(', ');
  const clases = ['np-fila', `np-fila--${fila.tipo}`, fila.sola ? 'es-sola' : '', terminada ? 'esta-hecha' : '', animada ? 'entra' : '', sale ? 'sale' : '', tono ? 'esta-tocada' : '', leve ? 'es-leve' : '', elegida ? 'es-elegida' : ''];
  return (
    <li className={clases.filter(Boolean).join(' ')} data-fila={sale ? undefined : fila.id} aria-hidden={sale || undefined}
      style={{ '--np-tono': tono ?? undefined, '--np-orden': orden, '--np-retraso': `${retraso}ms` }}>
      <button type="button" className="np-fila-toque" aria-pressed={elegida} aria-label={resumen} disabled={sale}
        onClick={() => acciones.elegir(fila.id)}
        onKeyDown={(e) => {
          if (!seArrastra || !e.altKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
          e.preventDefault();
          acciones.correrConTeclado(fila, e.key === 'ArrowRight' ? 1 : -1);
        }} />
      <span className="np-fila-nombre">
        <Marca hecha={terminada} titulo={marcar} nombre={fila.n} alMarcar={fila.ref && !fila.nueva && !sale ? () => acciones.marcar(fila) : null} />
        <span className="np-fila-texto">
          {fila.n}
          {(fila.de || fila.dice || fila.riesgo || micros) && (
            <small>
              {fila.de && <span>{fila.de}</span>}
              {fila.dice && <span className={!fila.porConfirmar && (tarde || quiza || sigue || espera) ? 'es-aviso' : fila.reciente ? 'es-bien' : undefined}>{fila.dice}</span>}
              {fila.riesgo && <span className="es-aviso"><IconRiesgo aria-hidden="true" />Problema</span>}
              {micros && <span>{micros}<IconDesplegar className="np-abre" data-abierta={fila.abierta || undefined} aria-hidden="true" /></span>}
            </small>
          )}
          {fila.falta && <LoQueFalta {...fila.falta} />}
        </span>
        {faltaResponsable
          ? <button type="button" className="np-falta-quien" aria-label="Elegir responsable" title="Elegir responsable" onClick={(e) => acciones.completar(fila.id, 'quien', e.currentTarget)}>?</button>
          : <Personas nombres={fila.quien} porNombre={porNombre} />}
      </span>
      <span className="np-pista">
        {actividad ? (
          <>
            <i className={`np-fantasma ${fila.hito ? 'es-hito' : ''}`} style={{ ...caja(fila.a0, fila.b0), opacity: movida && !estira ? 1 : 0 }} />
            <i className={`np-barra np-barra--${fila.tipo} es-${fila.estado} ${fila.hito ? 'es-hito' : ''} ${seArrastra ? 'se-arrastra' : ''} ${sigue && !cola ? 'es-abierta' : ''}`}
              style={{ ...caja(fila.a, hastaAntes ? fila.b0 : fila.b), opacity: pasada ? 0 : undefined }}
              onPointerDown={seArrastra ? (e) => acciones.arrastrar(fila, e) : undefined}
              onClick={() => acciones.elegir(fila.id)}
            />
            <i className={`np-cola ${cola?.[2] ?? ''} ${sigue && cola ? 'es-abierta' : ''}`} style={cola ? { ...caja(cola[0], cola[1]), opacity: 1 } : { left: `${X(fila.b0 + 1)}%`, width: 0, opacity: 0 }} />
          </>
        ) : (
          <>
            {corrida !== 0 && <i className="np-senal es-antes" style={{ left: `${X(fila.v0 + 0.5)}%` }} />}
            {(fila.fin ?? fila.v) != null && (
              <i className={`np-senal ${terminada ? 'es-hecha' : tarde ? 'es-tarde' : ''}`} style={{ left: `${X((fila.fin ?? fila.v) + 0.5)}%` }}><Icono aria-hidden="true" /></i>
            )}
          </>
        )}
      </span>
      <span className="np-fecha tnum">
        {fecha != null && <span className={tarde ? 'es-tarde' : undefined}>{corta(fecha)}</span>}
        {fecha == null && (faltaFecha
          ? <button type="button" className="np-falta-cuando" onClick={(e) => acciones.completar(fila.id, 'cuando', e.currentTarget)}>Sin fecha</button>
          : <span>Sin fecha</span>)}
        {corrida !== 0 && <b key={corrida} className={corrida > 0 ? 'es-mas' : 'es-menos'}>{conSigno(corrida)}</b>}
      </span>
    </li>
  );
}

export default function PlanVivo({
  codigo, proyecto, filas: filasDeHoy, masPendientes, todosLosPendientes, alVerPendientes, ventana, decisiones, cifras, desde = null, hoy, esHabil, mas,
  tocadas, leves, elegida, alElegir, alCorrer, alCorriendo, alMarcar, alCompletar, faltantes, porNombre, moviendo,
}) {
  // En la reunión, las barras parten de donde estaban en la anterior y llegan a
  // donde están; se puede volver a ver.
  const movidas = desde != null && filasDeHoy.some((f) => esActividad(f) && (f.a !== f.a0 || f.b !== f.b0));
  const [partida, setPartida] = useState(() => movidas && !quieto());
  useEffect(() => {
    if (!partida) return undefined;
    const reloj = window.setTimeout(() => setPartida(false), PARTIDA);
    return () => window.clearTimeout(reloj);
  }, [partida]);
  const filas = useMemo(() => (partida
    ? filasDeHoy.map((f) => (esActividad(f) ? { ...f, a: f.a0, b: f.b0, corrida: 0 } : f)) : filasDeHoy), [filasDeHoy, partida]);
  const pistaRef = useRef(null);
  const [ancho, setAncho] = useState(0);
  const [arrastrando, setArrastrando] = useState(false);
  const congelada = useRef(null);
  const saltarClic = useRef(false);
  // Al abrir el proyecto las barras crecen desde su inicio; después, solo se
  // anima lo que cambia.
  const [nacen, setNacen] = useState(true);
  useEffect(() => {
    const reloj = window.setTimeout(() => setNacen(false), 900);
    return () => window.clearTimeout(reloj);
  }, []);
  useLayoutEffect(() => {
    const el = pistaRef.current;
    const medir = () => setAncho(el.clientWidth);
    medir();
    const vigia = new ResizeObserver(medir);
    vigia.observe(el);
    return () => vigia.disconnect();
  }, []);

  // Mientras se arrastra, la escala no cambia bajo el puntero.
  const v = arrastrando && congelada.current ? congelada.current : ventana;
  const total = v.hasta - v.desde;
  const X = (n) => ((n - v.desde) / total) * 100;
  const conSalida = useFilasConSalida(filas);
  const seguido = arrastrando || moviendo;

  // Las que se corren por arrastre de otra salen una tras otra.
  const primera = filas.findIndex((f) => f.corrida);
  const retrasoDe = (f, i) => (seguido || primera < 0 || i <= primera || !f.corrida ? 0 : Math.min(7, i - primera) * 48);

  // Una etiqueta de fecha cada tantas semanas, las que quepan, sin tapar "Hoy".
  const porDia = ancho / total;
  const cada = Math.max(1, Math.ceil(54 / (porDia * 7 || 1)));
  const xHoy = (hoy + 0.5 - v.desde) * porDia;
  const noHabiles = useMemo(() => {
    const tramos = [];
    for (let n = v.desde; n < v.hasta; n += 1) {
      if (esHabil(n)) continue;
      const a = n;
      while (n + 1 < v.hasta && !esHabil(n + 1)) n += 1;
      tramos.push([a, n]);
    }
    return tramos;
  }, [v.desde, v.hasta, esHabil]);

  const arrastrar = (fila, e) => {
    if (e.button > 0) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const b0 = fila.b;
    let ultimo = b0;
    let va = false;
    const mover = (ev) => {
      const dx = ev.clientX - x0;
      if (!va) {
        if (Math.abs(dx) < 5) { if (Math.abs(ev.clientY - y0) > 9) soltar(ev); return; }
        va = true;
        congelada.current = ventana;
        setArrastrando(true);
        alCorriendo(true, fila);
      }
      let n = Math.round(b0 + dx / porDia);
      while (!esHabil(n)) n += dx > 0 ? 1 : -1;
      if (n === ultimo) return;
      ultimo = n;
      alCorrer(fila, n);
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
      if (!va) return;
      setArrastrando(false);
      alCorriendo(false, fila);
      saltarClic.current = true;
      window.setTimeout(() => { saltarClic.current = false; });
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
  };
  const acciones = {
    elegir: (id) => { if (!saltarClic.current) alElegir(id); },
    arrastrar,
    correrConTeclado: (fila, k) => alCorrer(fila, mas(fila.b, k)),
    marcar: alMarcar,
    completar: alCompletar,
  };

  const cuantas = { espera: cifras.enEspera, pendiente: cifras.pendientes };
  return (
    <section className={`np-plan ${seguido ? 'esta-corriendo' : ''}`} aria-label={`Plan de ${codigo}`}>
      <Cabecera proyecto={proyecto} cifras={partida ? { ...cifras, fin: cifras.fin0, corrida: 0, sePasa: 0 } : cifras} seguido={seguido} />
      {movidas && (
        <p className="np-desde">
          <span>Cambios desde el {corta(desde)}</span>
          <button type="button" className="btn-quiet" onClick={() => setPartida(true)}><IconVolverAVer aria-hidden="true" />Ver de nuevo</button>
        </p>
      )}
      <div className={`np-gantt ${nacen ? 'nace' : ''}`} style={{ '--np-x-hoy': `${X(hoy + 0.5)}%` }}>
        <div className="np-fondo" aria-hidden="true">
          <i className="np-pasado" style={{ width: `${X(hoy + 0.5)}%` }} />
          {v.semanas.map((n, i) => (i % cada ? null : <i key={n} className="np-semana-linea" style={{ left: `${X(n)}%` }} />))}
          <div className="np-no-habiles">{noHabiles.map(([a, b]) => <i key={a} style={{ left: `${X(a)}%`, width: `${((b - a + 1) / total) * 100}%` }} />)}</div>
        </div>
        <div className="np-fechas">
          <h3 className="np-grupo-titulo">Actividades</h3>
          <span className="np-pista" ref={pistaRef} aria-hidden="true">
            {v.semanas.map((n, i) => {
              const x = (n - v.desde) * porDia;
              const choca = x < xHoy + 26 && x + 46 > xHoy - 26;
              return i % cada || choca || x + 46 > ancho ? null : <span key={n} className="np-semana tnum" style={{ left: `${X(n)}%` }}>{corta(n)}</span>;
            })}
            <span className="np-hoy-rotulo" style={{ left: `${X(hoy + 0.5)}%` }}>{aIso(hoy) === hoyISO() ? 'Hoy' : corta(hoy)}</span>
          </span>
          <span className="np-grupo-fecha">Termina</span>
        </div>
        <ul className="np-filas">
          {conSalida.map(({ fila, sale }, i) => {
            const falta = faltantes.get(fila.id);
            const grupo = GRUPOS[fila.tipo] && conSalida[i - 1]?.fila.tipo !== fila.tipo ? GRUPOS[fila.tipo] : null;
            return (
              <Fragment key={fila.id}>
                {grupo && (
                  <li className="np-grupo">
                    <h3 className="np-grupo-titulo"><grupo.Icono aria-hidden="true" />{grupo.titulo}<b key={cuantas[fila.tipo]} className="tnum">{cuantas[fila.tipo]}</b></h3>
                    <span className="np-grupo-fecha">{grupo.fecha}</span>
                  </li>
                )}
                <Fila fila={fila} sale={sale} entra={!nacen} orden={Math.min(i, 14)} retraso={retrasoDe(fila, i)} X={X}
                  tono={sale ? null : tocadas.get(fila.id)} leve={leves.has(fila.id)} elegida={elegida === fila.id} seguido={seguido}
                  porNombre={porNombre} faltaResponsable={Boolean(falta?.quien)} faltaFecha={Boolean(falta?.cuando)} acciones={acciones} />
              </Fragment>
            );
          })}
        </ul>
        {masPendientes > 0 && (
          <button type="button" className="btn-quiet np-mas-pendientes" aria-expanded={todosLosPendientes} onClick={alVerPendientes}>
            {todosLosPendientes ? 'Ver menos' : `Ver ${masPendientes} más`}
          </button>
        )}
        {decisiones.length > 0 && (
          <div className={`np-fila np-fila--decisiones ${tocadas.has('decisiones') ? 'esta-tocada' : ''} ${leves.has('decisiones') ? 'es-leve' : ''}`} data-fila="decisiones" style={{ '--np-tono': tocadas.get('decisiones') }}>
            <h3 className="np-grupo-titulo"><IconSecDecisiones aria-hidden="true" />Decisiones<b key={decisiones.length} className="tnum">{decisiones.length}</b></h3>
            <span className="np-pista">
              {decisiones.map((d) => (
                <button key={d.id} type="button" className={`np-senal es-decision ${d.nueva ? 'cae' : ''}`} aria-pressed={elegida === d.id} aria-label={`${corta(d.a)}: ${d.n}`} title={d.n}
                  style={{ left: `calc(${X(d.a + 0.5)}% + ${d.lado * 26}px)` }} onClick={() => alElegir(d.id)}>
                  <IconSecDecisiones aria-hidden="true" />
                </button>
              ))}
            </span>
          </div>
        )}
        <div className="np-hoy" aria-hidden="true"><i style={{ left: `${X(hoy + 0.5)}%` }} /></div>
      </div>
    </section>
  );
}
