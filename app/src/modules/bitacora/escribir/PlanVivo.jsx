// El plan del proyecto al lado de la nota. Cada frase que cambia algo corre su
// barra en vivo: la cola dice cuánto se alarga, el contorno dónde estaba, y la
// fecha avanza contando los días. Tocar una barra muestra las notas que la
// movieron; arrastrarla escribe la frase en la nota.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from '../../../components/ui.jsx';
import { IconActual, IconHecha, IconRiesgo, IconSecDecisiones, IconSecEsperas, IconSeleccionar } from '../../../lib/icons.js';
import { conDia, corta, enDias } from '../../../lib/notas-plan/dias.js';
import { conSigno } from './rotulos.jsx';

const SALIDA = 280;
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

function Cifras({ cifras, seguido }) {
  const fin = useContando(cifras.fin, { seguido });
  const { corrida } = cifras;
  return (
    <header className="np-cifras">
      {fin != null && (
        <dl className="np-final" data-cambio={corrida ? (corrida > 0 ? 'tarde' : 'antes') : undefined}>
          <dt>Fecha final</dt>
          <dd className="tnum">{conDia(fin)}{corrida !== 0 && <em key={corrida}>{conSigno(corrida)}</em>}</dd>
        </dl>
      )}
      <ul className="np-cuentas">
        {[[IconSecEsperas, cifras.enEspera, 'en espera', 'en espera'], [IconSeleccionar, cifras.pendientes, 'pendiente', 'pendientes']].map(([Icono, n, uno, varios]) => (
          <li key={varios} data-cero={n ? undefined : ''}><Icono aria-hidden="true" /><b key={n} className="tnum">{n}</b>{n === 1 ? uno : varios}</li>
        ))}
      </ul>
    </header>
  );
}

const ESTADO_EN_PALABRAS = { hecha: 'terminada', curso: 'en marcha', vendra: 'por empezar' };

function Fila({ fila, sale, entra, orden, retraso, X, hoy, tono, leve, elegida, seguido, grupo, porNombre, faltaResponsable, faltaFecha, acciones }) {
  // Solo entra animada la que aparece con el plan ya a la vista.
  const [animada] = useState(entra);
  const suelta = fila.tipo === 'espera' || fila.tipo === 'pendiente';
  const fecha = useContando(suelta ? fila.v : fila.b, { retraso, seguido });
  const caja = (a, b) => ({ left: `${X(a)}%`, width: `${Math.max(X(b + 1) - X(a), 0.5)}%` });
  const movida = !suelta && (fila.a !== fila.a0 || fila.b !== fila.b0);
  const estira = movida && fila.a === fila.a0 && !fila.hito;
  const cola = fila.quiza
    ? [Math.min(fila.b, fila.quiza) + 1, Math.max(fila.b, fila.quiza), 'es-duda']
    : estira ? [Math.min(fila.b0, fila.b) + 1, Math.max(fila.b0, fila.b), fila.b < fila.b0 ? 'es-menos' : 'es-mas'] : null;
  const terminada = fila.estado === 'hecha' || Boolean(fila.fin);
  const tarde = suelta ? !fila.fin && fila.dias > 0 : !terminada && fila.b < hoy;
  const seArrastra = !suelta && !terminada && !sale;
  const Icono = fila.tipo === 'espera' ? IconSecEsperas : IconSeleccionar;
  const resumen = [
    fila.n, suelta ? (fila.v != null ? conDia(fila.v) : 'sin fecha') : `${ESTADO_EN_PALABRAS[fila.estado]}, hasta el ${conDia(fila.b)}${tarde ? ', fuera de fecha' : ''}`,
    fila.corrida ? conSigno(fila.corrida) : '', fila.riesgo ? 'con un problema' : '',
  ].filter(Boolean).join(', ');
  const clases = ['np-fila', `np-fila--${fila.tipo}`, animada ? 'entra' : '', sale ? 'sale' : '', tono ? 'esta-tocada' : '', leve ? 'es-leve' : '', elegida ? 'es-elegida' : '', grupo ? 'abre-grupo' : ''];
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
        {suelta && (terminada || fila.nueva || !fila.ref
          ? <Icono className="np-fila-icono" aria-hidden="true" />
          : (
            <button type="button" className="np-marcar" onClick={() => acciones.marcar(fila)}
              title={fila.tipo === 'espera' ? 'Recibido' : 'Terminado'} aria-label={`${fila.tipo === 'espera' ? 'Recibido' : 'Terminado'}: ${fila.n}`}>
              {fila.tipo === 'espera' ? <IconSecEsperas aria-hidden="true" /> : <IconActual aria-hidden="true" />}
            </button>
          ))}
        <span className="np-fila-texto">{fila.n}{fila.tipo === 'espera' && fila.de && <small>{fila.de}</small>}</span>
        {fila.riesgo && <IconRiesgo className="np-fila-riesgo" aria-hidden="true" />}
        {faltaResponsable
          ? <button type="button" className="np-falta-quien" aria-label="Elegir responsable" title="Elegir responsable" onClick={(e) => acciones.completar(fila.id, 'quien', e.currentTarget)}>?</button>
          : <Personas nombres={fila.quien} porNombre={porNombre} />}
      </span>
      <span className="np-pista">
        <i className={`np-fantasma ${fila.hito ? 'es-hito' : ''}`} style={{ ...caja(fila.a0, fila.b0), opacity: movida && !estira ? 1 : 0 }} />
        <i className={`np-barra np-barra--${fila.tipo} ${fila.hito ? 'es-hito' : ''} ${terminada ? 'es-hecha' : fila.estado === 'curso' ? 'es-curso' : ''} ${seArrastra ? 'se-arrastra' : ''}`}
          style={caja(fila.a, fila.b)}
          onPointerDown={seArrastra ? (e) => acciones.arrastrar(fila, e) : undefined}
          onClick={() => acciones.elegir(fila.id)}
        />
        <i className={`np-cola ${cola?.[2] ?? ''}`} style={cola ? { ...caja(cola[0], cola[1]), opacity: 1 } : { left: `${X(fila.b0 + 1)}%`, width: 0, opacity: 0 }} />
        {fila.pasos?.map((p) => <i key={p.id} className={`np-paso ${p.hecho ? 'es-hecho' : ''}`} style={{ left: `${X(p.b + 0.5)}%` }} />)}
      </span>
      <span className="np-fecha tnum">
        {suelta && fila.fin != null && <><span>{corta(fila.fin)}</span><IconHecha aria-hidden="true" /></>}
        {suelta && fila.fin == null && (fecha == null
          ? (faltaFecha
            ? <button type="button" className="np-falta-cuando" onClick={(e) => acciones.completar(fila.id, 'cuando', e.currentTarget)}>Sin fecha</button>
            : <span className="es-tenue">{fila.dias ? enDias(fila.dias) : 'Sin fecha'}</span>)
          : <><span className={tarde ? 'es-tarde' : ''}>{corta(fecha)}</span>{tarde && <b className="es-mas">{conSigno(fila.dias)}</b>}</>)}
        {!suelta && (
          <>
            <span className={tarde ? 'es-tarde' : ''}>{corta(fecha)}</span>
            {fila.quiza ? <b className="es-mas">{corta(fila.quiza)}?</b>
              : fila.corrida ? <b className={fila.corrida > 0 ? 'es-mas' : 'es-menos'}>{conSigno(fila.corrida)}</b>
                : terminada ? <IconHecha aria-hidden="true" /> : null}
          </>
        )}
      </span>
    </li>
  );
}

export default function PlanVivo({
  codigo, filas, masPendientes, todosLosPendientes, alVerPendientes, ventana, decisiones, cifras, hoy, esHabil, mas,
  tocadas, leves, elegida, alElegir, alCorrer, alCorriendo, alMarcar, alCompletar, faltantes, porNombre, moviendo,
}) {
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

  return (
    <section className={`np-plan ${seguido ? 'esta-corriendo' : ''}`} aria-label={`Plan de ${codigo}`}>
      <Cifras cifras={cifras} seguido={seguido} />
      <div className={`np-gantt ${nacen ? 'nace' : ''}`}>
        <div className="np-fondo" aria-hidden="true">
          <i className="np-pasado" style={{ width: `${X(hoy + 0.5)}%` }} />
          {v.semanas.map((n, i) => (i % cada ? null : <i key={n} className="np-semana-linea" style={{ left: `${X(n)}%` }} />))}
          <div className="np-no-habiles">{noHabiles.map(([a, b]) => <i key={a} style={{ left: `${X(a)}%`, width: `${((b - a + 1) / total) * 100}%` }} />)}</div>
        </div>
        <div className="np-fechas" aria-hidden="true">
          <span className="np-pista" ref={pistaRef}>
            {v.semanas.map((n, i) => {
              const x = (n - v.desde) * porDia;
              const choca = x < xHoy + 26 && x + 46 > xHoy - 26;
              return i % cada || choca || x + 46 > ancho ? null : <span key={n} className="np-semana tnum" style={{ left: `${X(n)}%` }}>{corta(n)}</span>;
            })}
            <span className="np-hoy-rotulo" style={{ left: `${X(hoy + 0.5)}%` }}>Hoy</span>
          </span>
        </div>
        {decisiones.length > 0 && (
          <div className={`np-fila np-fila--decisiones ${tocadas.has('decisiones') ? 'esta-tocada' : ''} ${leves.has('decisiones') ? 'es-leve' : ''}`} data-fila="decisiones" style={{ '--np-tono': tocadas.get('decisiones') }}>
            <span className="np-fila-nombre"><IconSecDecisiones className="np-fila-icono" aria-hidden="true" /><span className="np-fila-texto">Decisiones</span></span>
            <span className="np-pista">
              {decisiones.map((d) => (
                <button key={d.id} type="button" className={`np-decision ${d.nueva ? 'cae' : ''}`} aria-pressed={elegida === d.id} aria-label={`${corta(d.a)}: ${d.n}`} title={d.n}
                  style={{ left: `calc(${X(d.a + 0.5)}% + ${d.lado * 26}px)` }} onClick={() => alElegir(d.id)}>
                  <IconSecDecisiones aria-hidden="true" />
                </button>
              ))}
            </span>
          </div>
        )}
        <ul className="np-filas">
          {conSalida.map(({ fila, sale }, i) => {
            const falta = faltantes.get(fila.id);
            const grupo = i > 0 && (fila.tipo === 'espera' || fila.tipo === 'pendiente') && ['macro', 'paso'].includes(conSalida[i - 1].fila.tipo);
            return (
              <Fila key={fila.id} fila={fila} sale={sale} entra={!nacen} orden={Math.min(i, 14)} retraso={retrasoDe(fila, i)} X={X} hoy={hoy}
                tono={sale ? null : tocadas.get(fila.id)} leve={leves.has(fila.id)} elegida={elegida === fila.id} seguido={seguido} grupo={grupo}
                porNombre={porNombre} faltaResponsable={Boolean(falta?.quien)} faltaFecha={Boolean(falta?.cuando)} acciones={acciones} />
            );
          })}
        </ul>
        {masPendientes > 0 && (
          <button type="button" className="btn-quiet np-mas-pendientes" aria-expanded={todosLosPendientes} onClick={alVerPendientes}>
            {todosLosPendientes ? 'Ver menos' : `Ver ${masPendientes} ${masPendientes === 1 ? 'pendiente más' : 'pendientes más'}`}
          </button>
        )}
        <div className="np-hoy" aria-hidden="true"><i style={{ left: `${X(hoy + 0.5)}%` }} /></div>
      </div>
    </section>
  );
}

